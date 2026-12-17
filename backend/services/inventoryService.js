const Inventory = require('../models/Inventory');
const InventoryMovement = require('../models/InventoryMovement');
const Product = require('../models/Product');
const Notification = require('../models/Notification');
const { runWithOptionalTransaction } = require('../utils/transaction');
const { toPaisa } = require('../utils/money');

/**
 * Syncs product availability when an inventory item is restocked or depleted.
 */
const syncProductsForInventory = async (inventoryItemOrId, session = null) => {
  if (!inventoryItemOrId) return;
  const invId = inventoryItemOrId._id || inventoryItemOrId;
  const inv = await Inventory.findById(invId).session(session || null);
  if (!inv) return;

  if (inv.quantity <= 0) {
    await Product.updateMany(
      { 'inventoryRecipe.inventoryItem': inv._id },
      { $set: { isAvailable: false } },
      session ? { session } : {}
    );
  } else {
    const linkedProducts = await Product.find({
      'inventoryRecipe.inventoryItem': inv._id,
      stockQuantity: { $gt: 0 }
    })
      .populate('inventoryRecipe.inventoryItem', 'quantity')
      .session(session || null);

    for (const prod of linkedProducts) {
      const allSufficient = prod.inventoryRecipe.every((r) => {
        const factor = 1 + (Number(r.wastagePercent) || 0) / 100;
        return r.inventoryItem && r.inventoryItem.quantity >= (Number(r.quantityRequired) || 1) * factor;
      });
      if (allSufficient && !prod.isAvailable) {
        prod.isAvailable = true;
        await prod.save(session ? { session } : {});
      }
    }
  }
};

/**
 * Atomically deducts product stock & ingredient BOM items (including wastage %) when order is confirmed.
 * Uses MongoDB ACID transaction when replica set is active, and rollback compensation on standalone dev DB.
 */
const deductInventoryForOrder = async (order, userId = null, io = null) => {
  if (!order || order.inventoryDeducted) return { deducted: false, alerts: [], cogsPaisa: order?.cogsPaisa || 0 };

  const alerts = [];
  let totalCogsPaisa = 0;

  // Track operations performed outside a native session for rollback compensation
  const rollbackProds = [];
  const rollbackInvs = [];

  try {
    await runWithOptionalTransaction(async (session) => {
      const opts = session ? { new: true, session } : { new: true };

      for (const item of order.orderItems || []) {
        const product = await Product.findById(item.product).session(session || null);
        if (!product) continue;

        if (typeof product.stockQuantity === 'number') {
          const updatedProd = await Product.findOneAndUpdate(
            { _id: product._id, stockQuantity: { $gte: item.quantity } },
            { $inc: { stockQuantity: -item.quantity } },
            opts
          );
          if (!updatedProd) {
            throw new Error(`Insufficient stock for "${product.name}"`);
          }
          if (!session) rollbackProds.push({ id: product._id, qty: item.quantity });

          if (updatedProd.stockQuantity <= 0) {
            updatedProd.isAvailable = false;
            await updatedProd.save(session ? { session } : {});
            alerts.push(`Product "${updatedProd.name}" is now out of stock`);
          }
        }

        if (Array.isArray(product.inventoryRecipe) && product.inventoryRecipe.length > 0) {
          for (const reqIng of product.inventoryRecipe) {
            if (!reqIng.inventoryItem) continue;
            const wastageFactor = 1 + (Number(reqIng.wastagePercent) || 0) / 100;
            const needed = Number(((Number(reqIng.quantityRequired) || 1) * item.quantity * wastageFactor).toFixed(4));

            const inv = await Inventory.findOneAndUpdate(
              { _id: reqIng.inventoryItem, quantity: { $gte: needed } },
              { $inc: { quantity: -needed } },
              opts
            );
            if (!inv) {
              throw new Error(`Insufficient ingredient stock for "${product.name}"`);
            }
            if (!session) rollbackInvs.push({ id: inv._id, qty: needed });

            const prevQty = Number((inv.quantity + needed).toFixed(4));
            const newQty = Number(inv.quantity.toFixed(4));
            const unitCostPaisa = toPaisa(inv.purchaseCost || 0);
            totalCogsPaisa += Math.round(needed * unitCostPaisa);

            inv.history.unshift({
              type: 'deduction',
              change: -needed,
              previousQty: prevQty,
              newQty,
              note: `Order ${order.orderNumber} (${product.name} x${item.quantity})`,
              orderId: order._id,
              updatedBy: userId
            });
            await inv.save(session ? { session } : {});

            await InventoryMovement.create(
              [
                {
                  tenantId: order.tenantId || null,
                  inventoryItem: inv._id,
                  product: product._id,
                  order: order._id,
                  type: 'order_deduction',
                  change: -needed,
                  previousQty: prevQty,
                  newQty,
                  unitCostPaisa,
                  reason: `Order ${order.orderNumber} confirmed`,
                  actor: userId
                }
              ],
              session ? { session } : {}
            );

            if (inv.quantity <= inv.minStock) {
              const alertTitle = inv.quantity <= 0 ? 'Out of Stock Alert' : 'Low Stock Alert';
              const msg = `${inv.name} (${inv.sku}) is at ${inv.quantity} ${inv.unit} (min: ${inv.minStock} ${inv.unit})`;
              alerts.push(msg);

              await Notification.create({
                roleTarget: 'admin',
                type: 'inventory',
                title: alertTitle,
                message: msg,
                link: '/admin/inventory'
              });

              if (io) {
                io.to('admin').emit('inventory:alert', { title: alertTitle, message: msg, inventoryId: inv._id });
              }

              if (inv.quantity <= 0) {
                await Product.updateMany(
                  { 'inventoryRecipe.inventoryItem': inv._id },
                  { $set: { isAvailable: false } },
                  session ? { session } : {}
                );
              }
            }
          }
        }
      }

      order.inventoryDeducted = true;
      order.cogsPaisa = totalCogsPaisa;
      await order.save(session ? { session } : {});
    });

    return { deducted: true, alerts, cogsPaisa: totalCogsPaisa };
  } catch (err) {
    // Standalone compensation rollback if a non-transactional loop threw mid-order
    for (const p of rollbackProds) {
      await Product.findByIdAndUpdate(p.id, { $inc: { stockQuantity: p.qty }, $set: { isAvailable: true } });
    }
    for (const i of rollbackInvs) {
      await Inventory.findByIdAndUpdate(i.id, { $inc: { quantity: i.qty } });
    }
    throw err;
  }
};

