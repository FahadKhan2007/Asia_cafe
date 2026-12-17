import React from 'react';

const RefundPolicy = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-200 py-12 sm:py-16 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="bg-white dark:bg-[#1E293B] p-8 sm:p-12 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-lg space-y-8">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-700 pb-6">
            <span className="text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B]">
              Satisfaction Guarantee
            </span>
            <h1 className="text-3xl sm:text-4xl font-black font-heading text-[#0F172A] dark:text-white">
              Refund & Cancellation Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Effective Date: 2026</p>
          </div>

          <div className="text-sm text-slate-600 dark:text-slate-300 space-y-6 leading-relaxed">
            <p className="text-base text-slate-700 dark:text-slate-200">
              At <strong className="text-[#0F172A] dark:text-white">ASIA CAFE</strong>, guest satisfaction comes first. If you experience an issue with your order, our refund and cancellation guidelines outline how we make it right.
            </p>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">1. Order Cancellations</h3>
              <p>
                Because our kitchen begins fresh preparation right after confirmation, customers can cancel orders directly from their Order Detail page while in <strong className="text-[#DC2626] dark:text-[#F59E0B]">&ldquo;Order Placed&rdquo;</strong> or <strong>&ldquo;Order Confirmed&rdquo;</strong> status.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">2. Missing or Incorrect Items</h3>
              <p>
                If an item is missing or incorrect, contact our support line within 2 hours of delivery with your order number. We will dispatch a replacement or record a refund for the affected item.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">3. Quality Guarantee</h3>
              <p>
                If food arrives unsealed or below our quality standard, share your order reference with our branch manager for prompt replacement or verified refund handling.
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <h3 className="text-lg font-bold text-[#0F172A] dark:text-white font-heading">4. Refund Processing</h3>
              <p>
                Approved online payment refunds are processed back through the configured payment provider according to gateway timelines (typically 3–5 business days).
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RefundPolicy;
