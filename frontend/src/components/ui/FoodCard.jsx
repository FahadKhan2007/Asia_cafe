import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Star, Plus, Check, SlidersHorizontal, Sparkles, Clock, Scale } from 'lucide-react';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatPKR } from '../../utils/currency';
import FoodCustomizerModal from './FoodCustomizerModal';

const FoodCard = ({ product }) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const { toggleFavorite, isFavorite } = useWishlist();
  const { addToCart, compareItems = [], toggleCompareItem } = useCart();
  const { toast } = useToast();
  const { t } = useLanguage();

  if (!product) return null;

  const hasDiscount = product.discountPrice && product.discountPrice > 0 && product.discountPrice < product.price;
  const currentPrice = hasDiscount ? product.discountPrice : product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;

  const favorite = isFavorite(product._id);
  const inCompare = compareItems.some((item) => item._id === product._id);
  const isAvailable = product.isAvailable !== false && (product.stockQuantity === undefined || product.stockQuantity > 0);

  const handleQuickAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAvailable) return;
    addToCart(product, 1, {
      size: product.customizationOptions?.sizes?.[0]?.name || 'Regular',
      sizeExtra: 0,
      addOns: [],
      removedIngredients: [],
      specialInstructions: ''
    });
    setJustAdded(true);
    toast.success(`${product.name} added to cart!`);
    setTimeout(() => setJustAdded(false), 1400);
  };

  const handleOpenCustomize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setModalOpen(true);
  };

  return (
    <>
      <div className="group bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-[#DC2626] dark:hover:border-[#F59E0B] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col overflow-hidden relative">
        {/* Top Left Badges */}
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 items-start">
          {hasDiscount && (
            <span className="bg-[#DC2626] text-white text-[11px] font-black px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {discountPercent}% OFF
            </span>
          )}
          {product.isBestSeller && (
            <span className="bg-[#F59E0B] text-[#0F172A] text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
              Best Seller
            </span>
          )}
          {!product.isBestSeller && product.isNewArrival && (
            <span className="bg-[#0F172A] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full shadow-sm">
              New
            </span>
          )}
        </div>

        {/* Wishlist button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleFavorite(product);
          }}
          aria-label="Toggle Wishlist"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/90 dark:bg-[#0F172A]/85 backdrop-blur-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[#DC2626] hover:scale-110 transition-all shadow-sm"
        >
          <Heart className={`w-4 h-4 ${favorite ? 'text-[#DC2626] fill-[#DC2626]' : ''}`} />
        </button>

        {/* Image */}
        <Link to={`/food/${product.slug}`} className="relative h-48 sm:h-52 overflow-hidden bg-slate-100 dark:bg-slate-900 block">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.onerror = null;
              e.currentTarget.src =
                'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700&auto=format&fit=crop&q=80';
            }}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ${
              !isAvailable ? 'grayscale opacity-60' : ''
            }`}
          />
          {!isAvailable && (
            <div className="absolute inset-0 bg-slate-950/60 flex items-center justify-center">
              <span className="bg-[#DC2626] text-white text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full">
                Currently Unavailable
              </span>
            </div>
          )}
        </Link>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5">
                <span
                  className={`w-3 h-3 rounded-sm border flex items-center justify-center ${
                    product.isVeg ? 'border-emerald-600' : 'border-[#DC2626]'
                  }`}
                  title={product.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${product.isVeg ? 'bg-emerald-600' : 'bg-[#DC2626]'}`} />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {product.category?.name || 'Special'}
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs font-bold text-[#0F172A] dark:text-white">
                <Star className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                <span>{Number(product.rating || 4.8).toFixed(1)}</span>
                <span className="text-slate-400 font-normal">({product.numReviews || 0})</span>
              </div>
            </div>

            <Link to={`/food/${product.slug}`} className="block group-hover:text-[#DC2626] dark:group-hover:text-[#F59E0B] transition-colors">
              <h3 className="font-heading font-bold text-base sm:text-lg text-[#0F172A] dark:text-white line-clamp-1">
                {product.name}
              </h3>
            </Link>

            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
              {product.description}
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-700/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-black text-[#DC2626] dark:text-[#F59E0B]">
                  {formatPKR(currentPrice)}
                </span>
                {hasDiscount && (
                  <span className="text-xs text-slate-400 line-through">{formatPKR(product.price)}</span>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Clock className="w-3 h-3" />
                {product.preparationTime || '15 mins'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isAvailable}
                onClick={handleQuickAdd}
                className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                  !isAvailable
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : justAdded
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-sm'
                }`}
              >
                {justAdded ? (
                  <>
                    <Check className="w-4 h-4" /> {t('added')}
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" /> {t('addToCart')}
                  </>
                )}
              </button>

              {toggleCompareItem && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleCompareItem(product);
                  }}
                  aria-label="Compare dish"
                  title="Compare up to 3 dishes"
                  className={`p-2.5 rounded-xl border transition-colors ${
                    inCompare
                      ? 'bg-[#0F172A] text-[#F59E0B] border-[#0F172A]'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Scale className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                disabled={!isAvailable}
                onClick={handleOpenCustomize}
                aria-label="Customize item"
                title="Customize Size, Add-ons & Spice Level"
                className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#F59E0B] hover:text-[#0F172A] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors disabled:opacity-40"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <FoodCustomizerModal product={product} isOpen={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  );
};

export default FoodCard;
