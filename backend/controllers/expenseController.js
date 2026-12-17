const OperationalExpense = require('../models/OperationalExpense');
const Order = require('../models/Order');
const Inventory = require('../models/Inventory');
const InventoryMovement = require('../models/InventoryMovement');
const Refund = require('../models/Refund');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { recordAudit } = require('../services/auditService');
const { toPaisa, fromPaisa } = require('../utils/money');

exports.getExpenses = async (req, res, next) => {
  try {
    const expenses = await OperationalExpense.find(scopeByTenant(req)).sort('-incurredOn').limit(150);
    res.json({ success: true, count: expenses.length, expenses });
  } catch (error) {
    next(error);
  }
};

exports.createExpense = async (req, res, next) => {
  try {
    const { title, category = 'Other', amountPKR, incurredOn, notes = '' } = req.body;
    const amountPaisa = toPaisa(amountPKR);
    if (!title || amountPaisa <= 0) {
      return res.status(400).json({ success: false, message: 'Title and positive PKR amount are required' });
    }

    const expense = await OperationalExpense.create({
      tenantId: req.tenantId || null,
      title,
      category,
      amountPaisa,
      incurredOn: incurredOn ? new Date(incurredOn) : new Date(),
      notes,
      recordedBy: req.user._id
    });

    await recordAudit({
      req,
      action: 'EXPENSE_RECORDED',
      entityType: 'OperationalExpense',
      entityId: expense._id,
      updatedValues: { title, category, amountPKR: fromPaisa(amountPaisa) }
    });

    res.status(201).json({ success: true, expense });
  } catch (error) {
    next(error);
  }
};

exports.deleteExpense = async (req, res, next) => {
  try {
    const exp = await OperationalExpense.findOneAndDelete(scopeByTenant(req, { _id: req.params.id }));
    if (!exp) return res.status(404).json({ success: false, message: 'Expense not found' });
    res.json({ success: true, message: 'Expense deleted' });
  } catch (error) {
    next(error);
  }
};

// @desc    Real Financial Profit Report (Revenue - Refunds - Ingredient COGS - Operational Expenses)
// @route   GET /api/expenses/profit-summary
// @access  Private/Admin (reports:read)
exports.getProfitSummary = async (req, res, next) => {
  try {
    const { range = '30d' } = req.query;
    const days = range === '7d' ? 7 : range === '12m' ? 365 : range === 'today' ? 1 : 30;
    const fromDate = new Date(Date.now() - days * 86400000);
    if (range === 'today') fromDate.setHours(0, 0, 0, 0);

    const baseTenant = scopeByTenant(req);

    const [orders, expenses, refunds, inventoryItems, consumptionAgg] = await Promise.all([
      Order.find({
        ...baseTenant,
        createdAt: { $gte: fromDate },
        orderStatus: { $nin: ['Cancelled', 'Rejected'] }
      }).select('totalPrice taxPrice cogsPaisa paymentMethod paymentStatus isPaid orderItems'),
      OperationalExpense.find({ ...baseTenant, incurredOn: { $gte: fromDate } }),
      Refund.find({ ...baseTenant, refundedAt: { $gte: fromDate }, status: 'Processed' }),
      Inventory.find(baseTenant),
      InventoryMovement.aggregate([
        { $match: { ...baseTenant, createdAt: { $gte: fromDate }, type: { $in: ['order_deduction', 'waste', 'spoilage'] } } },
        { $group: { _id: { item: '$inventoryItem', type: '$type' }, totalQty: { $sum: { $abs: '$change' } } } }
      ])
    ]);

    const grossRevenuePaisa = orders.reduce((s, o) => s + toPaisa(o.totalPrice || 0), 0);
    const totalRefundsPaisa = refunds.reduce((s, r) => s + (r.amountPaisa || 0), 0);
    const netRevenuePaisa = Math.max(0, grossRevenuePaisa - totalRefundsPaisa);

    // Ingredient COGS from recorded order snapshots
    const cogsPaisa = orders.reduce((s, o) => s + (o.cogsPaisa || 0), 0);
    const grossProfitPaisa = Math.max(0, netRevenuePaisa - cogsPaisa);
    const operationalExpensesPaisa = expenses.reduce((s, e) => s + (e.amountPaisa || 0), 0);
    const netProfitPaisa = netRevenuePaisa - cogsPaisa - operationalExpensesPaisa;
    const taxCollectedPaisa = orders.reduce((s, o) => s + toPaisa(o.taxPrice || 0), 0);

    const ordersWithRecordedCogs = orders.filter((o) => (o.cogsPaisa || 0) > 0).length;
    const isEstimated = orders.length > 0 && ordersWithRecordedCogs < orders.length;

    // Product Profitability Breakdown
    const prodProfitMap = new Map();
    for (const o of orders) {
      for (const it of o.orderItems || []) {
        const key = it.name || 'Dish';
        if (!prodProfitMap.has(key)) {
          prodProfitMap.set(key, { name: key, qtySold: 0, revenuePKR: 0 });
        }
        const entry = prodProfitMap.get(key);
        entry.qtySold += Number(it.quantity) || 1;
        entry.revenuePKR += Number(it.itemTotal) || 0;
      }
    }
    const productProfitability = Array.from(prodProfitMap.values())
      .sort((a, b) => b.revenuePKR - a.revenuePKR)
      .slice(0, 12);

    // Inventory Stock Valuation
    const stockValuationPKR = Math.round(
      inventoryItems.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.purchaseCost) || 0), 0)
    );

    const paymentBreakdown = orders.reduce((acc, o) => {
      const m = o.paymentMethod || 'Cash on Delivery';
      acc[m] = (acc[m] || 0) + (o.totalPrice || 0);
      return acc;
    }, {});

    res.json({
      success: true,
      summary: {
        range,
        grossRevenuePKR: fromPaisa(grossRevenuePaisa),
        refundsPKR: fromPaisa(totalRefundsPaisa),
        netRevenuePKR: fromPaisa(netRevenuePaisa),
        ingredientCogsPKR: fromPaisa(cogsPaisa),
        grossProfitPKR: fromPaisa(grossProfitPaisa),
        operationalExpensesPKR: fromPaisa(operationalExpensesPaisa),
        netProfitPKR: fromPaisa(netProfitPaisa),
        taxCollectedPKR: fromPaisa(taxCollectedPaisa),
        accountingBasis: isEstimated ? 'Estimated (Partial BOM COGS)' : 'Verified Accounting Ledger',
        isEstimated,
        stockValuationPKR,
        paymentBreakdown,
        productProfitability,
        consumptionCount: consumptionAgg.length
      }
    });
  } catch (error) {
    next(error);
  }
};
