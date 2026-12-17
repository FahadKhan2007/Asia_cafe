import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Tag, Copy, Sparkles, RefreshCw, ArrowRight } from 'lucide-react';
import API from '../api/api';
import FoodCard from '../components/ui/FoodCard';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const Offers = () => {
  const [coupons, setCoupons] = useState([]);
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { toast } = useToast();

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [cRes, pRes] = await Promise.all([
        API.get('/coupons/public'),
        API.get('/products?limit=200')
      ]);
      setCoupons(cRes.data?.coupons || []);
      const all = pRes.data?.products || [];
      setDeals(all.filter((p) => p.discountPrice > 0 && p.discountPrice < p.price).slice(0, 12));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load current offers and vouchers right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="bg-gradient-to-r from-[#DC2626] to-[#B91C1C] text-white rounded-3xl p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-lg">
          <div>
            <span className="inline-flex items-center gap-1.5 bg-[#F59E0B] text-[#0F172A] text-xs font-black uppercase px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" /> Exclusive Vouchers
            </span>
            <h1 className="font-heading font-black text-3xl sm:text-4xl mt-3">
              Hot Deals & Promo Codes
            </h1>
            <p className="text-sm text-red-100 mt-1">Copy any promo code below and apply it in your Cart!</p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link to="/meal-builder" className="bg-[#F59E0B] text-[#0F172A] px-5 py-3 rounded-xl font-black text-xs hover:bg-amber-400 transition-colors">
              Build 15% Off Combo
            </Link>
            <Link to="/menu" className="bg-white text-[#DC2626] px-6 py-3 rounded-xl font-black text-xs hover:bg-red-50 transition-colors">
              Browse All 160 Dishes →
            </Link>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-3xl p-8 text-center space-y-3">
            <p className="font-bold text-[#DC2626]">{error}</p>
            <button
              type="button"
              onClick={loadOffers}
              className="inline-flex items-center gap-1.5 bg-[#DC2626] text-white px-5 py-2.5 rounded-xl font-bold text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
          </div>
        )}

        {/* Coupons */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-40 rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 animate-pulse" />
            ))}
          </div>
        ) : coupons.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center space-y-2">
            <p className="font-bold text-sm text-[#0F172A] dark:text-white">No active promo codes at the moment</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Create your own 15% savings bundle in the Custom Meal Builder!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {coupons.map((c) => (
              <div
                key={c._id}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 bg-[#DC2626] text-white text-xs font-black px-3 py-1 rounded-lg">
                      <Tag className="w-3.5 h-3.5" /> {c.code}
                    </span>
                    <span className="text-xs font-bold text-[#F59E0B]">
                      {c.discountType === 'percentage'
                        ? `${c.discountAmount}% OFF`
                        : c.discountType === 'free_delivery'
                        ? 'FREE DELIVERY'
                        : `${formatPKR(c.discountAmount)} OFF`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-3">{c.description}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">Min: {formatPKR(c.minOrderAmount)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(c.code);
                      toast.success(`Copied ${c.code}`);
                    }}
                    className="font-bold text-[#DC2626] dark:text-[#F59E0B] inline-flex items-center gap-1 hover:underline"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Discounted Products */}
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-heading font-black text-2xl text-[#0F172A] dark:text-white">
              Today&apos;s Discounted Menu Items
            </h2>
            <Link to="/menu?category=fast-food-combos" className="text-xs font-bold text-[#DC2626] dark:text-[#F59E0B] inline-flex items-center gap-1 hover:underline">
              Combo Deals <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
              ))}
            </div>
          ) : deals.length === 0 ? (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-10 text-center space-y-3">
              <p className="font-bold text-base text-[#0F172A] dark:text-white">Browse our Combo Value Menu</p>
              <Link to="/menu" className="inline-block bg-[#DC2626] text-white px-6 py-2.5 rounded-xl font-bold text-xs">
                Explore All Dishes
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {deals.map((p) => (
                <FoodCard key={p._id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Offers;
