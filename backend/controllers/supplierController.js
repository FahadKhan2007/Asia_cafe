const Supplier = require('../models/Supplier');
const InventoryPurchase = require('../models/InventoryPurchase');
const InventoryMovement = require('../models/InventoryMovement');
const Inventory = require('../models/Inventory');
const { syncProductsForInventory } = require('../services/inventoryService');
const { recordAudit } = require('../services/auditService');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { toPaisa } = require('../utils/money');

exports.getSuppliers = async (req, res, next) => {
  try {
    const suppliers = await Supplier.find(scopeByTenant(req)).sort('name');
    res.json({ success: true, count: suppliers.length, suppliers });
  } catch (error) {
    next(error);
  }
};

exports.createSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.create({
      ...req.body,
      tenantId: req.tenantId || null
    });
    await recordAudit({
      req,
      action: 'SUPPLIER_CREATED',
      entityType: 'Supplier',
      entityId: supplier._id,
      updatedValues: { name: supplier.name, phone: supplier.phone }
    });
    res.status(201).json({ success: true, supplier });
  } catch (error) {
    next(error);
  }
};

exports.updateSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOneAndUpdate(
      scopeByTenant(req, { _id: req.params.id }),
      req.body,
      { new: true, runValidators: true }
    );
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    res.json({ success: true, supplier });
  } catch (error) {
    next(error);
  }
};

exports.deleteSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findOneAndDelete(scopeByTenant(req, { _id: req.params.id }));
    if (!supplier) return res.status(404).json({ success: false, message: 'Supplier not found' });
    res.json({ success: true, message: 'Supplier removed' });
  } catch (error) {
    next(error);
  }
};

// @desc    Record an inventory purchase from a supplier & restock atomically
// @route   POST /api/suppliers/purchases
// @access  Private/Admin (inventory:write)
exports.recordPurchase = async (req, res, next) => {
  try {
    const { inventoryItemId, supplierId, quantity, unitCostPKR, invoiceNumber = '', notes = '' } = req.body;
    const qty = Number(quantity);
    if (!inventoryItemId || !qty || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Valid inventoryItemId and positive quantity required' });
    }

    const inv = await Inventory.findById(inventoryItemId);
    if (!inv) return res.status(404).json({ success: false, message: 'Inventory item not found' });

    const unitCostPaisa = toPaisa(unitCostPKR !== undefined ? unitCostPKR : inv.purchaseCost || 0);
    const totalCostPaisa = Math.round(unitCostPaisa * qty);
    const prevQty = inv.quantity;
    const newQty = prevQty + qty;

    inv.quantity = newQty;
    if (unitCostPKR !== undefined) inv.purchaseCost = Number(unitCostPKR);
    inv.history.unshift({
      type: 'restock',
      change: qty,
      previousQty: prevQty,
      newQty,
      note: `Purchase ${invoiceNumber || ''} ${notes}`.trim(),
      updatedBy: req.user._id
    });
    await inv.save();

    const purchase = await InventoryPurchase.create({
      tenantId: req.tenantId || null,
      inventoryItem: inv._id,
      supplier: supplierId || null,
      quantity: qty,
      unitCostPaisa,
      totalCostPaisa,
      invoiceNumber,
      notes,
      receivedBy: req.user._id
    });

    await InventoryMovement.create({
      tenantId: req.tenantId || null,
      inventoryItem: inv._id,
      type: 'purchase',
      change: qty,
      previousQty: prevQty,
      newQty,
      unitCostPaisa,
      reason: `Supplier Purchase ${invoiceNumber || ''}`.trim(),
      actor: req.user._id
    });

    await syncProductsForInventory(inv);
    await recordAudit({
      req,
      action: 'INVENTORY_PURCHASE_RECORDED',
      entityType: 'InventoryPurchase',
      entityId: purchase._id,
      updatedValues: { inventoryItem: inv.name, quantity: qty, totalCostPaisa }
    });

    res.status(201).json({ success: true, purchase, inventory: inv });
  } catch (error) {
    next(error);
  }
};

exports.getPurchases = async (req, res, next) => {
  try {
    const purchases = await InventoryPurchase.find(scopeByTenant(req))
      .populate('inventoryItem', 'name sku unit')
      .populate('supplier', 'name phone')
      .sort('-purchasedAt')
      .limit(100);
    res.json({ success: true, count: purchases.length, purchases });
  } catch (error) {
    next(error);
  }
};

exports.getInventoryMovements = async (req, res, next) => {
  try {
    const movements = await InventoryMovement.find(scopeByTenant(req))
      .populate('inventoryItem', 'name sku unit')
      .populate('order', 'orderNumber')
      .sort('-createdAt')
      .limit(150);
    res.json({ success: true, count: movements.length, movements });
  } catch (error) {
    next(error);
  }
};
