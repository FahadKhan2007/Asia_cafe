const KITCHEN_STATIONS = [
  'Burger Station',
  'Pizza Station',
  'Fried Chicken Station',
  'BBQ Station',
  'Drinks Station',
  'Desserts Station',
  'General Preparation Station'
];

const CATEGORY_TO_STATION = {
  burgers: 'Burger Station',
  pizza: 'Pizza Station',
  'fried-chicken': 'Fried Chicken Station',
  bbq: 'BBQ Station',
  'cold-drinks': 'Drinks Station',
  'fresh-juices': 'Drinks Station',
  'coffee-and-tea': 'Drinks Station',
  desserts: 'Desserts Station',
  'ice-cream': 'Desserts Station',
  sandwiches: 'General Preparation Station',
  shawarma: 'General Preparation Station',
  'french-fries': 'General Preparation Station',
  pasta: 'General Preparation Station',
  'rice-and-biryani': 'General Preparation Station',
  'fast-food-combos': 'General Preparation Station',
  snacks: 'General Preparation Station'
};

const STATION_NAME_KEYWORDS = [
  { station: 'Pizza Station', keys: ['pizza', 'margherita', 'pepperoni', 'quattro formaggi'] },
  { station: 'Burger Station', keys: ['burger', 'zinger', 'smash', 'brioche', 'angus'] },
  { station: 'Fried Chicken Station', keys: ['fried chicken', 'tenders', 'wings', 'drumsticks', 'popcorn chicken', 'nuggets'] },
  { station: 'BBQ Station', keys: ['bbq', 'tikka', 'kabab', 'seekh', 'brisket', 'sirloin', 'steak', 'lamb chops', 'shish tawook', 'grill'] },
  { station: 'Drinks Station', keys: ['cola', 'sprite', 'mojito', 'lemonade', 'iced tea', 'mocktail', 'juice', 'smoothie', 'coffee', 'espresso', 'cappuccino', 'chai', 'latte', 'mocha', 'shake', 'water'] },
  { station: 'Desserts Station', keys: ['cake', 'brownie', 'cheesecake', 'churros', 'donut', 'tiramisu', 'tart', 'gelato', 'sundae', 'sorbet', 'waffle cone'] }
];

const resolveKitchenStation = (itemName = '', categorySlug = '') => {
  const slug = String(categorySlug || '').trim().toLowerCase();
  if (slug && CATEGORY_TO_STATION[slug]) {
    return CATEGORY_TO_STATION[slug];
  }
  const lower = String(itemName || '').toLowerCase();
  for (const rule of STATION_NAME_KEYWORDS) {
    if (rule.keys.some((k) => lower.includes(k))) {
      return rule.station;
    }
  }
  return 'General Preparation Station';
};

const summarizeOrderStations = (order) => {
  const items = order?.orderItems || [];
  const totalItems = items.length;
  const readyItems = items.filter((i) => i.prepStatus === 'Ready').length;
  const preparingItems = items.filter((i) => i.prepStatus === 'Preparing').length;
  const stations = Array.from(
    new Set(items.map((i) => i.kitchenStation || resolveKitchenStation(i.name)))
  );
  const allReady = totalItems > 0 && readyItems === totalItems;
  return {
    totalItems,
    readyItems,
    preparingItems,
    pendingItems: Math.max(0, totalItems - readyItems - preparingItems),
    stations,
    allReady
  };
};

module.exports = {
  KITCHEN_STATIONS,
  CATEGORY_TO_STATION,
  resolveKitchenStation,
  summarizeOrderStations
};
