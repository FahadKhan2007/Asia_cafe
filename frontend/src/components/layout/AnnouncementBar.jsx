import React from 'react';
import { Phone, Clock, Award, Sparkles } from 'lucide-react';
import { useCart } from '../../context/CartContext';

const AnnouncementBar = () => {
  const { settings } = useCart();

  return (
    <div className="bg-[#0F172A] dark:bg-[#090F1D] text-slate-200 text-xs py-2 px-4 border-b border-slate-800 relative z-50 no-print">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-4 text-center sm:text-left">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 bg-[#DC2626] text-white text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full">
            <Sparkles className="w-3 h-3" />
            ASIA CAFE
          </span>
          <span className="font-medium text-slate-100 line-clamp-1">
            {settings?.announcement ||
              'Delicious Food, Delivered Fresh! Free delivery on orders above Rs. 2,500.'}
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-4 text-xs text-slate-300 shrink-0">
          <div className="flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span className="font-semibold text-white">100% Halal Certified</span>
          </div>
          <span className="text-slate-700">|</span>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>{settings?.openingTime || '11:00 AM'} – {settings?.closingTime || '12:00 AM'}</span>
          </div>
          <span className="text-slate-700">|</span>
          <a
            href={`tel:${settings?.phone || '+923005551234'}`}
            className="flex items-center gap-1.5 hover:text-[#F59E0B] transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-[#F59E0B]" />
            <span>
              Order Line: <strong className="text-white">{settings?.phone || '+92 300 5551234'}</strong>
            </span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default AnnouncementBar;
