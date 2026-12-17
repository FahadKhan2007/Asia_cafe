const Inventory = require('../models/Inventory');
const InventoryMovement = require('../models/InventoryMovement');
const StockTransfer = require('../models/StockTransfer');
const StockReconciliation = require('../models/StockReconciliation');
const BranchInventory = require('../models/BranchInventory');
const { syncProductsForInventory } = require('../services/inventoryService');
const { recordAudit } = require('../services/auditService');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { toPaisa } = require('../utils/money');

exports.getInventory = async (req, res, next) => {
  try {
    const { category, lowStockOnly, search } = req.query;
    const query = scopeByTenant(req);

    if (category && category !== 'all') query.category = category;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } }
      ];
    }

    let items = await Inventory.find(query).sort('name');
    if (lowStockOnly === 'true') {
      items = items.filter((item) => item.quantity <= item.minStock);
    }

    const lowStockCount = items.filter((i) => i.quantity <= i.minStock && i.quantity > 0).length;
    const outOfStockCount = items.filter((i) => i.quantity <= 0).length;
    const totalValuationPKR = Math.round(
      items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.purchaseCost) || 0), 0)
    );

    res.json({
      success: true,
      count: items.length,
      lowStockCount,
      outOfStockCount,
      totalValuationPKR,
      items
    });
  } catch (error) {
    next(error);
  }
};

exports.createInventoryItem = async (req, res, next) => {
  try {
    const { name, sku, category, unit, quantity = 0, minStock = 10, purchaseCost = 0, supplier } = req.body;
    const qtyNum = Number(quantity) || 0;

    const item = await Inventory.create({
      tenantId: req.tenantId || null,
      name,
      sku: sku || undefined,
      category: category || 'Proteins',
      unit: unit || 'pcs',
      quantity: qtyNum,
      minStock: Number(minStock) || 10,
      purchaseCost: Number(purchaseCost) || 0,
      supplier: supplier || {},
      history: [
        {
          type: 'initial',
          change: qtyNum,
          previousQty: 0,
          newQty: qtyNum,
          note: 'Initial stock entry',
          updatedBy: req.user._id
        }
      ]
    });

    await InventoryMovement.create({
      tenantId: req.tenantId || null,
      inventoryItem: item._id,
      type: 'initial',
      change: qtyNum,
      previousQty: 0,
      newQty: qtyNum,
      unitCostPaisa: toPaisa(purchaseCost || 0),
      reason: 'Initial stock entry',
      actor: req.user._id
    });

    res.status(201).json({ success: true, item });
  } catch (error) {
    next(error);
  }
};

exports.updateInventoryItem = async (req, res, next) => {
  try {
    const item = await Inventory.findOne(scopeByTenant(req, { _id: req.params.id }));
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    const { name, sku, category, unit, minStock, purchaseCost, supplier } = req.body;
    if (name !== undefined) item.name = name;
    if (sku !== undefined) item.sku = sku;
    if (category !== undefined) item.category = category;
    if (unit !== undefined) item.unit = unit;
    if (minStock !== undefined) item.minStock = Number(minStock);
    if (purchaseCost !== undefined) item.purchaseCost = Number(purchaseCost);
    if (supplier !== undefined) item.supplier = supplier;

    await item.save();
    res.json({ success: true, item });
  } catch (error) {
    next(error);
  }
};

