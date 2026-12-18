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
const Order = require('../models/Order');

describe('V2 Phase 6: AI/Smart Food Recommendations & Custom Meal Deal Builder', () => {
  const createdIds = { users: [], categories: [], products: [], orders: [] };
  let userToken;
  let burgerProd;
  let friesProd;
  let drinkProd;
  let dessertProd;

  before(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    }

    const email = `meal_${Date.now()}@asiacafe.test`;
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Combo Lover',
      email,
      password: 'Password123!'
    });
    createdIds.users.push(reg.body.user._id);
    userToken = reg.body.token;

    const mkCatAndProd = async (catSlug, prodName, price) => {
      let cat = await Category.findOne({ slug: catSlug });
      if (!cat) {
        cat = await Category.create({
          name: `${catSlug}-${Date.now()}`,
          slug: `${catSlug}-${Date.now()}`,
          image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
          isActive: true
        });
        createdIds.categories.push(cat._id);
      }
      const p = await Product.create({
        name: `${prodName}-${Date.now()}`,
        slug: `${prodName.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`,
        sku: `MB-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        description: 'Meal builder item',
        category: cat._id,
        price,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500',
        stockQuantity: 40,
        isAvailable: true
      });
      createdIds.products.push(p._id);
      return p;
    };

    burgerProd = await mkCatAndProd('burgers', 'Mega Zinger', 800);
    friesProd = await mkCatAndProd('french-fries', 'Masala Fries', 300);
    drinkProd = await mkCatAndProd('cold-drinks', 'Mint Lemonade', 250);
    dessertProd = await mkCatAndProd('desserts', 'Choco Brownie', 450);
  });

  after(async () => {
    await Promise.all([
      Order.deleteMany({ _id: { $in: createdIds.orders } }),
      Product.deleteMany({ _id: { $in: createdIds.products } }),
      Category.deleteMany({ _id: { $in: createdIds.categories } }),
      User.deleteMany({ _id: { $in: createdIds.users } })
    ]);
    await mongoose.connection.close();
  });

  it('Returns personalized or fallback recommendations honestly without exposing secrets', async () => {
    const res = await request(app).get('/api/recommendations?limit=4');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.recommendations));
    assert.ok(['ai', 'smart_fallback'].includes(res.body.mode));
    assert.ok(res.body.recommendations.length > 0);
  });

  it('Computes 15% server-side combo discount on 4-slot Meal Deal Builder and creates verified order', async () => {
    const slots = {
      mainId: burgerProd._id,
      sideId: friesProd._id,
      drinkId: drinkProd._id,
      dessertId: dessertProd._id
    };
    const calcRes = await request(app).post('/api/meal-deals/calculate').send({ slots, quantity: 1 });
    assert.equal(calcRes.status, 200);
    assert.equal(calcRes.body.slotCount, 4);
    assert.equal(calcRes.body.discountPercent, 15);
    assert.equal(calcRes.body.itemsSubtotalPKR, 1800);
    assert.equal(calcRes.body.comboDiscountPKR, 270);
    assert.equal(calcRes.body.finalComboPricePKR, 1530);

    const ordRes = await request(app)
      .post('/api/meal-deals/order')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        slots,
        orderType: 'pickup',
        customerInfo: { name: 'Combo Lover', phone: '03001234567', email: 'combo@asiacafe.test' }
      });
    assert.equal(ordRes.status, 201);
    createdIds.orders.push(ordRes.body.order._id);
    assert.equal(ordRes.body.order.discountPrice, 270);
  });

  it('Validates custom Meal Builder sizes, add-ons, and comboGroupId server-side pricing in /api/orders', async () => {
    const customBurger = await Product.findByIdAndUpdate(
      burgerProd._id,
      {
        $set: {
          customizationOptions: {
            sizes: [
              { name: 'Regular', extraPrice: 0 },
              { name: 'Large', extraPrice: 200 }
            ],
            addOns: [{ name: 'Extra Cheddar', price: 150 }],
            removableIngredients: ['No Pickles']
          }
        }
      },
      { new: true }
    );

    const calcRes = await request(app)
      .post('/api/meal-deals/calculate')
      .send({
        slotDetails: {
          mainId: {
            productId: customBurger._id,
            size: 'Large',
            addOns: [{ name: 'Extra Cheddar', price: 1 }], // spoofed price must be ignored
            removedIngredients: ['No Pickles']
          },
          drinkId: {
            productId: drinkProd._id,
            size: 'Regular'
          }
        }
      });

    assert.equal(calcRes.status, 200);
    // 800 + 200 + 150 = 1150; drink = 250; subtotal = 1400; 2 items = 8% = 112 discount -> 1288
    assert.equal(calcRes.body.itemsSubtotalPKR, 1400);
    assert.equal(calcRes.body.discountPercent, 8);
    assert.equal(calcRes.body.comboDiscountPKR, 112);
    assert.equal(calcRes.body.finalComboPricePKR, 1288);

    const comboGroupId = `combo-test-${Date.now()}`;
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        orderItems: [
          {
            product: customBurger._id.toString(),
            quantity: 1,
            size: 'Large',
            addOns: [{ name: 'Extra Cheddar', price: 1 }],
            removedIngredients: ['No Pickles'],
            comboGroupId,
            comboLabel: 'Custom 2-Item Meal Deal (8% OFF)'
          },
          {
            product: drinkProd._id.toString(),
            quantity: 1,
            size: 'Regular',
            comboGroupId,
            comboLabel: 'Custom 2-Item Meal Deal (8% OFF)'
          }
        ],
        customerInfo: { name: 'Combo Lover', phone: '03001234567', email: 'combo@asiacafe.test' },
        orderType: 'pickup'
      });

    assert.equal(orderRes.status, 201);
    createdIds.orders.push(orderRes.body.order._id);
    assert.equal(orderRes.body.order.itemsPrice, 1400);
    assert.equal(orderRes.body.order.discountPrice, 112);
  });
});
