import React from 'react';
import { Truck, ShieldCheck, Clock, CheckCircle } from 'lucide-react';

const DeliveryPolicy = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 py-12 sm:py-16 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-white dark:bg-[#1E293B] p-8 sm:p-12 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-lg space-y-8">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-700 pb-6">
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B]">
              Logistics & Care
            </span>
            <h1 className="text-3xl sm:text-4xl font-black font-heading text-[#0F172A] dark:text-white">
              Delivery Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Effective Date: 2026</p>
          </div>

          <div className="text-sm text-slate-600 dark:text-slate-300 space-y-6 leading-relaxed">
            <p className="text-base text-slate-700 dark:text-slate-200">
              <strong className="text-[#0F172A] dark:text-white">ASIA CAFE</strong> operates a dedicated express delivery fleet ensuring that your flame-grilled burgers, stone-baked pizzas, crispy chicken, and beverages arrive hot and fresh.
            </p>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#DC2626] dark:text-[#F59E0B]" />
                <span>1. Delivery Zones & Radius</span>
              </h3>
              <p>
                We deliver across configured Lahore zones (Gulberg, DHA, Model Town, Johar Town, and surrounding areas) with zone-specific minimum order requirements and delivery charges displayed transparently at Checkout.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#DC2626] dark:text-[#F59E0B]" />
                <span>2. Delivery Fees & Free Delivery</span>
              </h3>
              <p>
                Standard zone delivery fees start at <strong>Rs. 150</strong>. Orders exceeding <strong className="text-[#DC2626] dark:text-[#F59E0B]">Rs. 2,500</strong> automatically qualify for <strong className="text-[#DC2626] dark:text-[#F59E0B]">100% FREE express delivery</strong>.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#DC2626] dark:text-[#F59E0B]" />
                <span>3. Estimated Delivery Times</span>
              </h3>
              <p>
                Standard delivery times range from <strong>25 to 35 minutes</strong>. You can monitor your kitchen status and live rider GPS coordinates on our real-time Order Tracking page.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-[#DC2626] dark:text-[#F59E0B]" />
                <span>4. Packaging & OTP Delivery Verification</span>
              </h3>
              <p>
                All meals are sealed with tamper-evident stickers inside insulated thermal bags. Riders verify a 4-digit Delivery OTP with the recipient upon handover.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeliveryPolicy;
