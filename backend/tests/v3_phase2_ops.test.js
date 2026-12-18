const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'asia_cafe_test_secret_key_for_ci';

const app = require('../server');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const InventoryMovement = require('../models/InventoryMovement');
const DiningTable = require('../models/DiningTable');
const Order = require('../models/Order');
const RecipeVersion = require('../models/RecipeVersion');
const PrepWasteLog = require('../models/PrepWasteLog');
const OperationalChecklist = require('../models/OperationalChecklist');
const EquipmentMaintenance = require('../models/EquipmentMaintenance');
const ShiftHandover = require('../models/ShiftHandover');
const { ensureCatalogSeeded } = require('../seeder');

describe('V3 Phase 2: Restaurant Operations, Floor Plan, QR Ordering & KDS Prioritization', () => {
  const createdIds = {
    users: [],
    categories: [],
    products: [],
    inventories: [],
    tables: [],
    orders: [],
    recipeVersions: [],
    wasteLogs: [],
    checklists: [],
    equipment: [],
    handovers: []
  };

  let managerToken;
  let waiterToken;
  let customerToken;
  let testProduct;
  let testInventory;
  let testTable;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }
    await ensureCatalogSeeded();

    const ts = Date.now();
    const createUserWithRole = async (name, email, role) => {
      const reg = await request(app).post('/api/auth/register').send({
        name,
        email,
        phone: '03001234567',
        password: 'Password123!'
      });
      assert.equal(reg.status, 201);
      createdIds.users.push(reg.body.user._id);
      if (role !== 'customer') {
        await User.findByIdAndUpdate(reg.body.user._id, { role });
      }
      const login = await request(app).post('/api/auth/login').send({
        email,
        password: 'Password123!'
      });
      assert.equal(login.status, 200);
      return login.body.token;
    };

    managerToken = await createUserWithRole('Ops Manager', `ops_mgr_${ts}@asiacafe.test`, 'manager');
    waiterToken = await createUserWithRole('Floor Waiter', `ops_waiter_${ts}@asiacafe.test`, 'waiter');
    customerToken = await createUserWithRole('QR Customer', `ops_cust_${ts}@asiacafe.test`, 'customer');

    const cat = await Category.create({
      name: `OpsCat_${ts}`,
      slug: `opscat-${ts}`,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600'
    });
    createdIds.categories.push(cat._id);

    testInventory = await Inventory.create({
      name: `Ops Patty ${ts}`,
      sku: `INV-OPS-${ts}`,
      unit: 'pcs',
      quantity: 50,
      minStock: 10,
      purchaseCost: 200
    });
    createdIds.inventories.push(testInventory._id);

    testProduct = await Product.create({
      name: `Ops Zinger Burger ${ts}`,
      slug: `ops-zinger-${ts}`,
      description: 'Phase 2 Operations Test Burger',
      price: 1000,
      category: cat._id,
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600',
      stockQuantity: 40,
      ingredients: ['Sesame Bun', 'Chicken Fillet', 'Cheddar Cheese'],
      substitutions: [
        {
          originalIngredient: 'Sesame Bun',
          substituteIngredient: 'Brioche Gluten-Free Bun',
          extraPricePaisa: 15000,
          isAvailable: true
        }
      ],
      inventoryRecipe: [{ inventoryItem: testInventory._id, quantityRequired: 1, unit: 'pcs' }]
    });
    createdIds.products.push(testProduct._id);

    testTable = await DiningTable.create({
      tableNumber: `OPS-${ts.toString().slice(-4)}`,
      label: 'Phase 2 Window Table',
      section: 'Main Hall',
      capacity: 4,
      floorPlan: { x: 20, y: 25, width: 15, height: 15, shape: 'square' }
    });
    createdIds.tables.push(testTable._id);
  });

  after(async () => {
    await Order.deleteMany({ _id: { $in: createdIds.orders } });
    await RecipeVersion.deleteMany({ product: { $in: createdIds.products } });
    await PrepWasteLog.deleteMany({ _id: { $in: createdIds.wasteLogs } });
    await OperationalChecklist.deleteMany({ _id: { $in: createdIds.checklists } });
    await EquipmentMaintenance.deleteMany({ _id: { $in: createdIds.equipment } });
    await ShiftHandover.deleteMany({ _id: { $in: createdIds.handovers } });
    await DiningTable.deleteMany({ _id: { $in: createdIds.tables } });
    await Product.deleteMany({ _id: { $in: createdIds.products } });
    await InventoryMovement.deleteMany({ inventoryItem: { $in: createdIds.inventories } });
    await Inventory.deleteMany({ _id: { $in: createdIds.inventories } });
    await Category.deleteMany({ _id: { $in: createdIds.categories } });
    await User.deleteMany({ _id: { $in: createdIds.users } });
    await mongoose.connection.close();
  });

  it('supports floor-plan layout updates, QR table lookup & server-priced QR dine-in orders', async () => {
    const fpRes = await request(app)
      .patch(`/api/ops/tables/${testTable._id}/floor-plan`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        floorPlan: { x: 45, y: 50, width: 18, height: 18, shape: 'round' },
        regenerateQr: true
      });
    assert.equal(fpRes.status, 200);
    assert.equal(fpRes.body.table.floorPlan.x, 45);
    assert.equal(fpRes.body.table.floorPlan.shape, 'round');
    const qrToken = fpRes.body.table.qrToken;
    assert.ok(qrToken);

    const qrMenuRes = await request(app).get(`/api/ops/qr/table/${qrToken}`);
    assert.equal(qrMenuRes.status, 200);
    assert.equal(qrMenuRes.body.table.tableNumber, testTable.tableNumber);

    const qrOrderRes = await request(app)
      .post('/api/ops/qr/order')
      .send({
        qrToken,
        customerName: 'Dine-in Diner',
        orderItems: [
          {
            product: testProduct._id,
            quantity: 2,
            substitution: 'Brioche Gluten-Free Bun'
          }
        ]
      });
    assert.equal(qrOrderRes.status, 201);
    createdIds.orders.push(qrOrderRes.body.order._id);
    assert.equal(qrOrderRes.body.order.orderType, 'dine-in');
    assert.equal(qrOrderRes.body.order.tableNumber, testTable.tableNumber);
    // (1000 + 150) * 2 = 2300 itemsPrice -> 230000 paisa
    assert.equal(qrOrderRes.body.order.minorUnitSnapshot.itemsPaisa, 230000);
    assert.equal(qrOrderRes.body.table.status, 'occupied');
  });

  it('allows Waiter mobile ordering (blocking customer role) and computes Kitchen workload priority queue', async () => {
    const blocked = await request(app)
      .post('/api/ops/waiter/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ tableId: testTable._id, orderItems: [{ product: testProduct._id, quantity: 1 }] });
    assert.equal(blocked.status, 403);

    const waiterRes = await request(app)
      .post('/api/ops/waiter/orders')
      .set('Authorization', `Bearer ${waiterToken}`)
      .send({
        tableId: testTable._id,
        orderItems: [{ product: testProduct._id, quantity: 1 }],
        priority: 'VIP',
        notes: 'VIP guest table rush'
      });
    assert.equal(waiterRes.status, 201);
    createdIds.orders.push(waiterRes.body.order._id);
    assert.equal(waiterRes.body.order.priority, 'VIP');

    const kdsRes = await request(app)
      .get('/api/ops/kitchen/queue')
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(kdsRes.status, 200);
    assert.ok(Array.isArray(kdsRes.body.workload));
    assert.equal(kdsRes.body.workload.length, 7);
    assert.ok(kdsRes.body.orders.length >= 2);
    const vipIdx = kdsRes.body.orders.findIndex((o) => o._id === waiterRes.body.order._id);
    const normalIdx = kdsRes.body.orders.findIndex(
      (o) => o.tableNumber === testTable.tableNumber && o.priority === 'Normal'
    );
    assert.ok(vipIdx >= 0 && (normalIdx === -1 || vipIdx < normalIdx));
  });

  it('tracks immutable recipe version history, rollbacks, waste stock deduction, checklists, maintenance & shift handovers', async () => {
    // 1. Recipe update + rollback
    const upRes = await request(app)
      .put(`/api/ops/recipes/${testProduct._id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        ingredients: ['Brioche Bun', 'Double Chicken Fillet'],
        changeSummary: 'Switched to brioche double patty'
      });
    assert.equal(upRes.status, 200);
    assert.equal(upRes.body.product.recipeVersion, 2);

    const rbRes = await request(app)
      .post(`/api/ops/recipes/${testProduct._id}/rollback/1`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(rbRes.status, 200);
    assert.equal(rbRes.body.product.recipeVersion, 3);
    assert.ok(rbRes.body.product.ingredients.includes('Sesame Bun'));

    // 2. Prep waste tracking deducts inventory atomically
    const invBefore = await Inventory.findById(testInventory._id);
    const wasteRes = await request(app)
      .post('/api/ops/waste')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        inventoryItemId: testInventory._id,
        quantity: 2,
        reason: 'Overcooked',
        station: 'Burger'
      });
    assert.equal(wasteRes.status, 201);
    createdIds.wasteLogs.push(wasteRes.body.log._id);
    assert.equal(wasteRes.body.log.estimatedCostPaisa, 40000); // 2 * 200 PKR = 400 PKR = 40000 paisa
    const invAfter = await Inventory.findById(testInventory._id);
    assert.equal(invAfter.quantity, invBefore.quantity - 2);

    // 3. Operational checklist completion tracking
    const chkRes = await request(app)
      .post('/api/ops/checklists')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ checklistType: 'Opening', items: ['Check fryer oil', 'Verify POS'] });
    assert.equal(chkRes.status, 201);
    createdIds.checklists.push(chkRes.body.checklist._id);

    const toggleRes = await request(app)
      .patch(`/api/ops/checklists/${chkRes.body.checklist._id}/toggle`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ itemId: chkRes.body.checklist.items[0]._id });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.checklist.completionPercent, 50);

    // 4. Equipment maintenance overdue check & completion cycle
    const eqRes = await request(app)
      .post('/api/ops/equipment')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({
        equipmentName: 'Charcoal Grill Hood',
        intervalDays: 14,
        nextDueDate: new Date(Date.now() - 86400000).toISOString(),
        estimatedCostPKR: 1500
      });
    assert.equal(eqRes.status, 201);
    createdIds.equipment.push(eqRes.body.equipment._id);
    assert.equal(eqRes.body.equipment.status, 'Overdue');

    const compEqRes = await request(app)
      .patch(`/api/ops/equipment/${eqRes.body.equipment._id}/complete`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ technicianName: 'Tech Ali' });
    assert.equal(compEqRes.status, 200);
    assert.equal(compEqRes.body.equipment.status, 'Scheduled');

    // 5. Automated shift handover report generation
    const hoRes = await request(app)
      .post('/api/ops/handover/generate')
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ shiftLabel: 'Ops Test Shift', handoverNotes: 'All handovers verified' });
    assert.equal(hoRes.status, 201);
    createdIds.handovers.push(hoRes.body.handover._id);
    assert.ok(hoRes.body.handover.metrics.ordersCount >= 2);
    assert.ok(hoRes.body.handover.metrics.wasteCostPaisa >= 40000);
  });

  it('generates downloadable table QR SVG/PNG, allows multiple QR orders per table, and blocks unauthorized table reassignment', async () => {
    const qrAssetRes = await request(app)
      .get(`/api/ops/tables/${testTable._id}/qr`)
      .set('Authorization', `Bearer ${managerToken}`);
    assert.equal(qrAssetRes.status, 200);
    assert.ok(qrAssetRes.body.svg.includes('<svg'));
    assert.ok(qrAssetRes.body.pngDataUrl.startsWith('data:image/png;base64,'));
    const qrToken = qrAssetRes.body.qrToken;

    // Unauthorized reassignment attempt using mismatched tableNumber must be blocked (403)
    const spoofRes = await request(app)
      .post('/api/ops/qr/order')
      .send({
        qrToken,
        tableNumber: 'T-99',
        orderItems: [{ product: testProduct._id, quantity: 1 }]
      });
    assert.equal(spoofRes.status, 403);

    // Second order for the exact same table succeeds and appends to activeOrderIds
    const secondOrdRes = await request(app)
      .post('/api/ops/qr/order')
      .send({
        qrToken,
        customerName: 'Table Round 2',
        orderItems: [{ product: testProduct._id, quantity: 1 }]
      });
    assert.equal(secondOrdRes.status, 201);
    createdIds.orders.push(secondOrdRes.body.order._id);
    assert.ok(secondOrdRes.body.table.activeOrderIds.length >= 2);

    const listQrRes = await request(app).get(`/api/ops/qr/orders/${qrToken}`);
    assert.equal(listQrRes.status, 200);
    assert.ok(listQrRes.body.orders.length >= 2);
  });

  it('supports Self-Service Kiosk catalog/orders, server token generation, and 7-station KDS item-level combination', async () => {
    const catRes = await request(app).get('/api/ops/kiosk/catalog');
    assert.equal(catRes.status, 200);
    assert.ok(catRes.body.categories.length >= 16);
    assert.ok(catRes.body.products.length >= 160);
    assert.ok(catRes.body.kioskSettings);

    // Pick a Pizza product & Drinks product alongside test burger for multi-station routing
    const pizzaProd = catRes.body.products.find((p) => p.category?.slug === 'pizza') || testProduct;
    const drinkProd = catRes.body.products.find((p) => p.category?.slug === 'cold-drinks') || testProduct;

    const kioskRes = await request(app)
      .post('/api/ops/kiosk/orders')
      .send({
        orderType: 'pickup',
        customerName: 'Kiosk Tester',
        paymentMethod: 'Cash at Counter',
        orderItems: [
          { product: testProduct._id, quantity: 1 },
          { product: pizzaProd._id, quantity: 1 },
          { product: drinkProd._id, quantity: 1 }
        ]
      });
    assert.equal(kioskRes.status, 201);
    const kOrder = kioskRes.body.order;
    createdIds.orders.push(kOrder._id);
    assert.equal(kOrder.orderSource, 'kiosk');
    assert.ok(kOrder.kioskToken.startsWith('K-'));
    assert.equal(kOrder.orderItems.length, 3);

    const stationsAssigned = kOrder.orderItems.map((i) => i.kitchenStation);
    assert.ok(stationsAssigned.includes('Burger Station'));
    if (pizzaProd !== testProduct) assert.ok(stationsAssigned.includes('Pizza Station'));
    if (drinkProd !== testProduct) assert.ok(stationsAssigned.includes('Drinks Station'));

    // Start preparing first item -> parent order enters Preparing
    const s1 = await request(app)
      .patch(`/api/ops/kitchen/orders/${kOrder._id}/items/${kOrder.orderItems[0]._id}/status`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send({ prepStatus: 'Preparing' });
    assert.equal(s1.status, 200);
    assert.equal(s1.body.order.orderStatus, 'Preparing');

    // Mark every item Ready -> stations automatically combine into Ready for Pickup
    let finalRes;
    for (const it of kOrder.orderItems) {
      finalRes = await request(app)
        .patch(`/api/ops/kitchen/orders/${kOrder._id}/items/${it._id}/status`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ prepStatus: 'Ready' });
      assert.equal(finalRes.status, 200);
    }
    assert.equal(finalRes.body.combinedReady, true);
    assert.equal(finalRes.body.order.orderStatus, 'Ready for Pickup');
  });
});
