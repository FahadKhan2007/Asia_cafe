import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Flame,
  Star,
  Clock,
  ShieldCheck,
  Truck,
  Sparkles,
  Tag,
  Award,
  ChefHat,
  MapPin,
  Send,
  CheckCircle2,
  CalendarClock
} from 'lucide-react';
import API, { isProductionApiConfigured } from '../api/api';
import FoodCard from '../components/ui/FoodCard';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const Home = () => {
  const { settings } = useCart();
  const { toast } = useToast();
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [bestSellers, setBestSellers] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [combos, setCombos] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [recMode, setRecMode] = useState('smart_fallback');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSent, setNewsletterSent] = useState(false);

  const loadHomeData = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const results = await Promise.allSettled([
        API.get('/categories'),
        API.get('/products?isFeatured=true&limit=8'),
        API.get('/products?isBestSeller=true&limit=8'),
        API.get('/products?limit=60&sortBy=newest'),
        API.get('/coupons/public'),
        API.get('/recommendations?limit=4')
      ]);

      const [catRes, featRes, bestRes, allRes, coupRes, recRes] = results;
      const cats = catRes.status === 'fulfilled' ? catRes.value.data?.categories || [] : [];
      const feat = featRes.status === 'fulfilled' ? featRes.value.data?.products || [] : [];
      const best = bestRes.status === 'fulfilled' ? bestRes.value.data?.products || [] : [];
      const allProds = allRes.status === 'fulfilled' ? allRes.value.data?.products || [] : [];
      const coup = coupRes.status === 'fulfilled' ? coupRes.value.data?.coupons || [] : [];
      const recs = recRes.status === 'fulfilled' ? recRes.value.data?.recommendations || [] : [];
      const mode = recRes.status === 'fulfilled' ? recRes.value.data?.mode || 'smart_fallback' : 'smart_fallback';

      if (catRes.status === 'rejected' && featRes.status === 'rejected' && bestRes.status === 'rejected') {
        setLoadError(true);
      }

      setCategories(cats);
      setFeatured(feat);
      setBestSellers(best);
      setNewArrivals(allProds.filter((p) => p.isNewArrival).slice(0, 8));
      const comboCat = cats.find((c) => c.slug === 'fast-food-combos');
      setCombos(
        allProds
          .filter((p) => p.category?._id === comboCat?._id || p.category?.slug === 'fast-food-combos')
          .slice(0, 4)
      );
      setCoupons(coup);
      setRecommendations(recs);
      setRecMode(mode);
    } catch (err) {
      console.error('Error loading homepage data:', err.message);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomeData();
  }, []);

  const handleNewsletterSubmit = async (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    try {
      await API.post('/engagement/newsletter', { email: newsletterEmail.trim() });
      setNewsletterSent(true);
      setNewsletterEmail('');
      toast.success('Subscribed to ASIA CAFE VIP Deals!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Subscription failed.');
    }
  };

  const testimonials = [
    {
      name: 'Ayesha Siddiqui',
      city: 'Gulberg, Lahore',
      rating: 5,
      quote: 'The Asia Royal Grand Burger beats every international chain in town. Piping hot in 25 minutes!'
    },
    {
      name: 'Hassan Raza',
      city: 'DHA Phase 5',
      rating: 5,
      quote: 'Live order tracking kept us updated from grill to doorstep. Best dum biryani and loaded fries combo.'
    },
    {
      name: 'Fatima Noor',
      city: 'Model Town',
      rating: 5,
      quote: 'Booked a family table online for 8 guests — seamless service, zero wait time, incredible BBQ platter!'
    }
  ];

  return (
    <div className="bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-white transition-colors">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-br from-red-50 via-white to-amber-50 dark:from-[#0F172A] dark:via-[#1E293B] dark:to-[#0F172A] text-[#0F172A] dark:text-white border-b border-slate-200 dark:border-slate-800 transition-colors">
        <div className="absolute inset-0 hero-radial-glow pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 bg-[#DC2626]/10 dark:bg-[#DC2626]/20 border border-[#DC2626]/30 dark:border-[#DC2626]/50 px-4 py-1.5 rounded-full text-xs font-black tracking-wider uppercase text-[#DC2626] dark:text-[#F59E0B]">
                <Flame className="w-4 h-4 text-[#DC2626]" />
                <span>Delicious Food, Delivered Fresh!</span>
              </div>

              <h1 className="font-heading font-black text-4xl sm:text-5xl lg:text-6xl leading-[1.08] tracking-tight">
                Flame-Grilled Perfection.{' '}
                <span className="text-[#F59E0B]">Fast. Hot.</span>{' '}
                <span className="text-[#DC2626]">Unforgettable.</span>
              </h1>

              <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
                Explore 160+ handcrafted recipes across 16 signature categories — from double Angus burgers and stone-baked pizzas to crispy zinger buckets & Royal Hyderabadi Dum Biryani.
              </p>

              <div className="flex flex-wrap gap-3.5 pt-2">
                <Link
                  to="/menu"
                  className="bg-[#DC2626] hover:bg-[#B91C1C] text-white px-7 py-4 rounded-2xl font-black text-sm inline-flex items-center gap-2 shadow-xl shadow-[#DC2626]/30 transition-all hover:scale-[1.02] active:scale-95"
                >
                  Shop Now <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/menu?sort=popularity"
                  className="bg-[#F59E0B] hover:bg-[#D97706] text-[#0F172A] px-7 py-4 rounded-2xl font-black text-sm inline-flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-95"
                >
                  Explore Menu
                </Link>
                <Link
                  to="/reservations"
                  className="bg-white dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 text-[#0F172A] dark:text-white border border-slate-200 dark:border-slate-700 px-6 py-4 rounded-2xl font-bold text-sm inline-flex items-center gap-2 transition-all shadow-sm"
                >
                  <CalendarClock className="w-4 h-4 text-[#DC2626] dark:text-[#F59E0B]" /> Book Table
                </Link>
              </div>

              {/* Quick Trust Metrics */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 max-w-lg">
                <div>
                  <p className="text-2xl font-black text-[#DC2626] dark:text-[#F59E0B]">160+</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Fresh Menu Items</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-[#0F172A] dark:text-white">25 Min</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">Avg. Express Delivery</p>
                </div>
                <div>
                  <p className="text-2xl font-black text-[#DC2626]">4.9 ★</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">25k+ Happy Diners</p>
                </div>
              </div>
            </motion.div>

            {/* Hero Photography Showcase */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5 relative"
            >
              <div className="relative rounded-3xl overflow-hidden border-2 border-[#F59E0B]/40 shadow-2xl">
                <img
                  src="https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&auto=format&fit=crop&q=85"
                  alt="Asia Cafe Signature Royal Grand Burger"
                  className="w-full h-[360px] sm:h-[420px] object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-transparent to-transparent" />
                <div className="absolute bottom-5 left-5 right-5 bg-[#0F172A]/90 backdrop-blur-md border border-slate-700 rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#F59E0B]">
                      #1 Customer Favorite
                    </span>
                    <h3 className="font-bold text-white text-sm sm:text-base">The Asia Royal Grand Burger</h3>
                    <p className="text-xs text-slate-300">Double Angus Patty • Cheddar • Brioche</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-lg font-black text-[#F59E0B]">Rs. 1,000</span>
                    <Link to="/menu?category=burgers" className="block text-[11px] font-bold text-[#DC2626] hover:underline">
                      Order Now →
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {loadError && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm font-bold text-[#DC2626]">
              {!isProductionApiConfigured()
                ? 'Production API URL (VITE_API_URL) is not configured for this frontend deployment.'
                : import.meta.env.PROD
                ? 'Unable to reach the ASIA CAFE API server right now (it may be restarting or temporarily offline). Please try again shortly.'
                : 'Unable to reach the local ASIA CAFE API server. Start the Express backend in development mode and retry.'}
            </p>
            <button
              type="button"
              onClick={loadHomeData}
              className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-xs font-black"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* 2. TODAY'S SPECIAL OFFERS BANNER */}
      {coupons.length > 0 && (
        <section className="bg-slate-50 dark:bg-[#1E293B]/60 border-b border-slate-200 dark:border-slate-800 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-[#DC2626]" />
                <h2 className="font-heading font-black text-xl sm:text-2xl">Today&apos;s Special Offers</h2>
              </div>
              <Link to="/offers" className="text-xs font-bold text-[#DC2626] hover:underline flex items-center gap-1">
                View All Deals <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {coupons.slice(0, 4).map((c) => (
                <div
                  key={c._id}
                  className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-sm hover:border-[#F59E0B] transition-colors"
                >
                  <div>
                    <span className="inline-block bg-[#DC2626] text-white text-xs font-black px-2.5 py-1 rounded-lg tracking-wider">
                      {c.code}
                    </span>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-2">{c.description}</p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#F59E0B]">
                    <span>Min order: {formatPKR(c.minOrderAmount)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(c.code);
                        toast.success(`Copied coupon code ${c.code}`);
                      }}
                      className="text-[#DC2626] hover:underline"
                    >
                      Copy Code
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. POPULAR FOOD CATEGORIES (TOP 5 FEATURED) */}
      <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626]">
              Top 5 Popular Kitchens • 160 Dishes
            </span>
            <h2 className="font-heading font-black text-3xl sm:text-4xl mt-1">Popular Food Categories</h2>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to="/categories"
              className="text-sm font-bold text-[#0F172A] dark:text-white inline-flex items-center gap-1.5 hover:text-[#DC2626] dark:hover:text-[#F59E0B]"
            >
              View All {categories.length || 16} Categories <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/menu"
              className="text-sm font-bold text-[#DC2626] dark:text-[#F59E0B] inline-flex items-center gap-1.5 hover:underline"
            >
              Browse All 160 Dishes <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {categories.slice(0, 5).map((cat) => (
              <Link
                key={cat._id}
                to={`/menu?category=${cat.slug}`}
                className="group bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] dark:hover:border-[#F59E0B] rounded-2xl p-4 flex flex-col items-center text-center gap-2.5 transition-all hover:-translate-y-1 shadow-sm"
              >
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                    }}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white line-clamp-1">
                  {cat.name}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recommended For You (AI + Smart Picks) */}
      {recommendations.length > 0 && (
        <section className="py-12 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#F59E0B]">
                <Sparkles className="w-3.5 h-3.5" /> {recMode === 'ai' ? 'AI Personalized Picks' : 'Smart Taste Recommendations'}
              </span>
              <h2 className="font-heading font-black text-3xl mt-1">Recommended For You</h2>
            </div>
            <Link
              to="/meal-builder"
              className="bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] px-4 py-2 rounded-xl text-xs font-black hover:opacity-90"
            >
              Build Custom Meal Combo (Save 15%) →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recommendations.slice(0, 4).map((p) => (
              <FoodCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 4. BEST-SELLING PRODUCTS */}
      <section className="py-12 bg-slate-50 dark:bg-[#1E293B]/40 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-[#F59E0B]">Crowd Favorites</span>
              <h2 className="font-heading font-black text-3xl mt-1">Best-Selling Products</h2>
            </div>
            <Link to="/menu?bestSeller=true" className="text-xs font-bold text-[#DC2626] hover:underline">
              See All Best Sellers →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              ))
              : bestSellers.slice(0, 4).map((p) => <FoodCard key={p._id} product={p} />)}
          </div>
        </div>
      </section>

      {/* 5. FEATURED DISHES */}
      <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626]">Chef Curated</span>
            <h2 className="font-heading font-black text-3xl mt-1">Featured Signature Dishes</h2>
          </div>
          <Link to="/menu?featured=true" className="text-xs font-bold text-[#DC2626] hover:underline">
            Explore Featured →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featured.slice(0, 4).map((p) => (
            <FoodCard key={p._id} product={p} />
          ))}
        </div>
      </section>

      {/* 6. COMBO OFFERS */}
      {combos.length > 0 && (
        <section className="py-14 bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <span className="inline-flex items-center gap-1.5 bg-[#F59E0B] text-[#0F172A] text-xs font-black px-3 py-1 rounded-full uppercase">
                  <Sparkles className="w-3.5 h-3.5" /> Value Deals
                </span>
                <h2 className="font-heading font-black text-3xl sm:text-4xl mt-2">Fast Food Combo Offers</h2>
              </div>
              <Link
                to="/menu?category=fast-food-combos"
                className="bg-white text-[#DC2626] px-5 py-2.5 rounded-xl font-black text-xs hover:bg-[#F59E0B] hover:text-[#0F172A] transition-colors"
              >
                All 10 Combos →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {combos.map((p) => (
                <FoodCard key={p._id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. NEW ARRIVALS */}
      {newArrivals.length > 0 && (
        <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-8">
            <div>
              <span className="text-xs font-black uppercase tracking-widest text-[#F59E0B]">Fresh Off The Grill</span>
              <h2 className="font-heading font-black text-3xl mt-1">New Arrivals</h2>
            </div>
            <Link to="/menu?sort=newest" className="text-xs font-bold text-[#DC2626] hover:underline">
              View All New Dishes →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {newArrivals.slice(0, 4).map((p) => (
              <FoodCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 8. WHY CHOOSE US + RESTAURANT STATS */}
      <section className="py-14 bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-white border-y border-slate-200 dark:border-slate-800 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B]">The ASIA CAFE Promise</span>
            <h2 className="font-heading font-black text-3xl sm:text-4xl mt-2">Why Choose Us</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Award, title: '100% Halal & Fresh', desc: 'Daily hand-picked produce, farm-fresh poultry and aged prime beef.' },
              { icon: ChefHat, title: 'Live Kitchen KDS', desc: 'Orders go straight to chef screens the instant you tap Checkout.' },
              { icon: Truck, title: '25-35 Min Delivery', desc: 'Insulated thermal riders across Lahore with live Socket.IO tracking.' },
              { icon: ShieldCheck, title: 'Fair PKR Pricing', desc: 'Server-verified PKR billing, loyalty rewards & transparent delivery fees.' }
            ].map((item) => (
              <div key={item.title} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3 shadow-sm">
                <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-[#DC2626]/20 text-[#DC2626] dark:text-[#F59E0B] flex items-center justify-center">
                  <item.icon className="w-6 h-6" />
                </div>
                <h3 className="font-heading font-bold text-lg">{item.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. DELIVERY ZONES INFO & 10. CUSTOMER REVIEWS */}
      <section className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Delivery Zones */}
        <div className="lg:col-span-5 bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-black uppercase text-[#DC2626]">Delivery Coverage</span>
              <h3 className="font-heading font-black text-2xl mt-0.5">Zones & Pickup</h3>
            </div>
            <MapPin className="w-7 h-7 text-[#F59E0B]" />
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Free delivery on orders over <strong>{formatPKR(settings?.freeDeliveryThreshold || 2500)}</strong>, or pick up fresh at our Gulberg III counter with zero delivery charges!
          </p>
          <div className="space-y-2.5">
            {(settings?.deliveryZones || []).map((z) => (
              <div
                key={z.name}
                className="flex items-center justify-between bg-white dark:bg-[#0F172A] px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs"
              >
                <div>
                  <p className="font-bold text-[#0F172A] dark:text-white">{z.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {z.estimatedTime} • Min: {formatPKR(z.minOrder)}
                  </p>
                </div>
                <span className="font-black text-[#DC2626] dark:text-[#F59E0B]">
                  {z.fee === 0 ? 'FREE' : formatPKR(z.fee)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Customer Reviews */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <span className="text-xs font-black uppercase text-[#F59E0B]">Verified Diners</span>
            <h3 className="font-heading font-black text-2xl sm:text-3xl mt-0.5">Customer Reviews</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {testimonials.map((t) => (
              <div
                key={t.name}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex gap-0.5">
                    {Array.from({ length: t.rating }).map((_, idx) => (
                      <Star key={idx} className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
                    ))}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
                  <p className="font-bold text-xs text-[#0F172A] dark:text-white">{t.name}</p>
                  <p className="text-[11px] text-slate-500">{t.city}</p>
                </div>
              </div>
            ))}
          </div>

          {/* 11. NEWSLETTER SUBSCRIPTION */}
          <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white rounded-3xl p-6 sm:p-7 border border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-5">
            <div>
              <h4 className="font-heading font-black text-lg">Get Secret PKR Voucher Drops</h4>
              <p className="text-xs text-slate-300 mt-1">Join 15,000+ foodies for weekly flash combo deals.</p>
            </div>
            {newsletterSent ? (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Subscribed!
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="flex gap-2 w-full sm:w-auto">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-[#F59E0B] min-w-[200px]"
                />
                <button
                  type="submit"
                  className="bg-[#F59E0B] hover:bg-[#D97706] text-[#0F172A] px-4 py-2.5 rounded-xl font-black text-xs flex items-center gap-1.5"
                >
                  Join <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
