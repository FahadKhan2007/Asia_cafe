import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Sparkles } from 'lucide-react';

const FAQ = () => {
  const [openIndex, setOpenIndex] = useState('0-0');

  const faqs = [
    {
      category: 'Ordering & Tracking',
      questions: [
        {
          q: 'How do I place an online order with ASIA CAFE?',
          a: 'Browse our 16 categories, select your favorite burgers, pizzas, or combos, customize your preferred sizes, sauces, or spice level, and add them to your cart. Proceed to checkout, enter your delivery address or pick self-pickup, choose Cash on Delivery or configured online payment, and submit.'
        },
        {
          q: 'How can I track my food order in real-time?',
          a: 'Once your order is confirmed, you receive a unique order number (e.g. AC-39182). Visit our Track Order page at any time to monitor the live 7-step preparation and rider delivery timeline via Socket.IO.'
        },
        {
          q: 'Can I customize ingredients or request allergen exclusions?',
          a: 'Yes! On every product card, Food Details page, Kiosk, and QR Table Menu, you can choose sizes, add extra toppings, remove specific ingredients, and add cooking instructions.'
        }
      ]
    },
    {
      category: 'Delivery & Timing',
      questions: [
        {
          q: 'How fast is ASIA CAFE food delivery?',
          a: 'Our average delivery time is 25 to 35 minutes depending on your Lahore delivery zone and peak hours. All food is sealed in insulated thermal bags to arrive hot.'
        },
        {
          q: 'How much is the delivery charge, and is there free delivery?',
          a: 'Standard delivery starts at Rs. 150 depending on your zone. Orders exceeding Rs. 2,500 automatically qualify for 100% FREE express delivery, or choose Self-Pickup with zero delivery fees.'
        },
        {
          q: 'Do you offer contactless and OTP-verified delivery?',
          a: 'Yes! Each delivery order generates a secure 4-digit customer Delivery OTP shown on your Track Order screen so the right package is handed directly to you.'
        }
      ]
    },
    {
      category: 'Halal & Food Quality',
      questions: [
        {
          q: 'Is all meat at ASIA CAFE 100% Halal certified?',
          a: 'Absolutely. 100% of our beef, chicken, and ingredients are sourced from strictly certified Halal suppliers with regular kitchen hygiene audits.'
        },
        {
          q: 'Are your burger patties fresh or frozen?',
          a: 'Our patties are prepared from fresh Angus beef and marinated chicken cuts cooked to order when your ticket hits our Kitchen Display System.'
        }
      ]
    },
    {
      category: 'Payments & Promo Coupons',
      questions: [
        {
          q: 'What payment methods are accepted?',
          a: 'We accept Cash on Delivery (COD), Cash at Counter (for Kiosk/POS), and configured online gateways (Safepay, PayFast, JazzCash, Easypaisa) when merchant credentials are active.'
        },
        {
          q: 'How do I apply a discount coupon or loyalty points?',
          a: 'Visit the Deals page or Cart page, apply your active coupon code, or redeem your earned Loyalty Points directly at Checkout in PKR.'
        }
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-white py-12 sm:py-16 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#DC2626] dark:text-[#F59E0B] bg-red-50 dark:bg-[#DC2626]/15 border border-red-200 dark:border-[#DC2626]/30 px-3.5 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Help & Answers</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black font-heading tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            Everything you need to know about ordering, delivery speeds, PKR pricing, payment methods, and gourmet ingredients.
          </p>
        </div>

        <div className="space-y-8">
          {faqs.map((cat, catIdx) => (
            <div key={cat.category} className="space-y-4">
              <h2 className="text-xl font-bold font-heading border-b border-slate-200 dark:border-slate-800 pb-3">
                {cat.category}
              </h2>

              <div className="space-y-3">
                {cat.questions.map((faq, qIdx) => {
                  const uniqueKey = `${catIdx}-${qIdx}`;
                  const isOpen = openIndex === uniqueKey;

                  return (
                    <div
                      key={qIdx}
                      className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden transition-all shadow-sm hover:border-[#DC2626] dark:hover:border-[#F59E0B]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenIndex(isOpen ? null : uniqueKey)}
                        className="w-full p-5 text-left font-bold text-sm sm:text-base text-[#0F172A] dark:text-white flex items-center justify-between gap-4 hover:text-[#DC2626] dark:hover:text-[#F59E0B] transition-colors"
                      >
                        <span className="font-heading">{faq.q}</span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 text-slate-400 ${
                            isOpen ? 'rotate-180 text-[#DC2626] dark:text-[#F59E0B]' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-5 pb-5 pt-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-700">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 text-center space-y-3">
          <p className="font-bold text-sm">Still have questions?</p>
          <Link to="/contact" className="inline-block bg-[#DC2626] text-white px-6 py-2.5 rounded-xl font-bold text-xs">
            Contact Support Team
          </Link>
        </div>
      </div>
    </div>
  );
};

export default FAQ;