// @desc    Adjust, restock, waste, or log spoilage on inventory atomically + record InventoryMovement & AuditLog
// @route   PATCH /api/inventory/:id/adjust
// @access  Private/Admin|Kitchen
exports.adjustInventoryStock = async (req, res, next) => {
  try {
    const { type = 'restock', amount, note = '' } = req.body;
    const delta = Number(amount);
    if (Number.isNaN(delta) || delta === 0) {
      return res.status(400).json({ success: false, message: 'Non-zero adjustment amount is required' });
    }

    const item = await Inventory.findOne(scopeByTenant(req, { _id: req.params.id }));
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    const isRemoval = ['deduction', 'waste', 'spoilage'].includes(type);
    const previousQty = item.quantity;
    const signedChange = isRemoval ? -Math.abs(delta) : type === 'restock' ? Math.abs(delta) : delta;
    if (previousQty + signedChange < 0) {
      return res.status(400).json({
        success: false,
        message: `Adjustment would cause negative inventory (${previousQty + signedChange})`
      });
    }
    const newQty = Number((previousQty + signedChange).toFixed(4));

    item.quantity = newQty;
    item.history.unshift({
      type: ['restock', 'deduction', 'adjustment'].includes(type) ? type : 'deduction',
      change: signedChange,
      previousQty,
      newQty,
      note: note || `Manual ${type} by ${req.user.name}`,
      updatedBy: req.user._id
    });

    if (item.history.length > 50) {
      item.history = item.history.slice(0, 50);
    }

    await item.save();
    await syncProductsForInventory(item._id);

    const moveType =
      type === 'restock'
        ? 'purchase'
        : type === 'waste'
        ? 'waste'
        : type === 'spoilage'
        ? 'spoilage'
        : type === 'deduction'
        ? 'adjustment'
        : 'adjustment';

    await InventoryMovement.create({
      tenantId: item.tenantId || req.tenantId || null,
      inventoryItem: item._id,
      type: moveType,
      change: signedChange,
      previousQty,
      newQty,
      unitCostPaisa: toPaisa(item.purchaseCost || 0),
      reason: note || `Manual ${type}`,
      actor: req.user._id
    });

    await recordAudit({
      req,
      action: `INVENTORY_${type.toUpperCase()}`,
      entityType: 'Inventory',
      entityId: item._id,
      previousValues: { quantity: previousQty },
      updatedValues: { quantity: newQty, change: signedChange, note }
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin').emit('inventory:updated', item);
    }

    res.json({ success: true, item });
  } catch (error) {
    next(error);
  }
};

exports.deleteInventoryItem = async (req, res, next) => {
  try {
    const item = await Inventory.findOne(scopeByTenant(req, { _id: req.params.id }));
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }
    await item.deleteOne();
    res.json({ success: true, message: 'Inventory item deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc    Add batch with expiry date to an inventory ingredient
// @route   POST /api/inventory/:id/batches
exports.addBatch = async (req, res, next) => {
  try {
    const { batchNumber, quantity, expiryDate, costPerUnit } = req.body;
    const qty = Number(quantity);
    if (!batchNumber || !Number.isFinite(qty) || qty <= 0 || !expiryDate) {
      return res.status(400).json({ success: false, message: 'Batch number, positive quantity, and expiry date are required' });
    }

    const item = await Inventory.findOne(scopeByTenant(req, { _id: req.params.id }));
    if (!item) return res.status(404).json({ success: false, message: 'Inventory item not found' });

    const prevQty = item.quantity;
    item.batches.push({
      batchNumber: String(batchNumber).trim().toUpperCase(),
      quantity: qty,
      expiryDate: new Date(expiryDate),
      costPerUnit: Number(costPerUnit || item.purchaseCost || 0)
    });
    item.quantity += qty;
    item.history.push({
      type: 'restock',
      change: qty,
      previousQty: prevQty,
      newQty: item.quantity,
      note: `Batch ${batchNumber} added (Exp: ${new Date(expiryDate).toISOString().split('T')[0]})`,
      updatedBy: req.user._id
    });
    await item.save();

    await InventoryMovement.create({
      tenantId: item.tenantId || null,
      inventoryItem: item._id,
      type: 'purchase',
      change: qty,
      previousQty: prevQty,
      newQty: item.quantity,
      unitCostPaisa: toPaisa(costPerUnit || item.purchaseCost || 0),
      reason: `Batch ${batchNumber} received`,
      actor: req.user._id
    });

    await syncProductsForInventory(item._id);
    res.status(201).json({ success: true, item });
  } catch (error) {
    next(error);
  }
};

// @desc    List inventory batches expiring within N days (default 14) or already expired
// @route   GET /api/inventory/expiring
exports.getExpiringBatches = async (req, res, next) => {
  try {
    const days = Math.max(1, Number(req.query.days) || 14);
    const cutoff = new Date(Date.now() + days * 86400000);
    const items = await Inventory.find({
      ...scopeByTenant(req),
      'batches.0': { $exists: true }
    }).select('name sku unit batches');

    const expiring = [];
    for (const item of items) {
      for (const b of item.batches || []) {
        if (new Date(b.expiryDate) <= cutoff && b.quantity > 0) {
          expiring.push({
            inventoryId: item._id,
            itemName: item.name,
            unit: item.unit,
            batchNumber: b.batchNumber,
            quantity: b.quantity,
            expiryDate: b.expiryDate,
            isExpired: new Date(b.expiryDate) < new Date()
          });
        }
      }
    }
    expiring.sort((a, b) => new Date(a.expiryDate) - new Date(b.expiryDate));
    res.json({ success: true, count: expiring.length, expiring });
  } catch (error) {
    next(error);
  }
};

// @desc    List & initiate inter-branch stock transfers
// @route   GET /api/inventory/transfers
exports.getStockTransfers = async (req, res, next) => {
  try {
    const transfers = await StockTransfer.find(scopeByTenant(req))
      .populate('fromBranch', 'name code')
      .populate('toBranch', 'name code')
      .populate('inventoryItem', 'name unit')
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, transfers });
  } catch (error) {
    next(error);
  }
};

// @desc    Create stock transfer from Central Warehouse or Branch A to Branch B
// @route   POST /api/inventory/transfers
exports.createStockTransfer = async (req, res, next) => {
  try {
    const { fromBranch = null, toBranch, inventoryItemId, quantity, notes = '' } = req.body;
    const qty = Number(quantity);
    if (!toBranch || !inventoryItemId || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Destination branch, ingredient, and positive quantity are required' });
    }
    const transfer = await StockTransfer.create({
      tenantId: req.tenantId || null,
      fromBranch: fromBranch || null,
      toBranch,
      inventoryItem: inventoryItemId,
      quantity: qty,
      notes,
      initiatedBy: req.user._id
    });
    res.status(201).json({ success: true, transfer });
  } catch (error) {
    next(error);
  }
};

// @desc    Complete inter-branch stock transfer atomically
// @route   PATCH /api/inventory/transfers/:id/complete
exports.completeStockTransfer = async (req, res, next) => {
  try {
    const transfer = await StockTransfer.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!transfer) return res.status(404).json({ success: false, message: 'Transfer not found' });
    if (transfer.status === 'completed') {
      return res.status(400).json({ success: false, message: 'Transfer already completed' });
    }

    if (transfer.fromBranch) {
      const src = await BranchInventory.findOneAndUpdate(
        { branch: transfer.fromBranch, inventoryItem: transfer.inventoryItem, quantity: { $gte: transfer.quantity } },
        { $inc: { quantity: -transfer.quantity } },
        { new: true }
      );
      if (!src) return res.status(400).json({ success: false, message: 'Insufficient stock at source branch' });
    } else {
      const central = await Inventory.findOneAndUpdate(
        { _id: transfer.inventoryItem, quantity: { $gte: transfer.quantity } },
        { $inc: { quantity: -transfer.quantity } },
        { new: true }
      );
      if (!central) return res.status(400).json({ success: false, message: 'Insufficient central warehouse stock' });
    }

    await BranchInventory.findOneAndUpdate(
      { branch: transfer.toBranch, inventoryItem: transfer.inventoryItem },
      {
        $setOnInsert: { tenantId: transfer.tenantId || null },
        $inc: { quantity: transfer.quantity },
        $set: { lastRestockedAt: new Date() }
      },
      { new: true, upsert: true }
    );

    transfer.status = 'completed';
    transfer.completedBy = req.user._id;
    transfer.completedAt = new Date();
    await transfer.save();

    res.json({ success: true, transfer });
  } catch (error) {
    next(error);
  }
};

// @desc    Physical stock count reconciliation
// @route   POST /api/inventory/reconcile
exports.reconcileStock = async (req, res, next) => {
  try {
    const { inventoryItemId, countedQty, reason = 'Physical cycle count', branchId = null } = req.body;
    const counted = Number(countedQty);
    if (!inventoryItemId || !Number.isFinite(counted) || counted < 0) {
      return res.status(400).json({ success: false, message: 'Valid inventoryItemId and non-negative countedQty required' });
    }

    const item = await Inventory.findOne(scopeByTenant(req, { _id: inventoryItemId }));
    if (!item) return res.status(404).json({ success: false, message: 'Inventory item not found' });

    const systemQty = item.quantity;
    const varianceQty = counted - systemQty;
    const varianceCostPaisa = Math.round(varianceQty * toPaisa(item.purchaseCost || 0));

    item.quantity = counted;
    item.history.push({
      type: 'adjustment',
      change: varianceQty,
      previousQty: systemQty,
      newQty: counted,
      note: `Stock Reconciliation: ${reason}`,
      updatedBy: req.user._id
    });
    await item.save();

    await InventoryMovement.create({
      tenantId: item.tenantId || null,
      inventoryItem: item._id,
      type: 'adjustment',
      change: varianceQty,
      previousQty: systemQty,
      newQty: counted,
      unitCostPaisa: toPaisa(item.purchaseCost || 0),
      reason: `Reconciliation (${reason})`,
      actor: req.user._id
    });

    const record = await StockReconciliation.create({
      tenantId: item.tenantId || null,
      branchId: branchId || null,
      inventoryItem: item._id,
      systemQty,
      countedQty: counted,
      varianceQty,
      varianceCostPaisa,
      reason,
      reconciledBy: req.user._id
    });

    await recordAudit({
      req,
      action: 'STOCK_RECONCILED',
      entityType: 'Inventory',
      entityId: item._id,
      previousValues: { quantity: systemQty },
      updatedValues: { quantity: counted, varianceQty }
    });

    res.status(201).json({ success: true, reconciliation: record, item });
  } catch (error) {
    next(error);
  }
};

exports.getReconciliations = async (req, res, next) => {
  try {
    const logs = await StockReconciliation.find(scopeByTenant(req))
      .populate('inventoryItem', 'name unit')
      .populate('reconciledBy', 'name')
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, reconciliations: logs });
  } catch (error) {
    next(error);
  }
};
