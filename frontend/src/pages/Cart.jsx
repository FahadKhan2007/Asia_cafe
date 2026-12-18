import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  Tag,
  X,
  ArrowRight,
  Truck,
  Store,
  SlidersHorizontal
} from 'lucide-react';
import API from '../api/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';
import FoodCustomizerModal from '../components/ui/FoodCustomizerModal';

const Cart = () => {
  const {
    cartItems,
    removeFromCart,
    updateQuantity,
    subtotal,
    discount,
    comboDiscount,
    deliveryFee,
    tax,
    total,
    coupon,
    applyCoupon,
    removeCoupon,
    settings,
    orderType,
    setOrderType,
    freeDeliveryRemaining,
    freeDeliveryProgress
  } = useCart();

  const { toast } = useToast();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [editingProduct, setEditingProduct] = useState(null);

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplyingCoupon(true);
    try {
      const applied = await applyCoupon(couponInput.trim());
      toast.success(`Coupon ${applied.code} applied!`);
      setCouponInput('');
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Invalid coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleEditCustomization = async (item) => {
    try {
      const { data } = await API.get(`/products/${item.slug || item.product}`);
      if (data.product) {
        setEditingProduct(data.product);
        setEditingItem(item);
      }
    } catch {
      toast.error('Could not load customization options for this item.');
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[70vh] bg-slate-50 dark:bg-[#0F172A] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-10 text-center space-y-5 shadow-md">
          <div className="w-20 h-20 rounded-full bg-red-50 dark:bg-red-950/40 text-[#DC2626] flex items-center justify-center mx-auto">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h1 className="font-heading font-black text-2xl text-[#0F172A] dark:text-white">Your Cart is Empty</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Craving flame-grilled burgers, crispy zinger, or stone-baked pizza? Explore 160 fresh dishes!
          </p>
          <Link
            to="/menu"
            className="inline-flex items-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white px-7 py-3.5 rounded-xl font-black text-sm"
          >
            Browse Menu <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h1 className="font-heading font-black text-3xl text-[#0F172A] dark:text-white">Shopping Cart</h1>

          {/* Delivery vs Pickup Selector */}
          <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setOrderType('delivery')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                orderType === 'delivery' ? 'bg-[#DC2626] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Truck className="w-4 h-4" /> Delivery
            </button>
            <button
              type="button"
              onClick={() => setOrderType('pickup')}
              className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                orderType === 'pickup' ? 'bg-[#DC2626] text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Store className="w-4 h-4" /> Self Pickup (Free)
            </button>
          </div>
        </div>

        {/* Free Delivery Progress Bar */}
        {orderType === 'delivery' && (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs font-bold mb-2">
              <span className="text-[#0F172A] dark:text-white">
                {freeDeliveryRemaining === 0
                  ? '🎉 You unlocked FREE Delivery!'
                  : `Add ${formatPKR(freeDeliveryRemaining)} more for FREE delivery (Threshold: ${formatPKR(settings?.freeDeliveryThreshold || 2500)})`}
              </span>
              <span className="text-[#DC2626] dark:text-[#F59E0B]">{freeDeliveryProgress}%</span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#DC2626] to-[#F59E0B] transition-all duration-500"
                style={{ width: `${freeDeliveryProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Cart Items */}
          <div className="lg:col-span-8 space-y-4">
            {cartItems.map((item) => (
              <div
                key={item.cartKey}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
              >
                <div className="flex gap-4 items-start flex-1">
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                    }}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-900"
                  />
                  <div className="space-y-1">
                      <Link
                        to={`/food/${item.slug || ''}`}
                        className="font-heading font-bold text-base text-[#0F172A] dark:text-white hover:text-[#DC2626]"
                      >
                        {item.name}
                      </Link>
                      {item.comboGroupId && (
                        <span className="inline-block ml-2 px-2 py-0.5 rounded-full text-[10px] font-black bg-[#F59E0B]/20 text-[#D97706] dark:text-[#F59E0B]">
                          {item.comboLabel || 'Meal Combo'}
                        </span>
                      )}
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Size: <strong>{item.size}</strong>
                        {item.spiceChoice ? ` • Spice: ${item.spiceChoice}` : ''}
                        {item.drinkChoice ? ` • Drink: ${item.drinkChoice}` : ''}
                      </p>
                      {item.addOns?.length > 0 && (
                        <p className="text-[11px] text-[#DC2626] dark:text-[#F59E0B] font-semibold">
                          + {item.addOns.map((a) => a.name).join(', ')}
                        </p>
                      )}
                      {item.removedIngredients?.length > 0 && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Removed: {item.removedIngredients.join(', ')}
                        </p>
                      )}
                      {item.specialInstructions && (
                        <p className="text-[11px] italic text-slate-500">&ldquo;{item.specialInstructions}&rdquo;</p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => handleEditCustomization(item)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#DC2626] dark:text-[#F59E0B] hover:underline"
                        >
                          <SlidersHorizontal className="w-3 h-3" /> Edit Customization
                        </button>
                        {item.comboGroupId && (
                          <Link
                            to={`/meal-builder?editCombo=${encodeURIComponent(item.comboGroupId)}`}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0F172A] dark:text-slate-200 hover:text-[#DC2626] underline"
                          >
                            Edit Meal Combo
                          </Link>
                        )}
                      </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                      className="p-1 hover:text-[#DC2626]"
                      aria-label="Decrease"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-black min-w-[20px] text-center">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                      className="p-1 hover:text-[#DC2626]"
                      aria-label="Increase"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="font-black text-base text-[#0F172A] dark:text-white min-w-[90px] text-right">
                    {formatPKR(item.itemTotal)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.cartKey)}
                    className="p-2 text-slate-400 hover:text-[#DC2626]"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Order Summary + Coupon */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-5 shadow-sm">
              <h2 className="font-heading font-black text-xl">Order Summary</h2>

              {/* Coupon Box */}
              {coupon ? (
                <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 rounded-xl">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-emerald-600" />
                    <div>
                      <p className="text-xs font-black text-emerald-700 dark:text-emerald-400">{coupon.code}</p>
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-300">
                        {coupon.discountType === 'free_delivery'
                          ? 'Free Delivery Applied'
                          : `Saving ${formatPKR(discount)}`}
                      </p>
                    </div>
                  </div>
                  <button onClick={removeCoupon} className="text-slate-400 hover:text-red-500">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon (e.g. WELCOME50)"
                    className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs uppercase font-bold"
                  />
                  <button
                    type="submit"
                    disabled={applyingCoupon}
                    className="bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] px-4 py-2.5 rounded-xl font-bold text-xs"
                  >
                    {applyingCoupon ? '...' : 'Apply'}
                  </button>
                </form>
              )}

              <div className="space-y-2.5 text-sm border-t border-slate-100 dark:border-slate-700 pt-4">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Subtotal</span>
                  <span className="font-bold text-[#0F172A] dark:text-white">{formatPKR(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Coupon Discount</span>
                    <span>-{formatPKR(discount)}</span>
                  </div>
                )}
                {comboDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Meal Builder Combo Savings</span>
                    <span>-{formatPKR(comboDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Estimated GST ({settings?.taxPercentage || 15}%)</span>
                  <span className="font-bold text-[#0F172A] dark:text-white">{formatPKR(tax)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>{orderType === 'pickup' ? 'Self Pickup' : 'Delivery Charge'}</span>
                  <span className="font-bold text-emerald-600">
                    {deliveryFee === 0 ? 'FREE' : formatPKR(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-black pt-3 border-t border-slate-200 dark:border-slate-700">
                  <span>Payable Total</span>
                  <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="w-full bg-[#DC2626] hover:bg-[#B91C1C] text-white py-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#DC2626]/25"
              >
                Proceed to Checkout <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {editingProduct && editingItem && (
        <FoodCustomizerModal
          product={editingProduct}
          isOpen={Boolean(editingItem)}
          onClose={() => {
            setEditingItem(null);
            setEditingProduct(null);
          }}
          editCartKey={editingItem.cartKey}
          initialSelection={editingItem}
        />
      )}
    </div>
  );
};

export default Cart;
