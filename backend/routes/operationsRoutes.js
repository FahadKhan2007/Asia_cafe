const express = require('express');
const router = express.Router();
const { protect, optionalAuth, requirePermission } = require('../middleware/authMiddleware');
const {
  getFloorPlan,
  updateTableFloorPlan,
  getTableQrAssets,
  getQrTableMenu,
  getQrTableOrders,
  createQrTableOrder,
  getKioskCatalog,
  createKioskOrder,
  getWaiterOverview,
  createWaiterOrder,
  getPrioritizedKitchenQueue,
  updateKitchenItemStatus,
  getRecipesOverview,
  updateProductRecipe,
  getRecipeVersions,
  rollbackRecipeVersion,
  getWasteLogs,
  recordPrepWaste,
  getChecklists,
  createChecklist,
  toggleChecklistItem,
  getEquipmentSchedule,
  createEquipmentSchedule,
  completeEquipmentMaintenance,
  getShiftHandovers,
  generateShiftHandover
} = require('../controllers/operationsController');

// Public Self-Service Kiosk & QR code table ordering
router.get('/kiosk/catalog', getKioskCatalog);
router.post('/kiosk/orders', optionalAuth, createKioskOrder);
router.get('/qr/table/:qrToken', getQrTableMenu);
router.get('/qr/orders/:qrToken', getQrTableOrders);
router.post('/qr/order', optionalAuth, createQrTableOrder);

// Protected operational routes
router.use(protect);

// Floor plan, QR code export & Waiter portal
router.get('/tables/floor-plan', requirePermission('pos:access', 'orders:read'), getFloorPlan);
router.get('/tables/:id/qr', requirePermission('pos:access', 'orders:read'), getTableQrAssets);
router.patch('/tables/:id/floor-plan', requirePermission('pos:access', 'orders:write'), updateTableFloorPlan);
router.get('/waiter/overview', requirePermission('pos:access', 'orders:write'), getWaiterOverview);
router.post('/waiter/orders', requirePermission('pos:access', 'orders:write'), createWaiterOrder);

// Kitchen 7-station routing, workload balancing & item-level combination
router.get('/kitchen/queue', requirePermission('orders:read'), getPrioritizedKitchenQueue);
router.patch('/kitchen/orders/:orderId/items/:itemId/status', requirePermission('orders:status'), updateKitchenItemStatus);

// Recipe versioning & substitutions
router.get('/recipes', requirePermission('inventory:read', 'products:read'), getRecipesOverview);
router.get('/recipes/:productId/versions', requirePermission('inventory:read', 'products:read'), getRecipeVersions);
router.put('/recipes/:productId', requirePermission('products:write', 'inventory:write'), updateProductRecipe);
router.post('/recipes/:productId/rollback/:versionNumber', requirePermission('products:write'), rollbackRecipeVersion);

// Food prep waste tracking
router.get('/waste', requirePermission('inventory:read', 'orders:read'), getWasteLogs);
router.post('/waste', requirePermission('inventory:write', 'orders:status'), recordPrepWaste);

// Checklists & Equipment Maintenance
router.get('/checklists', requirePermission('orders:read', 'inventory:read'), getChecklists);
router.post('/checklists', requirePermission('orders:status', 'inventory:write'), createChecklist);
router.patch('/checklists/:id/toggle', requirePermission('orders:status', 'inventory:read'), toggleChecklistItem);

router.get('/equipment', requirePermission('inventory:read', 'orders:read'), getEquipmentSchedule);
router.post('/equipment', requirePermission('inventory:write', 'settings:write'), createEquipmentSchedule);
router.patch('/equipment/:id/complete', requirePermission('inventory:write', 'orders:status'), completeEquipmentMaintenance);

// Automated Shift Handover Reports
router.get('/handover', requirePermission('orders:read', 'reports:read'), getShiftHandovers);
router.post('/handover/generate', requirePermission('pos:access', 'reports:read', 'orders:status'), generateShiftHandover);

module.exports = router;
