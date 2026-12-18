const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');

const User = require('./models/User');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Order = require('./models/Order');
const Review = require('./models/Review');
const Coupon = require('./models/Coupon');
const Setting = require('./models/Setting');
const Inventory = require('./models/Inventory');
const Staff = require('./models/Staff');
const Delivery = require('./models/Delivery');
const Reservation = require('./models/Reservation');
const Notification = require('./models/Notification');
const LoyaltyTransaction = require('./models/LoyaltyTransaction');
const Payment = require('./models/Payment');
const ContactMessage = require('./models/ContactMessage');
const Subscriber = require('./models/Subscriber');
const getExtraProducts = require('./extraProducts');
const { PRODUCT_IMAGE_MAP, CATEGORY_IMAGE_MAP } = require('./data/productImagesMap');

const toPKR = (usdVal) => {
  const num = Number(usdVal) || 0;
  if (num <= 0) return 0;
  return Math.max(50, Math.round((num * 100) / 10) * 10);
};

dotenv.config();

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe');
    console.log(`MongoDB Connected for Seeding: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`Error: ${error.message}`);
    if (require.main === module) process.exit(1);
    throw error;
  }
};

const DEFAULT_SETTING = {
  restaurantName: 'ASIA CAFE',
  tagline: 'Delicious Food, Delivered Fresh!',
  phone: '+92 300 5551234',
  email: 'contact@asiacafe.pk',
  whatsapp: '+923005551234',
  address: '124 MM Alam Road, Gulberg III, Lahore',
  city: 'Lahore',
  deliveryCharge: 150,
  minimumOrderAmount: 500,
  freeDeliveryThreshold: 2500,
  taxPercentage: 15,
  isAcceptingOrders: true,
  openingHours: {
    monday: '11:00 AM - 12:00 AM',
    tuesday: '11:00 AM - 12:00 AM',
    wednesday: '11:00 AM - 12:00 AM',
    thursday: '11:00 AM - 12:00 AM',
    friday: '11:00 AM - 02:00 AM',
    saturday: '11:00 AM - 02:00 AM',
    sunday: '12:00 PM - 12:00 AM'
  },
  announcement:
    '🔥 Flash Deal: Use code WELCOME50 for 50% OFF (up to Rs. 1,000)! Free delivery on orders above Rs. 2,500!',
  currency: 'Rs.',
  currencyCode: 'PKR',
  enableOnlinePayment: false,
  activePaymentProvider: 'none',
  loyaltyEnabled: true,
  loyaltyPointsPer100Rs: 5,
  loyaltyPointValueRs: 1,
  deliveryZones: [
    { name: 'Gulberg & Liberty', area: 'Gulberg I, II, III', postalCodes: ['54660', '54600'], fee: 120, minOrder: 500, estimatedTime: '20-30 mins', isActive: true },
    { name: 'DHA Phases 1-6', area: 'Defence Housing Authority', postalCodes: ['54792', '54810'], fee: 180, minOrder: 800, estimatedTime: '30-45 mins', isActive: true },
    { name: 'Model Town & Garden Town', area: 'Model Town / Garden Town', postalCodes: ['54700'], fee: 150, minOrder: 600, estimatedTime: '25-35 mins', isActive: true },
    { name: 'Johar Town & Bahria', area: 'Johar Town / Bahria Town', postalCodes: ['54782'], fee: 220, minOrder: 1000, estimatedTime: '35-50 mins', isActive: true },
    { name: 'Pickup at Restaurant', area: 'Branch Counter Pickup', postalCodes: ['00000'], fee: 0, minOrder: 0, estimatedTime: '15-20 mins', isActive: true }
  ]
};

const BASE_INVENTORIES = [
  { name: 'Artisan Brioche Buns', sku: 'INV-BUN-01', category: 'Bakery', unit: 'pcs', quantity: 450, minStock: 60, purchaseCost: 45 },
  { name: 'Flame-Grilled Beef Patties', sku: 'INV-BEF-01', category: 'Proteins', unit: 'pcs', quantity: 380, minStock: 50, purchaseCost: 190 },
  { name: 'Crispy Zinger Chicken Fillets', sku: 'INV-CHK-01', category: 'Proteins', unit: 'pcs', quantity: 520, minStock: 75, purchaseCost: 155 },
  { name: 'Hand-Stretched Pizza Dough', sku: 'INV-DGH-01', category: 'Bakery', unit: 'pcs', quantity: 260, minStock: 40, purchaseCost: 110 },
  { name: 'Premium Mozzarella Blend', sku: 'INV-CHZ-01', category: 'Dairy', unit: 'packs', quantity: 140, minStock: 25, purchaseCost: 950 },
  { name: 'Aged Cheddar Slices', sku: 'INV-CHZ-02', category: 'Dairy', unit: 'pcs', quantity: 600, minStock: 80, purchaseCost: 35 },
  { name: 'Straight-Cut Potato Fries', sku: 'INV-FRY-01', category: 'Produce', unit: 'packs', quantity: 210, minStock: 35, purchaseCost: 480 },
  { name: 'Super Kernel Basmati Rice', sku: 'INV-RIC-01', category: 'Produce', unit: 'kg', quantity: 120, minStock: 20, purchaseCost: 380 },
  { name: 'Shawarma Khubz Wraps', sku: 'INV-WRP-01', category: 'Bakery', unit: 'pcs', quantity: 300, minStock: 50, purchaseCost: 40 },
  { name: 'Smoked Garlic & BBQ Glaze', sku: 'INV-SAU-01', category: 'Sauces & Spices', unit: 'ltr', quantity: 45, minStock: 8, purchaseCost: 650 },
  { name: 'Arabica Espresso Roast', sku: 'INV-COF-01', category: 'Beverages', unit: 'kg', quantity: 24, minStock: 5, purchaseCost: 4200 },
  { name: 'Chilled Soda Cans (345ml)', sku: 'INV-DRK-01', category: 'Beverages', unit: 'pcs', quantity: 720, minStock: 100, purchaseCost: 85 }
];

const RAW_CATEGORIES = [
  {
    name: 'Burgers',
    slug: 'burgers',
    description: 'Juicy handcrafted flame-grilled burgers with premium patties & toasted brioche buns.',
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80',
    displayOrder: 1
  },
  {
    name: 'Pizza',
    slug: 'pizza',
    description: 'Stone-baked artisan pizzas topped with signature marinara, mozzarella and gourmet ingredients.',
    image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600&auto=format&fit=crop&q=80',
    displayOrder: 2
  },
  {
    name: 'Fried Chicken',
    slug: 'fried-chicken',
    description: 'Golden, crispy, secret-blend spiced fried chicken that stays tender and juicy inside.',
    image: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=600&auto=format&fit=crop&q=80',
    displayOrder: 3
  },
  {
    name: 'Sandwiches',
    slug: 'sandwiches',
    description: 'Freshly toasted club sandwiches, subs, and paninis packed with flavorful meats and cheese.',
    image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600&auto=format&fit=crop&q=80',
    displayOrder: 4
  },
  {
    name: 'Shawarma',
    slug: 'shawarma',
    description: 'Authentic Middle-Eastern rotisserie carved shawarma wraps loaded with garlic toum & pickles.',
    image: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=600&auto=format&fit=crop&q=80',
    displayOrder: 5
  },
  {
    name: 'French Fries',
    slug: 'french-fries',
    description: 'Crispy golden potato fries, seasoned wedges, cheesy loaded fries & fiery peri peri.',
    image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600&auto=format&fit=crop&q=80',
    displayOrder: 6
  },
  {
    name: 'Pasta',
    slug: 'pasta',
    description: 'Creamy fettuccine alfredo, fiery arrabbiata, and oven-baked lasagna.',
    image: 'https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=600&auto=format&fit=crop&q=80',
    displayOrder: 7
  },
  {
    name: 'BBQ',
    slug: 'bbq',
    description: 'Smoky slow-cooked ribs, glazed chicken wings, and succulent grilled steaks.',
    image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=600&auto=format&fit=crop&q=80',
    displayOrder: 8
  },
  {
    name: 'Rice and Biryani',
    slug: 'rice-and-biryani',
    description: 'Aromatic basmati rice, royal dum biryani, and flavorful wok-tossed fried rice.',
    image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop&q=80',
    displayOrder: 9
  },
  {
    name: 'Fast Food Combos',
    slug: 'fast-food-combos',
    description: 'Value-packed combo meals pairing your favorite burger or chicken with fries & cold drinks.',
    image: 'https://images.unsplash.com/photo-1610440042657-612c34d95e9f?w=600&auto=format&fit=crop&q=80',
    displayOrder: 10
  },
  {
    name: 'Snacks',
    slug: 'snacks',
    description: 'Quick bites, mozzarella sticks, onion rings, chicken tenders, and samosas.',
    image: 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?w=600&auto=format&fit=crop&q=80',
    displayOrder: 11
  },
  {
    name: 'Desserts',
    slug: 'desserts',
    description: 'Warm chocolate lava cake, glazed donuts, velvety cheesecakes, and fudge brownies.',
    image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&auto=format&fit=crop&q=80',
    displayOrder: 12
  },
  {
    name: 'Ice Cream',
    slug: 'ice-cream',
    description: 'Rich artisanal gelato, waffle sundaes, loaded milkshakes, and soft-serve swirls.',
    image: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=600&auto=format&fit=crop&q=80',
    displayOrder: 13
  },
  {
    name: 'Cold Drinks',
    slug: 'cold-drinks',
    description: 'Chilled sodas, lemon mint coolers, iced teas, and sparkling refreshments.',
    image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=600&auto=format&fit=crop&q=80',
    displayOrder: 14
  },
  {
    name: 'Fresh Juices',
    slug: 'fresh-juices',
    description: '100% pure cold-pressed natural fruit juices, smoothies, and detox blends.',
    image: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=600&auto=format&fit=crop&q=80',
    displayOrder: 15
  },
  {
    name: 'Coffee and Tea',
    slug: 'coffee-and-tea',
    description: 'Espresso, cappuccino, iced caramel macchiato, and aromatic spiced masala chai.',
    image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=600&auto=format&fit=crop&q=80',
    displayOrder: 16
  }
];

const burgerCustomizations = {
  sizes: [
    { name: 'Single Patty', extraPrice: 0 },
    { name: 'Double Patty', extraPrice: 3.5 },
    { name: 'Triple Monster Patty', extraPrice: 6.0 }
  ],
  addOns: [
    { name: 'Extra Cheddar Cheese Slice', price: 1.25 },
    { name: 'Crispy Turkey Bacon Strips', price: 1.75 },
    { name: 'Smoked BBQ Aioli Sauce', price: 0.75 },
    { name: 'Grilled Caramelized Onions', price: 0.95 },
    { name: 'Spicy Jalapeños', price: 0.85 }
  ],
  removableIngredients: [
    'No Pickles',
    'No Raw Onions',
    'No Tomatoes',
    'No Mayo',
    'No Mustard'
  ]
};

const pizzaCustomizations = {
  sizes: [
    { name: 'Small 9"', extraPrice: 0 },
    { name: 'Medium 12"', extraPrice: 4.5 },
    { name: 'Large 14"', extraPrice: 8.0 }
  ],
  addOns: [
    { name: 'Stuffed Cheesy Crust', price: 2.99 },
    { name: 'Extra Mozzarella Layer', price: 2.0 },
    { name: 'Black Olives & Mushrooms', price: 1.5 },
    { name: 'Spicy Pepperoni Slices', price: 2.25 }
  ],
  removableIngredients: ['No Bell Peppers', 'No Oregano Flakes', 'No Onions']
};

const drinkCustomizations = {
  sizes: [
    { name: 'Regular 350ml', extraPrice: 0 },
    { name: 'Large 500ml', extraPrice: 1.25 }
  ],
  addOns: [
    { name: 'Extra Ice Cubes', price: 0 },
    { name: 'Fresh Mint Leaves', price: 0.5 },
    { name: 'Lemon Slice', price: 0.5 }
  ],
  removableIngredients: ['No Ice', 'Less Sugar']
};

const buildCatalogProducts = (catMap, categoryDocs, invMap) => {
  const products = [
      // 1. BURGERS
      {
        name: 'The Asia Royal Grand Burger',
        slug: 'the-asia-royal-grand-burger',
        description: 'Our flagship signature: Double pure Angus beef patties, aged English cheddar, crispy turkey bacon, caramelized onion jam, and Asia Cafe secret smoked paprika sauce on a toasted sesame brioche.',
        price: 11.99,
        discountPrice: 9.99,
        category: catMap['burgers'],
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Angus Beef', 'Toasted Brioche', 'Cheddar Cheese', 'Caramelized Onion', 'Turkey Bacon', 'Asia Secret Sauce'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 128,
        preparationTime: '12-15 mins',
        calories: 780,
        spiceLevel: 'Medium',
        customizationOptions: burgerCustomizations
      },
      {
        name: 'Firecracker Zinger Chicken Burger',
        slug: 'firecracker-zinger-chicken-burger',
        description: 'Extra crispy buttermilk-marinated fried chicken thigh tossed in habanero chili oil, crunchy shredded slaw, and spicy sriracha mayo on a golden brioche.',
        price: 9.49,
        discountPrice: 7.99,
        category: catMap['burgers'],
        image: 'https://images.unsplash.com/photo-1625813506062-0aeb1d7a094b?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Crispy Chicken Thigh', 'Spicy Slaw', 'Habanero Oil', 'Brioche Bun', 'Sriracha Mayo'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 94,
        preparationTime: '10-15 mins',
        calories: 690,
        spiceLevel: 'Hot',
        customizationOptions: burgerCustomizations
      },
      {
        name: 'Classic Smoky BBQ Beef Burger',
        slug: 'classic-smoky-bbq-beef-burger',
        description: 'Flame-broiled beef patty coated in sweet hickory BBQ sauce, topped with melted Monterey Jack cheese, crispy onion rings, and fresh dill pickles.',
        price: 10.49,
        discountPrice: 0,
        category: catMap['burgers'],
        image: 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Beef Patty', 'Hickory BBQ Sauce', 'Monterey Jack', 'Crispy Onion Strings', 'Pickles'],
        isFeatured: false,
        isBestSeller: false,
        rating: 4.7,
        numReviews: 62,
        preparationTime: '12-15 mins',
        calories: 720,
        spiceLevel: 'Mild',
        customizationOptions: burgerCustomizations
      },

      // 2. PIZZA
      {
        name: 'Signature Meat Overload Feast Pizza',
        slug: 'signature-meat-overload-feast-pizza',
        description: 'Loaded with spicy beef pepperoni, smoked Italian sausages, seasoned minced beef, turkey ham, and melted mozzarella over san marzano tomato sauce.',
        price: 16.99,
        discountPrice: 14.49,
        category: catMap['pizza'],
        image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Mozzarella', 'Pepperoni', 'Sausage', 'Minced Beef', 'San Marzano Sauce', 'Oregano'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 140,
        preparationTime: '18-22 mins',
        calories: 1250,
        spiceLevel: 'Medium',
        customizationOptions: pizzaCustomizations
      },
      {
        name: 'Creamy BBQ Chicken Tikka Pizza',
        slug: 'creamy-bbq-chicken-tikka-pizza',
        description: 'Tender marinated chicken tikka chunks, red onions, charred bell peppers, creamy garlic sauce base, and smoky barbecue swirl.',
        price: 15.49,
        discountPrice: 13.99,
        category: catMap['pizza'],
        image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Tikka Spiced Chicken', 'Red Onion', 'Capsicum', 'Garlic Cream Sauce', 'Mozzarella'],
        isFeatured: false,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 88,
        preparationTime: '18-20 mins',
        calories: 1100,
        spiceLevel: 'Medium',
        customizationOptions: pizzaCustomizations
      },

      // 3. FRIED CHICKEN
      {
        name: 'Asia Crunchy Crispy Fried Chicken (6 Pcs)',
        slug: 'asia-crunchy-crispy-fried-chicken-6pcs',
        description: '6 pieces of golden crispy fried bone-in chicken infused with our signature 12-spice recipe. Served with 2 garlic mayo dips.',
        price: 13.99,
        discountPrice: 11.99,
        category: catMap['fried-chicken'],
        image: 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Fresh Chicken', 'Secret 12 Spices', 'Garlic Mayo Dip', 'Buttermilk'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 175,
        preparationTime: '15-18 mins',
        calories: 980,
        spiceLevel: 'Mild',
        customizationOptions: {
          sizes: [
            { name: '4 Pieces', extraPrice: -3.0 },
            { name: '6 Pieces', extraPrice: 0 },
            { name: '9 Pieces Bucket', extraPrice: 5.5 }
          ],
          addOns: [
            { name: 'Extra Garlic Dip', price: 0.99 },
            { name: 'Extra Spicy Honey Glaze Dip', price: 1.2 }
          ],
          removableIngredients: []
        }
      },
      {
        name: 'Fiery Korean Glazed Wings (8 Pcs)',
        slug: 'fiery-korean-glazed-wings-8pcs',
        description: 'Double-fried crunchy chicken wings glazed in sweet & spicy gochujang sauce, sprinkled with toasted white sesame and chopped scallions.',
        price: 10.99,
        discountPrice: 9.49,
        category: catMap['fried-chicken'],
        image: 'https://images.unsplash.com/photo-1527477396000-e27163b481c2?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Chicken Wings', 'Gochujang Paste', 'Honey', 'White Sesame', 'Scallions'],
        isFeatured: false,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 112,
        preparationTime: '12-15 mins',
        calories: 640,
        spiceLevel: 'Hot',
        customizationOptions: {
          sizes: [
            { name: '8 Pieces', extraPrice: 0 },
            { name: '12 Pieces', extraPrice: 4.0 }
          ],
          addOns: [{ name: 'Blue Cheese Dip', price: 1.0 }],
          removableIngredients: ['No Sesame Seeds']
        }
      },

      // 4. SANDWICHES
      {
        name: 'Triple Decker Club Supreme Sandwich',
        slug: 'triple-decker-club-supreme-sandwich',
        description: 'Three layers of toasted sourdough stuffed with sliced smoked roast chicken breast, cheddar, fried egg, crisp lettuce, ripe tomatoes and herb mayo.',
        price: 8.99,
        discountPrice: 7.99,
        category: catMap['sandwiches'],
        image: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Toasted Sourdough', 'Roast Chicken', 'Cheddar', 'Fried Egg', 'Herb Mayo', 'Lettuce'],
        isFeatured: false,
        isBestSeller: false,
        rating: 4.7,
        numReviews: 45,
        preparationTime: '10-12 mins',
        calories: 620,
        spiceLevel: 'None',
        customizationOptions: burgerCustomizations
      },

      // 5. SHAWARMA
      {
        name: 'Grand Jumbo Chicken Shawarma Wrap',
        slug: 'grand-jumbo-chicken-shawarma-wrap',
        description: 'Tender marinated sliced chicken slow-roasted on the vertical spit, wrapped in fresh saj flatbread with Lebanese garlic toum sauce, french fries, and pickled cucumbers.',
        price: 7.99,
        discountPrice: 6.49,
        category: catMap['shawarma'],
        image: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Rotisserie Chicken', 'Saj Bread', 'Garlic Toum', 'French Fries Inside', 'Pickles'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 210,
        preparationTime: '8-10 mins',
        calories: 540,
        spiceLevel: 'Mild',
        customizationOptions: {
          sizes: [
            { name: 'Regular Roll', extraPrice: 0 },
            { name: 'Jumbo Size Double Meat', extraPrice: 3.0 }
          ],
          addOns: [
            { name: 'Extra Garlic Toum', price: 0.75 },
            { name: 'Spicy Shatta Chili Sauce', price: 0.5 },
            { name: 'Melted Cheddar', price: 1.0 }
          ],
          removableIngredients: ['No Pickles', 'No Fries Inside']
        }
      },

      // 6. FRENCH FRIES
      {
        name: 'Ultimate Loaded Cheesy Bacon Fries',
        slug: 'ultimate-loaded-cheesy-bacon-fries',
        description: 'Crispy skin-on golden potato fries smothered in warm molten cheese sauce, ranch dressing, crunchy smoked bacon bits, and diced jalapeños.',
        price: 6.99,
        discountPrice: 5.49,
        category: catMap['french-fries'],
        image: 'https://images.unsplash.com/photo-1585109649139-366815a0d713?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Skin-on Fries', 'Molten Cheddar', 'Ranch Sauce', 'Turkey Bacon Bits', 'Jalapeños'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 135,
        preparationTime: '8-10 mins',
        calories: 680,
        spiceLevel: 'Medium',
        customizationOptions: {
          sizes: [
            { name: 'Regular Tray', extraPrice: 0 },
            { name: 'Large Sharing Tray', extraPrice: 2.5 }
          ],
          addOns: [
            { name: 'Extra Melted Cheese', price: 1.5 },
            { name: 'Guacamole Scoop', price: 1.5 }
          ],
          removableIngredients: ['No Jalapeños', 'No Ranch']
        }
      },
      {
        name: 'Peri Peri Shake Fries',
        slug: 'peri-peri-shake-fries',
        description: 'Crisp hot french fries tossed in an aromatic South African fiery peri-peri seasoning blend.',
        price: 4.49,
        discountPrice: 0,
        category: catMap['french-fries'],
        image: 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Potatoes', 'Peri Peri Spice Blend', 'Sea Salt'],
        isFeatured: false,
        isBestSeller: false,
        rating: 4.6,
        numReviews: 70,
        preparationTime: '6-8 mins',
        calories: 380,
        spiceLevel: 'Medium',
        customizationOptions: {
          sizes: [
            { name: 'Regular', extraPrice: 0 },
            { name: 'Large', extraPrice: 1.5 }
          ],
          addOns: [{ name: 'Cheese Dip', price: 1.0 }],
          removableIngredients: []
        }
      },

      // 7. PASTA
      {
        name: 'Creamy Garlic Chicken Fettuccine Alfredo',
        slug: 'creamy-garlic-chicken-fettuccine-alfredo',
        description: 'Al dente fettuccine ribbons tossed in a velvety parmesan garlic cream sauce, topped with seasoned grilled chicken breast strips and chopped Italian parsley.',
        price: 12.99,
        discountPrice: 10.99,
        category: catMap['pasta'],
        image: 'https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Fettuccine', 'Grilled Chicken', 'Parmigiano-Reggiano', 'Heavy Cream', 'Garlic', 'Parsley'],
        isFeatured: false,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 89,
        preparationTime: '15-18 mins',
        calories: 840,
        spiceLevel: 'None',
        customizationOptions: {
          sizes: [
            { name: 'Regular Bowl', extraPrice: 0 },
            { name: 'Family Sharing Bowl', extraPrice: 5.0 }
          ],
          addOns: [
            { name: 'Garlic Bread Slice (2 Pcs)', price: 1.99 },
            { name: 'Extra Grilled Chicken', price: 2.5 }
          ],
          removableIngredients: ['No Parsley']
        }
      },

      // 8. BBQ
      {
        name: 'Smoked Honey Glazed BBQ Ribs',
        slug: 'smoked-honey-glazed-bbq-ribs',
        description: 'Fall-off-the-bone tender smoked beef ribs basted in sticky honey chipotle barbecue sauce. Served with buttered corn on the cob.',
        price: 18.99,
        discountPrice: 16.49,
        category: catMap['bbq'],
        image: 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Beef Short Ribs', 'Honey Chipotle BBQ Glaze', 'Corn on the Cob'],
        isFeatured: true,
        isBestSeller: false,
        rating: 4.9,
        numReviews: 64,
        preparationTime: '20-25 mins',
        calories: 1050,
        spiceLevel: 'Mild',
        customizationOptions: {
          sizes: [
            { name: 'Half Rack', extraPrice: 0 },
            { name: 'Full Rack', extraPrice: 8.0 }
          ],
          addOns: [{ name: 'Extra BBQ Sauce', price: 0.99 }],
          removableIngredients: []
        }
      },

      // 9. RICE AND BIRYANI
      {
        name: 'Royal Hyderabadi Dum Chicken Biryani',
        slug: 'royal-hyderabadi-dum-chicken-biryani',
        description: 'Fragrant long-grain aged basmati rice cooked on slow dum with succulent saffron-infused chicken, whole aromatics, fried golden onions, and served with cool cucumber raita and spicy salan.',
        price: 11.99,
        discountPrice: 9.99,
        category: catMap['rice-and-biryani'],
        image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Aged Basmati Rice', 'Chicken', 'Saffron', 'Ghee', 'Cardamom', 'Mint', 'Raita'],
        isFeatured: true,
        isBestSeller: true,
        rating: 5.0,
        numReviews: 240,
        preparationTime: '15-18 mins',
        calories: 820,
        spiceLevel: 'Medium',
        customizationOptions: {
          sizes: [
            { name: 'Single Portion', extraPrice: 0 },
            { name: 'Double Feast Portion', extraPrice: 5.0 }
          ],
          addOns: [
            { name: 'Boiled Egg', price: 1.0 },
            { name: 'Extra Raita Dip', price: 0.75 }
          ],
          removableIngredients: []
        }
      },
      {
        name: 'Wok-Fired Chicken & Egg Fried Rice',
        slug: 'wok-fired-chicken-egg-fried-rice',
        description: 'High flame wok-tossed jasmine rice with tender shredded chicken, scrambled eggs, spring onions, green peas and dark toasted sesame soy.',
        price: 9.49,
        discountPrice: 0,
        category: catMap['rice-and-biryani'],
        image: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Jasmine Rice', 'Chicken', 'Egg', 'Spring Onion', 'Soy Sauce', 'Sesame Oil'],
        isFeatured: false,
        isBestSeller: false,
        rating: 4.7,
        numReviews: 53,
        preparationTime: '10-12 mins',
        calories: 610,
        spiceLevel: 'Mild',
        customizationOptions: {
          sizes: [
            { name: 'Regular', extraPrice: 0 },
            { name: 'Large', extraPrice: 2.5 }
          ],
          addOns: [{ name: 'Extra Fried Egg on Top', price: 1.25 }],
          removableIngredients: ['No Onions', 'No Peas']
        }
      },

      // 10. FAST FOOD COMBOS
      {
        name: 'Asia Cafe Mega Feast Combo Box',
        slug: 'asia-cafe-mega-feast-combo-box',
        description: 'The ultimate hunger buster! 1 Asia Royal Grand Burger + 2 Pcs Crunchy Fried Chicken + Regular French Fries + Cold Drink + Warm Fudge Brownie.',
        price: 18.99,
        discountPrice: 15.99,
        category: catMap['fast-food-combos'],
        image: 'https://images.unsplash.com/photo-1610440042657-612c34d95e9f?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Royal Grand Burger', '2 Pcs Fried Chicken', 'Fries', 'Can Soda', 'Fudge Brownie'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 198,
        preparationTime: '15-18 mins',
        calories: 1450,
        spiceLevel: 'Medium',
        customizationOptions: {
          sizes: [{ name: 'Standard Combo', extraPrice: 0 }],
          addOns: [
            { name: 'Upgrade to Cheesy Bacon Fries', price: 1.99 },
            { name: 'Add Extra Zinger Burger', price: 5.99 }
          ],
          removableIngredients: []
        }
      },

      // 11. SNACKS
      {
        name: 'Golden Mozzarella Cheese Sticks (6 Pcs)',
        slug: 'golden-mozzarella-cheese-sticks-6pcs',
        description: 'Herbed Italian breadcrumb coating with stretchy melted mozzarella cheese inside. Served with warm marinara dipping sauce.',
        price: 6.49,
        discountPrice: 4.99,
        category: catMap['snacks'],
        image: 'https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Mozzarella', 'Italian Herbs', 'Panko Crumbs', 'Marinara Sauce'],
        isFeatured: false,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 92,
        preparationTime: '8-10 mins',
        calories: 460,
        spiceLevel: 'None',
        customizationOptions: {
          sizes: [
            { name: '6 Pieces', extraPrice: 0 },
            { name: '10 Pieces', extraPrice: 3.0 }
          ],
          addOns: [{ name: 'Extra Marinara Dip', price: 0.75 }],
          removableIngredients: []
        }
      },

      // 12. DESSERTS
      {
        name: 'Molten Belgian Chocolate Lava Cake',
        slug: 'molten-belgian-chocolate-lava-cake',
        description: 'Rich dark Belgian chocolate cake with a warm flowing liquid fudge core. Dusted with powdered icing sugar.',
        price: 5.99,
        discountPrice: 4.99,
        category: catMap['desserts'],
        image: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Belgian Dark Chocolate', 'Cocoa', 'Butter', 'Vanilla Essence', 'Powdered Sugar'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 142,
        preparationTime: '8-10 mins',
        calories: 520,
        spiceLevel: 'None',
        customizationOptions: {
          sizes: [{ name: 'Single Cake', extraPrice: 0 }],
          addOns: [
            { name: 'Add Vanilla Ice Cream Scoop', price: 1.5 },
            { name: 'Drizzle Warm Salted Caramel', price: 0.75 }
          ],
          removableIngredients: []
        }
      },

      // 13. ICE CREAM
      {
        name: 'Double Belgium Fudge Brownie Sundae',
        slug: 'double-belgium-fudge-brownie-sundae',
        description: 'Two scoops of creamy vanilla bean gelato layered with chewy chocolate brownie chunks, hot chocolate fudge, whipped cream, and a maraschino cherry.',
        price: 6.49,
        discountPrice: 0,
        category: catMap['ice-cream'],
        image: 'https://images.unsplash.com/photo-1501443762994-82bd5dace89a?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Vanilla Bean Gelato', 'Brownie Pieces', 'Hot Chocolate Fudge', 'Whipped Cream', 'Cherry'],
        isFeatured: false,
        isBestSeller: true,
        rating: 4.8,
        numReviews: 68,
        preparationTime: '5-7 mins',
        calories: 590,
        spiceLevel: 'None',
        customizationOptions: {
          sizes: [
            { name: 'Standard Sundae', extraPrice: 0 },
            { name: 'Monster Waffle Bowl', extraPrice: 2.0 }
          ],
          addOns: [
            { name: 'Roasted Almond Sprinkles', price: 0.75 },
            { name: 'Crushed Oreo Crumbles', price: 0.75 }
          ],
          removableIngredients: ['No Cherry', 'No Whipped Cream']
        }
      },

      // 14. COLD DRINKS
      {
        name: 'Sparkling Blue Ocean Mocktail',
        slug: 'sparkling-blue-ocean-mocktail',
        description: 'Chilled sparkling blue curacao cooler infused with fresh squeezed lime juice, mint leaves, and effervescent soda.',
        price: 4.99,
        discountPrice: 3.99,
        category: catMap['cold-drinks'],
        image: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Blue Curacao Syrup', 'Fresh Lime', 'Mint Sprigs', 'Sparkling Club Soda', 'Ice'],
        isFeatured: true,
        isBestSeller: false,
        rating: 4.7,
        numReviews: 54,
        preparationTime: '5 mins',
        calories: 140,
        spiceLevel: 'None',
        customizationOptions: drinkCustomizations
      },
      {
        name: 'Chilled Classic Coca-Cola Can (330ml)',
        slug: 'chilled-classic-coca-cola-can-330ml',
        description: 'Ice-cold refreshing Coca-Cola can served with chilled cup and lemon wedge.',
        price: 2.25,
        discountPrice: 0,
        category: catMap['cold-drinks'],
        image: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Carbonated Water', 'Sugar', 'Caramel Color', 'Caffeine'],
        isFeatured: false,
        isBestSeller: false,
        rating: 4.9,
        numReviews: 88,
        preparationTime: '2 mins',
        calories: 140,
        spiceLevel: 'None',
        customizationOptions: drinkCustomizations
      },

      // 15. FRESH JUICES
      {
        name: 'Pure Cold-Pressed Mango Passion Delight',
        slug: 'pure-cold-pressed-mango-passion-delight',
        description: 'Freshly extracted sweet Alphonsa mango pulp blended with tropical passionfruit and crushed ice. 100% natural with no artificial preservatives.',
        price: 5.49,
        discountPrice: 4.49,
        category: catMap['fresh-juices'],
        image: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Fresh Alphonso Mango', 'Passionfruit Juice', 'Crushed Ice'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 110,
        preparationTime: '5-7 mins',
        calories: 190,
        spiceLevel: 'None',
        customizationOptions: drinkCustomizations
      },

      // 16. COFFEE AND TEA
      {
        name: 'Caramel Hazelnut Iced Macchiato',
        slug: 'caramel-hazelnut-iced-macchiato',
        description: 'Freshly pulled double shot of dark espresso poured over chilled whole milk, hazelnut syrup, ice, and finished with buttery caramel drizzle.',
        price: 5.49,
        discountPrice: 4.49,
        category: catMap['coffee-and-tea'],
        image: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Espresso', 'Whole Milk', 'Hazelnut Syrup', 'Caramel Sauce', 'Ice'],
        isFeatured: true,
        isBestSeller: true,
        rating: 4.9,
        numReviews: 125,
        preparationTime: '5 mins',
        calories: 260,
        spiceLevel: 'None',
        customizationOptions: {
          sizes: [
            { name: 'Regular 12oz', extraPrice: 0 },
            { name: 'Large 16oz', extraPrice: 1.0 }
          ],
          addOns: [
            { name: 'Extra Espresso Shot', price: 1.0 },
            { name: 'Oat Milk Substitute', price: 0.75 }
          ],
          removableIngredients: ['Less Sweet', 'No Caramel Drizzle']
        }
      },
      {
        name: 'Royal Spiced Karak Chai Tea',
        slug: 'royal-spiced-karak-chai-tea',
        description: 'Traditional slow-brewed black tea leaves simmered with condensed milk, crushed green cardamom pods, and a touch of saffron.',
        price: 3.49,
        discountPrice: 0,
        category: catMap['coffee-and-tea'],
        image: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=700&auto=format&fit=crop&q=80',
        ingredients: ['Assam Black Tea', 'Evaporated Milk', 'Cardamom', 'Saffron'],
        isFeatured: false,
        isBestSeller: false,
        rating: 4.8,
        numReviews: 81,
        preparationTime: '5 mins',
        calories: 150,
        spiceLevel: 'None',
        customizationOptions: {
          sizes: [
            { name: 'Cup 8oz', extraPrice: 0 },
            { name: 'Flask 16oz', extraPrice: 2.0 }
          ],
          addOns: [{ name: 'Extra Cardamom Aroma', price: 0.5 }],
          removableIngredients: ['Less Sweet']
        }
      }
    ];

    const rawAllProducts = [
      ...products,
      ...getExtraProducts(catMap, {
        burgerCustomizations,
        pizzaCustomizations,
        drinkCustomizations
      })
    ];

    // Build lookup from category ObjectId -> slug
    const idToSlug = Object.fromEntries(categoryDocs.map((c) => [c._id.toString(), c.slug]));
    const catCounters = {};

    const vegCategorySlugs = new Set([
      'french-fries',
      'desserts',
      'ice-cream',
      'cold-drinks',
      'fresh-juices',
      'coffee-and-tea'
    ]);

    const meatRegex =
      /\b(chicken|beef|zinger|mutton|pepperoni|meat|fish|tikka|seekh|malai|shawarma|lamb|bacon|turkey|salami|angus|wagyu|shrimp|prawn|kebab|kabab|steak|rib|wings|tenders|nuggets)\b/i;
    const explicitVegRegex = /\b(veggie|vegetarian|falafel|paneer|margherita|plant|garden|halloumi)\b/i;

    const comboDrinkChoices = [
      { name: 'Pepsi 345ml (Chilled)', extraPrice: 0 },
      { name: '7Up 345ml', extraPrice: 0 },
      { name: 'Mirinda Orange 345ml', extraPrice: 0 },
      { name: 'Mineral Water 500ml', extraPrice: 0 },
      { name: 'Fresh Mint Margarita', extraPrice: 150 }
    ];

    const categoryRecipeMap = {
      burgers: [
        { inventoryItem: invMap['INV-BUN-01'], quantityRequired: 1 },
        { inventoryItem: invMap['INV-CHZ-02'], quantityRequired: 1 }
      ],
      pizza: [
        { inventoryItem: invMap['INV-DGH-01'], quantityRequired: 1 },
        { inventoryItem: invMap['INV-CHZ-01'], quantityRequired: 1 }
      ],
      'fried-chicken': [{ inventoryItem: invMap['INV-CHK-01'], quantityRequired: 2 }],
      sandwiches: [{ inventoryItem: invMap['INV-CHK-01'], quantityRequired: 1 }],
      shawarma: [
        { inventoryItem: invMap['INV-WRP-01'], quantityRequired: 1 },
        { inventoryItem: invMap['INV-SAU-01'], quantityRequired: 0.1 }
      ],
      'french-fries': [{ inventoryItem: invMap['INV-FRY-01'], quantityRequired: 1 }],
      bbq: [{ inventoryItem: invMap['INV-SAU-01'], quantityRequired: 0.15 }],
      'rice-and-biryani': [{ inventoryItem: invMap['INV-RIC-01'], quantityRequired: 0.35 }],
      'fast-food-combos': [
        { inventoryItem: invMap['INV-BUN-01'], quantityRequired: 1 },
        { inventoryItem: invMap['INV-FRY-01'], quantityRequired: 1 },
        { inventoryItem: invMap['INV-DRK-01'], quantityRequired: 1 }
      ],
      'cold-drinks': [{ inventoryItem: invMap['INV-DRK-01'], quantityRequired: 1 }],
      'coffee-and-tea': [{ inventoryItem: invMap['INV-COF-01'], quantityRequired: 0.03 }]
    };

  return rawAllProducts.map((item, idx) => {
    const catSlug = idToSlug[item.category?.toString()] || 'menu';
    catCounters[catSlug] = (catCounters[catSlug] || 0) + 1;
    const prefix = catSlug.replace(/[^a-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X');
    const sku = `AC-${String(idx + 1).padStart(3, '0')}-${prefix}`;

    const pricePKR = toPKR(item.price);
    const discountPKR = item.discountPrice > 0 ? Math.min(pricePKR - 50, toPKR(item.discountPrice)) : 0;

    const cust = item.customizationOptions || {};
    const sizes = (cust.sizes || []).map((s) => ({
      name: s.name,
      extraPrice: s.extraPrice > 0 ? toPKR(s.extraPrice) : 0
    }));
    const addOns = (cust.addOns || []).map((a) => ({
      name: a.name,
      price: toPKR(a.price)
    }));

    const needsDrinkOption = [
      'fast-food-combos',
      'burgers',
      'pizza',
      'fried-chicken',
      'sandwiches',
      'shawarma',
      'bbq',
      'rice-and-biryani'
    ].includes(catSlug);

    const textToInspect = `${item.name} ${item.description} ${(item.ingredients || []).join(' ')}`;
    const isVeg =
      vegCategorySlugs.has(catSlug) ||
      (explicitVegRegex.test(textToInspect) && !/\b(chicken|beef|meat|fish|bacon)\b/i.test(item.name)) ||
      !meatRegex.test(textToInspect);

    const cal = item.calories || 420;
    const nutrition = {
      calories: cal,
      protein: isVeg ? `${Math.max(4, Math.round(cal * 0.03))}g` : `${Math.max(18, Math.round(cal * 0.06))}g`,
      carbs: `${Math.max(15, Math.round(cal * 0.1))}g`,
      fat: `${Math.max(4, Math.round(cal * 0.04))}g`
    };

    return {
      ...item,
      image: PRODUCT_IMAGE_MAP[item.slug] || item.image,
      sku,
      price: pricePKR,
      discountPrice: discountPKR > 0 ? discountPKR : 0,
      stockQuantity: 45 + ((idx * 17) % 110),
      isVeg,
      isNewArrival: catCounters[catSlug] >= 8 || idx % 9 === 0,
      nutrition,
      customizationOptions: {
        sizes: sizes.length > 0 ? sizes : [{ name: 'Regular', extraPrice: 0 }],
        addOns,
        drinkOptions: cust.drinkOptions?.length ? cust.drinkOptions : needsDrinkOption ? comboDrinkChoices : [],
        removableIngredients: cust.removableIngredients || []
      },
      inventoryRecipe: (categoryRecipeMap[catSlug] || []).filter((r) => Boolean(r.inventoryItem))
    };
  });
};

const ensureCatalogSeeded = async () => {
  await connectDB();

  const [catCount, prodCount] = await Promise.all([
    Category.countDocuments({ isActive: true }),
    Product.countDocuments()
  ]);

  if (catCount >= 16 && prodCount >= 160) {
    return { seeded: false, categoriesCount: catCount, productsCount: prodCount };
  }

  const existingSetting = await Setting.findOne({ tenantId: null });
  if (!existingSetting) {
    await Setting.create(DEFAULT_SETTING);
  }

  const invMap = {};
  for (const invItem of BASE_INVENTORIES) {
    const doc = await Inventory.findOneAndUpdate(
      { sku: invItem.sku },
      { $setOnInsert: invItem },
      { upsert: true, new: true }
    );
    invMap[doc.sku] = doc._id;
  }

  const categoryDocs = [];
  for (const rawCat of RAW_CATEGORIES) {
    const doc = await Category.findOneAndUpdate(
      { slug: rawCat.slug },
      {
        $setOnInsert: {
          ...rawCat,
          image: CATEGORY_IMAGE_MAP[rawCat.slug] || rawCat.image,
          isActive: true
        }
      },
      { upsert: true, new: true }
    );
    categoryDocs.push(doc);
  }
  const catMap = Object.fromEntries(categoryDocs.map((c) => [c.slug, c._id]));

  const allSeedProducts = buildCatalogProducts(catMap, categoryDocs, invMap);
  const existingProducts = await Product.find({}, 'slug sku').lean();
  const existingSlugs = new Set(existingProducts.map((p) => p.slug));
  const existingSkus = new Set(existingProducts.map((p) => p.sku));
  const missingProducts = allSeedProducts.filter(
    (p) => !existingSlugs.has(p.slug) && !existingSkus.has(p.sku)
  );
  if (missingProducts.length > 0) {
    await Product.insertMany(missingProducts, { ordered: false });
  }

  const defaultCoupons = [
    {
      code: 'WELCOME50',
      discountType: 'percentage',
      discountAmount: 50,
      minOrderAmount: 1000,
      maxDiscountAmount: 1000,
      description: '50% OFF (up to Rs. 1,000) on your first online order!',
      isActive: true,
      usageLimit: 500,
      expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
    },
    {
      code: 'BURGERLOVE',
      discountType: 'percentage',
      discountAmount: 20,
      minOrderAmount: 1500,
      maxDiscountAmount: 1200,
      description: '20% OFF on gourmet burgers and fast food combos!',
      isActive: true,
      usageLimit: 300,
      expiryDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
    },
    {
      code: 'ASIAFOOD',
      discountType: 'fixed',
      discountAmount: 400,
      minOrderAmount: 2000,
      maxDiscountAmount: 400,
      description: 'Flat Rs. 400 OFF on orders of Rs. 2,000 or more.',
      isActive: true,
      usageLimit: 400,
      expiryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000)
    },
    {
      code: 'FREEDELIVERY',
      discountType: 'free_delivery',
      discountAmount: 150,
      minOrderAmount: 1200,
      maxDiscountAmount: 300,
      description: 'Free delivery across Lahore zones on orders above Rs. 1,200.',
      isActive: true,
      usageLimit: 600,
      expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  ];
  for (const cp of defaultCoupons) {
    await Coupon.findOneAndUpdate({ code: cp.code }, { $setOnInsert: cp }, { upsert: true });
  }

  return {
    seeded: true,
    categoriesCount: await Category.countDocuments({ isActive: true }),
    productsCount: await Product.countDocuments()
  };
};

const seedData = async () => {
  try {
    await connectDB();

    console.log('Clearing existing database collections...');
    await Promise.all([
      User.deleteMany(),
      Category.deleteMany(),
      Product.deleteMany(),
      Order.deleteMany(),
      Review.deleteMany(),
      Coupon.deleteMany(),
      Setting.deleteMany(),
      Inventory.deleteMany(),
      Staff.deleteMany(),
      Delivery.deleteMany(),
      Reservation.deleteMany(),
      Notification.deleteMany(),
      LoyaltyTransaction.deleteMany(),
      Payment.deleteMany(),
      ContactMessage.deleteMany(),
      Subscriber.deleteMany()
    ]);

    console.log('Seeding Enterprise Restaurant Settings (PKR)...');
    await Setting.create(DEFAULT_SETTING);

    console.log('Seeding Users & Staff Profiles...');
    const adminUser = await User.create({
      name: 'Bilal Ahmed (GM)',
      email: 'admin@asiacafe.com',
      password: 'Admin@123',
      role: 'super_admin',
      phone: '+92 300 0001122',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
      addresses: [
        {
          label: 'HQ Flagship Branch',
          address: '124 MM Alam Road, Gulberg III',
          city: 'Lahore',
          area: 'Gulberg & Liberty',
          postalCode: '54660',
          phone: '+92 300 0001122',
          isDefault: true
        }
      ]
    });

    const kitchenUser = await User.create({
      name: 'Chef Tariq Mehmood',
      email: 'kitchen@asiacafe.com',
      password: 'Kitchen@123',
      role: 'kitchen_staff',
      phone: '+92 301 2223344'
    });

    const riderUser = await User.create({
      name: 'Usman Ali (Rider)',
      email: 'rider@asiacafe.com',
      password: 'Rider@123',
      role: 'delivery_staff',
      phone: '+92 321 4445566'
    });

    const customerUser = await User.create({
      name: 'Zainab Khan',
      email: 'customer@asiacafe.com',
      password: 'Customer@123',
      role: 'customer',
      phone: '+92 333 9876543',
      loyaltyPoints: 450,
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
      addresses: [
        {
          label: 'Home',
          address: 'House 48-B, Block K, Gulberg II',
          city: 'Lahore',
          area: 'Gulberg & Liberty',
          postalCode: '54660',
          phone: '+92 333 9876543',
          isDefault: true
        },
        {
          label: 'Office',
          address: 'Suite 902, Arfa Software Technology Park',
          city: 'Lahore',
          area: 'Model Town & Garden Town',
          postalCode: '54700',
          phone: '+92 333 9876543',
          isDefault: false
        }
      ]
    });

    const [, , riderStaff] = await Staff.create([
      {
        user: adminUser._id,
        employeeCode: 'STF-1001',
        role: 'super_admin',
        department: 'Management',
        phone: adminUser.phone,
        shift: 'Full Day',
        status: 'active',
        isAvailable: true
      },
      {
        user: kitchenUser._id,
        employeeCode: 'STF-2001',
        role: 'kitchen_staff',
        department: 'Kitchen',
        phone: kitchenUser.phone,
        shift: 'Morning',
        status: 'active',
        isAvailable: true
      },
      {
        user: riderUser._id,
        employeeCode: 'STF-3001',
        role: 'delivery_staff',
        department: 'Delivery',
        phone: riderUser.phone,
        vehicleType: 'Honda CG 125',
        vehicleNumber: 'LEC-9042',
        shift: 'Evening',
        status: 'active',
        isAvailable: true
      }
    ]);

    console.log('Seeding Restaurant Inventory Ingredients...');
    const inventoryDocs = await Inventory.insertMany(BASE_INVENTORIES);
    const invMap = Object.fromEntries(inventoryDocs.map((i) => [i.sku, i._id]));

    console.log('Seeding Categories...');
    const categoryDocs = await Category.insertMany(
      RAW_CATEGORIES.map((c) => ({
        ...c,
        image: CATEGORY_IMAGE_MAP[c.slug] || c.image
      }))
    );
    const catMap = Object.fromEntries(categoryDocs.map((cat) => [cat.slug, cat._id]));

    console.log('Seeding Products...');
    const allSeedProducts = buildCatalogProducts(catMap, categoryDocs, invMap);

    const productDocs = await Product.insertMany(allSeedProducts);
    console.log(`Seeded ${productDocs.length} PKR Products!`);

    console.log('Seeding PKR Promotional Coupons...');
    await Coupon.create([
      {
        code: 'WELCOME50',
        discountType: 'percentage',
        discountAmount: 50,
        minOrderAmount: 1000,
        maxDiscountAmount: 1000,
        description: '50% OFF (up to Rs. 1,000) on your first online order!',
        isActive: true,
        usageLimit: 500,
        expiryDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000)
      },
      {
        code: 'BURGERLOVE',
        discountType: 'percentage',
        discountAmount: 20,
        minOrderAmount: 1500,
        maxDiscountAmount: 1200,
        description: '20% OFF on gourmet burgers and fast food combos!',
        isActive: true,
        usageLimit: 300,
        expiryDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000)
      },
      {
        code: 'ASIAFOOD',
        discountType: 'fixed',
        discountAmount: 400,
        minOrderAmount: 2000,
        maxDiscountAmount: 400,
        description: 'Flat Rs. 400 OFF on orders of Rs. 2,000 or more.',
        isActive: true,
        usageLimit: 400,
        expiryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000)
      },
      {
        code: 'FREEDELIVERY',
        discountType: 'free_delivery',
        discountAmount: 150,
        minOrderAmount: 1200,
        maxDiscountAmount: 300,
        description: 'Free delivery across Lahore zones on orders above Rs. 1,200.',
        isActive: true,
        usageLimit: 600,
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      }
    ]);

    console.log('Seeding Enterprise PKR Orders, Deliveries, Reservations & Loyalty...');
    const royalBurger = productDocs.find((p) => p.slug === 'the-asia-royal-grand-burger') || productDocs[0];
    const chickenBiryani = productDocs.find((p) => p.slug === 'royal-hyderabadi-dum-chicken-biryani') || productDocs[1];
    const feastCombo = productDocs.find((p) => p.slug === 'asia-cafe-mega-feast-combo-box') || productDocs[2];

    const royalUnit = royalBurger.discountPrice > 0 ? royalBurger.discountPrice : royalBurger.price;
    const biryaniUnit = chickenBiryani.discountPrice > 0 ? chickenBiryani.discountPrice : chickenBiryani.price;
    const comboUnit = feastCombo.discountPrice > 0 ? feastCombo.discountPrice : feastCombo.price;

    const order1ItemsPrice = royalUnit * 2 + comboUnit;
    const order1Tax = Math.round(order1ItemsPrice * 0.15);
    const order1Total = order1ItemsPrice + order1Tax - 400;

    const order2ItemsPrice = biryaniUnit * 2;
    const order2Tax = Math.round(order2ItemsPrice * 0.15);
    const order2Total = order2ItemsPrice + order2Tax + 120;

    const order3ItemsPrice = comboUnit + royalUnit;
    const order3Tax = Math.round(order3ItemsPrice * 0.15);
    const order3Total = order3ItemsPrice + order3Tax + 150;

    const createdOrders = await Order.create([
      {
        user: customerUser._id,
        orderNumber: 'AC-10294',
        orderType: 'delivery',
        deliveryZone: 'Gulberg & Liberty',
        orderItems: [
          {
            product: royalBurger._id,
            name: royalBurger.name,
            image: royalBurger.image,
            price: royalUnit,
            quantity: 2,
            size: royalBurger.customizationOptions?.sizes?.[0]?.name || 'Regular',
            addOns: [],
            removedIngredients: ['No Pickles'],
            specialInstructions: 'Please make extra crispy',
            itemTotal: royalUnit * 2
          },
          {
            product: feastCombo._id,
            name: feastCombo.name,
            image: feastCombo.image,
            price: comboUnit,
            quantity: 1,
            size: feastCombo.customizationOptions?.sizes?.[0]?.name || 'Standard Combo',
            drinkChoice: 'Pepsi 345ml (Chilled)',
            addOns: [],
            removedIngredients: [],
            specialInstructions: '',
            itemTotal: comboUnit
          }
        ],
        customerInfo: {
          name: customerUser.name,
          email: customerUser.email,
          phone: customerUser.phone
        },
        shippingAddress: {
          address: 'House 48-B, Block K, Gulberg II',
          city: 'Lahore',
          area: 'Gulberg & Liberty',
          postalCode: '54660',
          deliveryInstructions: 'Ring bell at main gate.'
        },
        paymentMethod: 'Cash on Delivery',
        itemsPrice: order1ItemsPrice,
        taxPrice: order1Tax,
        shippingPrice: 0,
        discountPrice: 400,
        couponCode: 'ASIAFOOD',
        totalPrice: order1Total,
        minorUnitSnapshot: {
          itemsPaisa: order1ItemsPrice * 100,
          taxPaisa: order1Tax * 100,
          shippingPaisa: 0,
          discountPaisa: 40000,
          totalPaisa: order1Total * 100
        },
        loyaltyPointsEarned: Math.floor(order1Total / 100),
        orderStatus: 'Delivered',
        assignedRider: riderStaff._id,
        inventoryDeducted: true,
        statusTimeline: [
          { status: 'Order Placed', timestamp: new Date(Date.now() - 3600000 * 4), note: 'Order placed by customer' },
          { status: 'Order Confirmed', timestamp: new Date(Date.now() - 3600000 * 3.8), note: 'Verified by branch manager' },
          { status: 'Preparing', timestamp: new Date(Date.now() - 3600000 * 3.5), note: 'Chef preparing fresh order' },
          { status: 'Out for Delivery', timestamp: new Date(Date.now() - 3600000 * 3.1), note: 'Rider Usman Ali dispatched' },
          { status: 'Delivered', timestamp: new Date(Date.now() - 3600000 * 2.5), note: 'Delivered hot & fresh' }
        ],
        isPaid: true,
        paidAt: new Date(Date.now() - 3600000 * 2.5),
        isDelivered: true,
        deliveredAt: new Date(Date.now() - 3600000 * 2.5)
      },
      {
        user: customerUser._id,
        orderNumber: 'AC-39182',
        orderType: 'delivery',
        deliveryZone: 'Gulberg & Liberty',
        orderItems: [
          {
            product: chickenBiryani._id,
            name: chickenBiryani.name,
            image: chickenBiryani.image,
            price: biryaniUnit,
            quantity: 2,
            size: chickenBiryani.customizationOptions?.sizes?.[0]?.name || 'Regular',
            spiceChoice: 'Hot',
            addOns: [],
            removedIngredients: [],
            specialInstructions: 'Extra spicy dum masala',
            itemTotal: biryaniUnit * 2
          }
        ],
        customerInfo: {
          name: customerUser.name,
          email: customerUser.email,
          phone: customerUser.phone
        },
        shippingAddress: {
          address: 'Suite 902, Arfa Software Technology Park',
          city: 'Lahore',
          area: 'Model Town & Garden Town',
          postalCode: '54700',
          deliveryInstructions: 'Call upon arrival at reception'
        },
        paymentMethod: 'Cash on Delivery',
        itemsPrice: order2ItemsPrice,
        taxPrice: order2Tax,
        shippingPrice: 120,
        discountPrice: 0,
        totalPrice: order2Total,
        minorUnitSnapshot: {
          itemsPaisa: order2ItemsPrice * 100,
          taxPaisa: order2Tax * 100,
          shippingPaisa: 12000,
          discountPaisa: 0,
          totalPaisa: order2Total * 100
        },
        loyaltyPointsEarned: Math.floor(order2Total / 100),
        orderStatus: 'Preparing',
        inventoryDeducted: true,
        statusTimeline: [
          { status: 'Order Placed', timestamp: new Date(Date.now() - 1200000), note: 'Order received online' },
          { status: 'Order Confirmed', timestamp: new Date(Date.now() - 900000), note: 'Accepted by kitchen' },
          { status: 'Preparing', timestamp: new Date(Date.now() - 400000), note: 'Dum biryani on flame' }
        ],
        isPaid: false,
        isDelivered: false
      },
      {
        user: customerUser._id,
        orderNumber: 'AC-55410',
        orderType: 'delivery',
        deliveryZone: 'Model Town & Garden Town',
        orderItems: [
          {
            product: feastCombo._id,
            name: feastCombo.name,
            image: feastCombo.image,
            price: comboUnit,
            quantity: 1,
            size: 'Standard Combo',
            drinkChoice: 'Pepsi 345ml (Chilled)',
            itemTotal: comboUnit
          },
          {
            product: royalBurger._id,
            name: royalBurger.name,
            image: royalBurger.image,
            price: royalUnit,
            quantity: 1,
            size: 'Regular',
            itemTotal: royalUnit
          }
        ],
        customerInfo: {
          name: 'Hamza Tariq',
          email: 'hamza@example.com',
          phone: '+92 322 8899001'
        },
        shippingAddress: {
          address: 'Plot 19, Block H, Model Town',
          city: 'Lahore',
          area: 'Model Town & Garden Town',
          postalCode: '54700'
        },
        paymentMethod: 'Cash on Delivery',
        itemsPrice: order3ItemsPrice,
        taxPrice: order3Tax,
        shippingPrice: 150,
        discountPrice: 0,
        totalPrice: order3Total,
        orderStatus: 'Out for Delivery',
        assignedRider: riderStaff._id,
        inventoryDeducted: true,
        statusTimeline: [
          { status: 'Order Placed', timestamp: new Date(Date.now() - 2400000), note: 'Order placed online' },
          { status: 'Order Confirmed', timestamp: new Date(Date.now() - 2000000), note: 'Confirmed by branch' },
          { status: 'Preparing', timestamp: new Date(Date.now() - 1600000), note: 'Cooking finished' },
          { status: 'Out for Delivery', timestamp: new Date(Date.now() - 600000), note: 'Rider dispatched' }
        ]
      }
    ]);

    await Delivery.create([
      {
        order: createdOrders[0]._id,
        rider: riderStaff._id,
        status: 'Delivered',
        assignedAt: new Date(Date.now() - 3600000 * 3.2),
        pickedUpAt: new Date(Date.now() - 3600000 * 3.1),
        deliveredAt: new Date(Date.now() - 3600000 * 2.5),
        proofNote: 'Collected COD & handed to customer'
      },
      {
        order: createdOrders[2]._id,
        rider: riderStaff._id,
        status: 'In Transit',
        assignedAt: new Date(Date.now() - 800000),
        pickedUpAt: new Date(Date.now() - 600000),
        deliveryNotes: 'Call before ringing bell'
      }
    ]);

    await Reservation.create([
      {
        user: customerUser._id,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
        time: '08:00 PM',
        guests: 4,
        tableArea: 'Family Hall',
        specialRequests: 'Corner family booth near window please',
        status: 'Confirmed'
      }
    ]);

    await LoyaltyTransaction.create([
      {
        user: customerUser._id,
        order: createdOrders[0]._id,
        type: 'earn',
        points: Math.floor(order1Total / 100),
        balanceAfter: 450,
        description: `Earned points from Order #${createdOrders[0].orderNumber}`
      }
    ]);

    await Notification.create([
      {
        user: customerUser._id,
        roleTarget: 'customer',
        type: 'order',
        title: `Order ${createdOrders[1].orderNumber} is Preparing`,
        message: 'Chef Tariq is firing up your Royal Hyderabadi Dum Chicken Biryani!',
        link: `/track-order/${createdOrders[1].orderNumber}`
      },
      {
        roleTarget: 'admin',
        type: 'system',
        title: 'ASIA CAFE Ecosystem Ready',
        message: '16 categories, 160 PKR dishes, Kitchen KDS & Delivery Zones are live.',
        link: '/admin'
      }
    ]);

    console.log('Seeding Verified Reviews...');
    await Review.create([
      {
        product: royalBurger._id,
        user: customerUser._id,
        userName: customerUser.name,
        rating: 5,
        title: 'Best burger in Lahore hands down!',
        comment:
          'The beef patty is so juicy and flavourful! The smoked secret sauce and caramelized onions take it to an international level. Delivery arrived piping hot in 25 minutes!',
        isVerifiedPurchase: true,
        status: 'approved'
      },
      {
        product: chickenBiryani._id,
        user: customerUser._id,
        userName: customerUser.name,
        rating: 5,
        title: 'Authentic dum biryani aroma!',
        comment:
          'Incredible spices, long grain basmati rice and perfectly tender chicken. My whole family enjoyed it.',
        isVerifiedPurchase: true,
        status: 'approved'
      }
    ]);

    console.log('-------------------------------------------');
    console.log('✅ ASIA CAFE ENTERPRISE PKR DATABASE SEEDING COMPLETED!');
    console.log('-------------------------------------------');
    console.log('Super Admin: admin@asiacafe.com / Admin@123');
    console.log('Kitchen Chef: kitchen@asiacafe.com / Kitchen@123');
    console.log('Delivery Rider: rider@asiacafe.com / Rider@123');
    console.log('Customer: customer@asiacafe.com / Customer@123');
    console.log('Categories Count:', categoryDocs.length);
    console.log('Products Count:', productDocs.length);
    console.log('-------------------------------------------');

    if (require.main === module) {
      process.exit(0);
    }
    return { categoriesCount: categoryDocs.length, productsCount: productDocs.length };
  } catch (error) {
    console.error('Error during seeding:', error);
    if (require.main === module) {
      process.exit(1);
    }
    throw error;
  }
};

if (require.main === module) {
  seedData();
}

module.exports = {
  seedData,
  ensureCatalogSeeded,
  RAW_CATEGORIES,
  BASE_INVENTORIES,
  DEFAULT_SETTING
};

