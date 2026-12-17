import React from 'react';

const TermsAndConditions = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 py-12 sm:py-16 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-white dark:bg-[#1E293B] p-8 sm:p-12 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-lg space-y-8">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-700 pb-6">
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B]">
              Legal Agreement
            </span>
            <h1 className="text-3xl sm:text-4xl font-black font-heading text-[#0F172A] dark:text-white">
              Terms & Conditions
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Effective Date: 2026</p>
          </div>

          <div className="text-sm text-slate-600 dark:text-slate-300 space-y-6 leading-relaxed">
            <p className="text-base text-slate-700 dark:text-slate-200">
              Welcome to the <strong className="text-[#0F172A] dark:text-white">ASIA CAFE</strong> restaurant ordering platform. By placing an order, scanning a table QR code, or creating an account, you agree to the following terms.
            </p>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">1. Order Placement & Acceptance</h3>
              <p>
                All food orders submitted through ASIA CAFE (Website, Touch Kiosk, QR Table Menu, or POS) are subject to ingredient stock availability and kitchen acceptance, generating a unique reference number (e.g. AC-XXXXX).
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">2. Pricing, Taxes & PKR Payment</h3>
              <p>
                All prices displayed are in Pakistani Rupees (PKR / Rs.). Taxes, discounts, and zone delivery charges are calculated and verified on the server prior to confirmation. Cash on Delivery orders are payable upon arrival.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">3. Customizations & Dietary Disclaimer</h3>
              <p>
                While ASIA CAFE fulfills ingredient removals and dietary requests to the best of our ability, our kitchens handle dairy, gluten, nuts, poultry, and beef. Please contact support before ordering if you have severe food allergies.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">4. Promotional Coupons & Gift Cards</h3>
              <p>
                Promo coupons and digital gift cards are subject to minimum order thresholds, per-customer usage limits, and expiration dates verified on our backend.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TermsAndConditions;