/**
 * Restores product stock & ingredient BOM items exactly once when an eligible order is cancelled or rejected.
 */
const restoreInventoryForOrder = async (order, userId = null, reason = 'Order cancelled', io = null) => {
  if (!order || !order.inventoryDeducted || order.inventoryRestored) {
    return { restored: false };
  }

  await runWithOptionalTransaction(async (session) => {
    const opts = session ? { new: true, session } : { new: true };

    for (const item of order.orderItems || []) {
      const product = await Product.findById(item.product).session(session || null);
      if (!product) continue;

      if (typeof product.stockQuantity === 'number') {
        const updatedProd = await Product.findByIdAndUpdate(
          product._id,
          { $inc: { stockQuantity: item.quantity } },
          opts
        );
        if (updatedProd && updatedProd.stockQuantity > 0 && !updatedProd.isAvailable) {
          updatedProd.isAvailable = true;
          await updatedProd.save(session ? { session } : {});
        }
      }

      if (Array.isArray(product.inventoryRecipe) && product.inventoryRecipe.length > 0) {
        for (const reqIng of product.inventoryRecipe) {
          if (!reqIng.inventoryItem) continue;
          const wastageFactor = 1 + (Number(reqIng.wastagePercent) || 0) / 100;
          const qtyToRestore = Number(((Number(reqIng.quantityRequired) || 1) * item.quantity * wastageFactor).toFixed(4));

          const inv = await Inventory.findByIdAndUpdate(
            reqIng.inventoryItem,
            { $inc: { quantity: qtyToRestore } },
            opts
          );
          if (inv) {
            const prevQty = Number((inv.quantity - qtyToRestore).toFixed(4));
            const newQty = Number(inv.quantity.toFixed(4));
            inv.history.unshift({
              type: 'adjustment',
              change: qtyToRestore,
              previousQty: prevQty,
              newQty,
              note: `Restored from ${order.orderNumber}: ${reason}`,
              orderId: order._id,
              updatedBy: userId
            });
            await inv.save(session ? { session } : {});

            await InventoryMovement.create(
              [
                {
                  tenantId: order.tenantId || null,
                  inventoryItem: inv._id,
                  product: product._id,
                  order: order._id,
                  type: 'order_restore',
                  change: qtyToRestore,
                  previousQty: prevQty,
                  newQty,
                  unitCostPaisa: toPaisa(inv.purchaseCost || 0),
                  reason: `Restored (${order.orderNumber}): ${reason}`,
                  actor: userId
                }
              ],
              session ? { session } : {}
            );

            await syncProductsForInventory(inv._id, session);
          }
        }
      }
    }

    order.inventoryRestored = true;
    await order.save(session ? { session } : {});
  });

  if (io) {
    io.to('admin').emit('inventory:updated', { orderNumber: order.orderNumber, restored: true });
  }

  return { restored: true };
};

module.exports = {
  deductInventoryForOrder,
  restoreInventoryForOrder,
  syncProductsForInventory
};
