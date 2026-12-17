import React from 'react';

const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 py-12 sm:py-16 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-white dark:bg-[#1E293B] p-8 sm:p-12 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-lg space-y-8">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-700 pb-6">
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B]">
              Customer Data Protection
            </span>
            <h1 className="text-3xl sm:text-4xl font-black font-heading text-[#0F172A] dark:text-white">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Last updated: 2026</p>
          </div>

          <div className="text-sm text-slate-600 dark:text-slate-300 space-y-6 leading-relaxed">
            <p className="text-base text-slate-700 dark:text-slate-200">
              At <strong className="text-[#0F172A] dark:text-white">ASIA CAFE</strong>, your privacy and data security are paramount. This Privacy Policy outlines how we collect, handle, protect, and utilize your personal information when placing orders or reserving tables.
            </p>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">1. Information We Collect</h3>
              <p>When you register an account, customize dishes, or place an order, we collect:</p>
              <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400">
                <li>Contact details including your full name, email address, and Pakistani phone number.</li>
                <li>Delivery address, zone, landmark, and delivery instructions.</li>
                <li>Order history, customized food preferences, and applied coupons.</li>
                <li>Payment method references (card/wallet credentials are handled only by configured gateways and never stored raw on our servers).</li>
              </ul>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">2. How We Use Your Information</h3>
              <p>Your information is used strictly to:</p>
              <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400">
                <li>Prepare, verify, package, and deliver your food orders accurately.</li>
                <li>Provide real-time Socket.IO order tracking updates and delivery OTPs.</li>
                <li>Send promotional deals only when explicitly enabled in your Communication Preferences.</li>
                <li>Maintain platform security, audit logs, and fraud prevention.</li>
              </ul>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">3. Information Protection</h3>
              <p>
                We enforce bcrypt password hashing, JWT HttpOnly cookie sessions, CSRF protection, role-based access control (RBAC), and optional TOTP two-factor authentication.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">4. Account & Privacy Requests</h3>
              <p>
                You can update your communication preferences or submit an account deletion request anytime in <strong className="text-[#DC2626] dark:text-[#F59E0B]">My Account</strong>, or contact us at <strong className="text-[#DC2626] dark:text-[#F59E0B]">contact@asiacafe.pk</strong>.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
