import React from 'react';
import { Link } from 'react-router-dom';
import {
  Utensils,
  ShieldCheck,
  Clock,
  Heart,
  Award,
  ArrowRight
} from 'lucide-react';

const AboutUs = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-white space-y-16 sm:space-y-20 pb-16 transition-colors">
      {/* Hero */}
      <section className="bg-white dark:bg-[#1E293B] py-16 sm:py-20 text-center border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 space-y-4">
          <div className="inline-flex items-center gap-2 bg-red-50 dark:bg-[#DC2626]/20 border border-red-200 dark:border-[#DC2626]/40 text-[#DC2626] dark:text-[#F59E0B] px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider">
            <Award className="w-4 h-4" />
            <span>Our Culinary Story & Craft</span>
          </div>
          <h1 className="text-4xl sm:text-6xl font-black font-heading tracking-tight">
            THE STORY BEHIND <span className="text-[#DC2626]">ASIA CAFE</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Redefining modern casual restaurant dining by blending time-honored artisanal recipes with the freshest 100% Halal ingredients and express home delivery.
          </p>
        </div>
      </section>

      {/* Brand Mission & Story */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B]">
              Our Vision
            </span>
            <h2 className="text-3xl sm:text-5xl font-black font-heading tracking-tight">
              Fast Food, Elevated to Chef-Crafted Quality
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              ASIA CAFE was founded with a singular commitment: eliminating the compromise between dining speed and gourmet flavor. Every burger patty is 100% pure prime beef or seasoned chicken, hand-pressed and flame-grilled to lock in natural juices.
            </p>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              Our fried chicken is steeped in spiced buttermilk and coated in our proprietary 12-spice rub. Our pizzas are fired on stone hearths, and our biryanis and BBQ skewers simmer in royal authentic tradition.
            </p>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div className="bg-white dark:bg-[#1E293B] p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <p className="text-3xl font-black text-[#DC2626] dark:text-[#F59E0B] font-heading">100%</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold mt-1">Strict Halal Certified</p>
              </div>
              <div className="bg-white dark:bg-[#1E293B] p-5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <p className="text-3xl font-black text-[#0F172A] dark:text-white font-heading">160+</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold mt-1">Signature Recipes</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
              <img
                src="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80"
                alt="ASIA CAFE Kitchen"
                className="w-full h-[380px] sm:h-[460px] object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Pillars of Excellence */}
      <section className="bg-white dark:bg-[#1E293B] py-16 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="text-xs font-black text-[#DC2626] dark:text-[#F59E0B] uppercase tracking-widest">
              Quality Above All
            </span>
            <h2 className="text-3xl sm:text-4xl font-black font-heading">
              The Four Pillars of ASIA CAFE
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 space-y-3 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-[#DC2626]/15 text-[#DC2626] dark:text-[#F59E0B] flex items-center justify-center border border-red-200 dark:border-[#DC2626]/30">
                <Utensils className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg font-heading">Premium Ingredients</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                We source fresh vegetables, hormone-free poultry, and grain-fed beef daily from certified local partners.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 space-y-3 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-[#F59E0B]/15 text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center border border-amber-200 dark:border-[#F59E0B]/30">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg font-heading">Cooked To Order</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Every order routes directly to our 7-station Kitchen Display System and is cooked fresh upon confirmation.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 space-y-3 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-500/30">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg font-heading">Hospital-Grade Hygiene</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Strict thermal temperature checks, tamper-evident food security seals, and OTP-verified contactless delivery.
              </p>
            </div>

            <div className="p-6 rounded-3xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 space-y-3 shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center border border-sky-200 dark:border-sky-500/30">
                <Heart className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg font-heading">Community Driven</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Serving Lahore families with transparent PKR pricing, loyalty rewards, and eco-conscious packaging.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-4xl mx-auto px-4 text-center space-y-6">
        <h2 className="text-3xl sm:text-5xl font-black font-heading tracking-tight">
          Ready for the ASIA CAFE Experience?
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
          Order online now and enjoy piping hot, freshly grilled fast food delivered right to your door!
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            to="/menu"
            className="inline-flex items-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white px-8 py-4 rounded-2xl font-black text-sm shadow-xl shadow-[#DC2626]/25 active:scale-95 transition-all"
          >
            <span>Explore Full Menu</span>
            <ArrowRight className="w-4 h-4 stroke-[3]" />
          </Link>
          <Link
            to="/categories"
            className="inline-flex items-center gap-2 bg-[#F59E0B] hover:bg-[#D97706] text-[#0F172A] px-8 py-4 rounded-2xl font-black text-sm active:scale-95 transition-all"
          >
            Browse 16 Categories
          </Link>
        </div>
      </section>
    </div>
  );
};

export default AboutUs;
