import React, { useState } from 'react';
import { X, Scale, Star, Clock, Flame, Leaf } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { formatPKR } from '../../utils/currency';

const FoodComparisonModal = () => {
  const { compareItems, toggleCompareItem, clearCompare, addToCart } = useCart();
  const [open, setOpen] = useState(false);

  if (!compareItems || compareItems.length === 0) return null;

  return (
    <>
      {/* Floating Comparison Bar */}
      <div className="fixed bottom-5 left-5 z-40 no-print">
        <div className="bg-[#0F172A] text-white border border-slate-700 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3">
          <Scale className="w-4 h-4 text-[#F59E0B]" />
          <span className="text-xs font-bold">{compareItems.length} / 3 Selected to Compare</span>
          <button
            onClick={() => setOpen(true)}
            className="bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-black px-3 py-1.5 rounded-lg"
          >
            Compare Now
          </button>
          <button onClick={clearCompare} aria-label="Clear compare" className="text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl max-w-4xl w-full p-6 space-y-5 my-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-3">
              <h2 className="font-heading font-black text-xl flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#DC2626]" /> Dish Comparison ({compareItems.length})
              </h2>
              <button onClick={() => setOpen(false)} aria-label="Close comparison">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="p-3 text-slate-500 uppercase">Attribute</th>
                    {compareItems.map((p) => (
                      <th key={p._id} className="p-3 min-w-[180px]">
                        <div className="relative">
                          <img src={p.image} alt={p.name} className="w-full h-28 object-cover rounded-xl mb-2" />
                          <button
                            onClick={() => toggleCompareItem(p)}
                            className="absolute top-1.5 right-1.5 bg-black/70 text-white rounded-full p-1"
                            aria-label="Remove from comparison"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="font-black text-sm">{p.name}</p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Price</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3 font-black text-[#DC2626] dark:text-[#F59E0B]">
                        {formatPKR(p.discountPrice > 0 ? p.discountPrice : p.price)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Rating</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3 font-bold">
                        <Star className="w-3.5 h-3.5 inline text-[#F59E0B] fill-[#F59E0B]" /> {Number(p.rating || 4.8).toFixed(1)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Prep Time</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3">
                        <Clock className="w-3.5 h-3.5 inline mr-1" /> {p.preparationTime || '15 mins'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Calories / Macros</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3">
                        {p.nutrition?.calories || p.calories || 420} kcal • P: {p.nutrition?.protein || '24g'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Spice & Diet</td>
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3">
                        <Flame className="w-3.5 h-3.5 inline text-[#DC2626] mr-1" /> {p.spiceLevel || 'Mild'} •{' '}
                        {p.isVeg ? <Leaf className="w-3.5 h-3.5 inline text-emerald-600" /> : 'Non-Veg'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3" />
                    {compareItems.map((p) => (
                      <td key={p._id} className="p-3">
                        <button
                          onClick={() => addToCart(p, 1, {})}
                          className="w-full bg-[#DC2626] text-white py-2 rounded-xl font-bold text-xs"
                        >
                          Add to Cart
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default FoodComparisonModal;
