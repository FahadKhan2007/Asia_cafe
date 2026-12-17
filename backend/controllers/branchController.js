const Branch = require('../models/Branch');
const BranchInventory = require('../models/BranchInventory');
const Order = require('../models/Order');
const Staff = require('../models/Staff');
const { scopeByTenant } = require('../middleware/tenantMiddleware');
const { recordAudit } = require('../services/auditService');

const canAccessBranch = (user, branchId) => {
  if (!user) return false;
  if (['super_admin', 'admin', 'restaurant_admin'].includes(user.role)) return true;
  if (!user.branchId) return true;
  return user.branchId.toString() === branchId.toString();
};

// @desc    List branches
// @route   GET /api/branches
exports.getBranches = async (req, res, next) => {
  try {
    const filter = { ...scopeByTenant(req) };
    if (req.user?.branchId && !['super_admin', 'admin', 'restaurant_admin'].includes(req.user.role)) {
      filter._id = req.user.branchId;
    }
    const branches = await Branch.find(filter)
      .populate('manager', 'name email')
      .sort({ createdAt: -1 });
    res.json({ success: true, branches });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a branch / franchise location
// @route   POST /api/branches
exports.createBranch = async (req, res, next) => {
  try {
    const {
      name,
      code,
      city = 'Lahore',
      address,
      phone = '',
      franchiseOwnerName = 'ASIA CAFE Central',
      subscriptionPlan = 'Enterprise',
      deliveryZones = []
    } = req.body;

    const branch = await Branch.create({
      tenantId: req.tenantId || null,
      name,
      code: String(code || `BR-${Date.now().toString().slice(-4)}`).toUpperCase(),
      city,
      address,
      phone,
      franchiseOwnerName,
      subscriptionPlan,
      deliveryZones,
      manager: req.user._id
    });

    await recordAudit({
      req,
      action: 'BRANCH_CREATED',
      entityType: 'Branch',
      entityId: branch._id,
      updatedValues: { name: branch.name, code: branch.code, city: branch.city }
    });

    res.status(201).json({ success: true, branch });
  } catch (error) {
    next(error);
  }
};

// @desc    Update branch details or unavailable menu items
// @route   PUT /api/branches/:id
exports.updateBranch = async (req, res, next) => {
  try {
    if (!canAccessBranch(req.user, req.params.id)) {
      return res.status(403).json({ success: false, message: 'Cross-branch access denied' });
    }
    const branch = await Branch.findOneAndUpdate(
      { _id: req.params.id, ...scopeByTenant(req) },
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!branch) return res.status(404).json({ success: false, message: 'Branch not found' });
    res.json({ success: true, branch });
  } catch (error) {
    next(error);
  }
};

// @desc    Get branch-specific inventory
// @route   GET /api/branches/:id/inventory
exports.getBranchInventory = async (req, res, next) => {
  try {
    if (!canAccessBranch(req.user, req.params.id)) {
      return res.status(403).json({ success: false, message: 'Branch isolation violation: access denied' });
    }
    const items = await BranchInventory.find({
      branch: req.params.id,
      ...scopeByTenant(req)
    }).populate('inventoryItem', 'name unit costPerUnit category');
    res.json({ success: true, inventory: items });
  } catch (error) {
    next(error);
  }
};

// @desc    Update or allocate stock in a branch inventory
// @route   PUT /api/branches/:id/inventory
exports.upsertBranchInventory = async (req, res, next) => {
  try {
    if (!canAccessBranch(req.user, req.params.id)) {
      return res.status(403).json({ success: false, message: 'Branch isolation violation: access denied' });
    }
    const { inventoryItemId, quantity, minimumStock = 10 } = req.body;
    const branch = await Branch.findOne({ _id: req.params.id, ...scopeByTenant(req) });
    if (!branch) return res.status(404).json({ success: false, message: 'Branch not found' });

    const doc = await BranchInventory.findOneAndUpdate(
      { branch: branch._id, inventoryItem: inventoryItemId },
      {
        $set: {
          tenantId: branch.tenantId || req.tenantId || null,
          quantity: Math.max(0, Number(quantity) || 0),
          minimumStock: Math.max(0, Number(minimumStock) || 10),
          lastRestockedAt: new Date()
        }
      },
      { new: true, upsert: true }
    );

    res.json({ success: true, item: doc });
  } catch (error) {
    next(error);
  }
};

// @desc    Branch-wise performance & franchise comparison analytics
// @route   GET /api/branches/analytics/comparison
exports.getBranchComparison = async (req, res, next) => {
  try {
    const branches = await Branch.find(scopeByTenant(req)).lean();
    const comparisons = [];

    for (const br of branches) {
      const [orderStats, staffCount] = await Promise.all([
        Order.aggregate([
          { $match: { branchId: br._id, orderStatus: { $nin: ['Cancelled', 'Rejected'] } } },
          {
            $group: {
              _id: null,
              totalRevenuePKR: { $sum: '$totalPrice' },
              orderCount: { $sum: 1 }
            }
          }
        ]),
        Staff.countDocuments({ branchId: br._id })
      ]);

      const rev = Math.round(orderStats[0]?.totalRevenuePKR || 0);
      const cnt = orderStats[0]?.orderCount || 0;
      comparisons.push({
        branchId: br._id,
        name: br.name,
        code: br.code,
        city: br.city,
        franchiseOwnerName: br.franchiseOwnerName,
        subscriptionPlan: br.subscriptionPlan,
        orderCount: cnt,
        totalRevenuePKR: rev,
        avgOrderValuePKR: cnt > 0 ? Math.round(rev / cnt) : 0,
        staffCount
      });
    }

    res.json({ success: true, comparisons });
  } catch (error) {
    next(error);
  }
};
