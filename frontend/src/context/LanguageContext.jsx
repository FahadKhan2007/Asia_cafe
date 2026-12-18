import React, { createContext, useContext, useState, useEffect } from 'react';

const TRANSLATIONS = {
  en: {
    brand: 'ASIA CAFE',
    tagline: 'Delicious Food, Delivered Fresh!',
    home: 'Home',
    menu: 'Menu',
    categories: 'Categories',
    deals: 'Deals',
    mealBuilder: 'Meal Builder',
    reservations: 'Reserve Table',
    trackOrder: 'Track Order',
    about: 'About Us',
    contact: 'Contact',
    shopNow: 'Shop Now',
    exploreMenu: 'Explore Menu',
    addToCart: 'Add to Cart',
    added: 'Added',
    checkout: 'Proceed to Checkout',
    cartEmpty: 'Your Cart is Empty',
    halal: '100% Halal Certified',
    categoriesHeading: 'Popular Food Categories',
    bestSellersHeading: 'Best-Selling Products',
    featuredHeading: 'Featured Signature Dishes',
    newArrivalsHeading: 'New Arrivals',
    combosHeading: 'Fast Food Combo Offers',
    whyChooseUs: 'Why Choose Us',
    recommendedForYou: 'Recommended For You'
  },
  ur: {
    brand: 'ایشیا کیفے',
    tagline: 'لذیذ کھانا، تازہ ڈیلیوری!',
    home: 'ہوم',
    menu: 'مینو',
    categories: 'کیٹیگریز',
    deals: 'ڈیلز',
    mealBuilder: 'میل بلڈر',
    reservations: 'ٹیبل بکنگ',
    trackOrder: 'آرڈر ٹریک',
    about: 'ہمارے بارے میں',
    contact: 'رابطہ',
    shopNow: 'ابھی آرڈر کریں',
    exploreMenu: 'مکمل مینو دیکھیں',
    addToCart: 'کارٹ میں شامل کریں',
    added: 'شامل ہو گیا',
    checkout: 'چیک آؤٹ کریں',
    cartEmpty: 'آپ کا کارٹ خالی ہے',
    halal: '100% حلال تصدیق شدہ',
    categoriesHeading: 'مقبول فوڈ کیٹیگریز',
    bestSellersHeading: 'سب سے زیادہ فروخت ہونے والے کھانے',
    featuredHeading: 'خاص ڈشز',
    newArrivalsHeading: 'نئے آنے والے کھانے',
    combosHeading: 'فاسٹ فوڈ کومبو آفرز',
    whyChooseUs: 'ہمیں کیوں منتخب کریں',
    recommendedForYou: 'آپ کے لیے خاص تجاویز'
  }
};

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem('asia_cafe_lang');
      return saved === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('asia_cafe_lang', lang);
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const toggleLanguage = () => setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, isUrdu: lang === 'ur', setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      isUrdu: false,
      setLang: () => {},
      toggleLanguage: () => {},
      t: (key) => TRANSLATIONS.en[key] || key
    };
  }
  return ctx;
};
