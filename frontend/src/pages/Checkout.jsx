import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  MapPin,
  CreditCard,
  Banknote,
  Truck,
  Store,
  Award,
  AlertTriangle,
  CheckCircle2,
  ShieldCheck,
  Clock
} from 'lucide-react';
import API from '../api/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';

const Checkout = () => {
  const { user, refreshUser } = useAuth();
  const {
    cartItems,
    subtotal,
    discount,
    comboDiscount,
    loyaltyValue,
    redeemPoints,
    setRedeemPoints,
    deliveryFee,
    tax,
    total,
    coupon,
    settings,
    orderType,
    setOrderType,
    selectedZone,
    setSelectedZone,
    clearCart
  } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [paymentConfig, setPaymentConfig] = useState({ anyConfigured: false, providers: [] });
  const [paymentMethod, setPaymentMethod] = useState('Cash on Delivery');
  const [selectedProvider, setSelectedProvider] = useState('safepay');
  const [pickupTime, setPickupTime] = useState('ASAP (20 mins)');
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');
  const [giftCardInput, setGiftCardInput] = useState('');
  const [appliedGiftCard, setAppliedGiftCard] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const defaultAddr = user?.addresses?.find((a) => a.isDefault) || user?.addresses?.[0] || {};
  const [customerInfo, setCustomerInfo] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || defaultAddr.phone || ''
  });
  const [shippingAddress, setShippingAddress] = useState({
    address: defaultAddr.address || '',
    city: defaultAddr.city || settings?.city || 'Lahore',
    area: selectedZone?.name || defaultAddr.area || '',
    landmark: defaultAddr.landmark || '',
    postalCode: defaultAddr.postalCode || '',
    deliveryInstructions: ''
  });

  useEffect(() => {
    API.get('/payments/config')
      .then((res) => setPaymentConfig(res.data || { anyConfigured: false, providers: [] }))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      setCustomerInfo((prev) => ({
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
        phone: prev.phone || user.phone || ''
      }));
    }
  }, [user]);

  const handleSelectSavedAddress = (addr) => {
    setShippingAddress((prev) => ({
      ...prev,
      address: addr.address || '',
      city: addr.city || 'Lahore',
      area: addr.area || '',
      postalCode: addr.postalCode || ''
    }));
    const matchingZone = (settings?.deliveryZones || []).find(
      (z) => z.name.toLowerCase() === (addr.area || '').toLowerCase()
    );
    if (matchingZone) setSelectedZone(matchingZone);
  };

  if (cartItems.length === 0) {
    return (
      <div className="min-h-[65vh] bg-slate-50 dark:bg-[#0F172A] flex items-center justify-center p-4">
        <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-10 text-center space-y-4 border border-slate-200 dark:border-slate-700">
          <h2 className="font-heading font-black text-2xl">Your cart is empty</h2>
          <Link to="/menu" className="inline-block bg-[#DC2626] text-white px-6 py-3 rounded-xl font-bold text-sm">
            Explore Menu
          </Link>
        </div>
      </div>
    );
  }

  const activeProviderCfg = (paymentConfig.providers || []).find((p) => p.id === selectedProvider);
  const onlineReady = Boolean(paymentConfig.anyConfigured && activeProviderCfg?.configured);
  const maxRedeemablePts = Math.min(user?.loyaltyPoints || 0, Math.floor(Math.max(0, subtotal - discount - comboDiscount)));

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (orderType === 'delivery' && !shippingAddress.address.trim()) {
      toast.error('Please enter your delivery street address.');
      return;
    }

    if (paymentMethod === 'Online Payment' && !onlineReady) {
      toast.error(
        `Online payment (${selectedProvider}) credentials are not configured on the server. Please select Cash on Delivery.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        orderItems: cartItems.map((i) => ({
          product: i.product,
          quantity: i.quantity,
          size: i.size,
          drinkChoice: i.drinkChoice || '',
          spiceChoice: i.spiceChoice || '',
          addOns: i.addOns || [],
          removedIngredients: i.removedIngredients || [],
          specialInstructions: i.specialInstructions || '',
          comboGroupId: i.comboGroupId || '',
          comboLabel: i.comboLabel || ''
        })),
        customerInfo,
        orderType,
        pickupTime: orderType === 'pickup' ? pickupTime : '',
        deliveryZone: orderType === 'delivery' ? selectedZone?.name || shippingAddress.area : 'Pickup at Restaurant',
        shippingAddress: orderType === 'delivery' ? shippingAddress : { city: settings?.city || 'Lahore' },
        isScheduled,
        scheduledFor: isScheduled && scheduledFor ? scheduledFor : null,
        giftCardCode: appliedGiftCard?.code || '',
        paymentMethod,
        paymentProvider: paymentMethod === 'Online Payment' ? selectedProvider : '',
        couponCode: coupon?.code || '',
        redeemPoints: Number(redeemPoints) || 0
      };

      const { data } = await API.post('/orders', payload);
      const createdOrder = data.order;

      if (paymentMethod === 'Online Payment') {
        const payRes = await API.post('/payments/initiate', {
          orderId: createdOrder._id,
          provider: selectedProvider
        });
        if (payRes.data?.initiation?.checkoutUrl) {
          clearCart();
          window.location.href = payRes.data.initiation.checkoutUrl;
          return;
        }
      }

      clearCart();
      if (user) refreshUser();
      toast.success(`Order ${createdOrder.orderNumber} placed successfully!`);
      navigate(`/order-confirmation/${createdOrder.orderNumber}`, { state: { order: createdOrder } });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeDeliveryZones = (settings?.deliveryZones || []).filter((z) => z.isActive && z.fee > 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="font-heading font-black text-3xl text-[#0F172A] dark:text-white mb-6">
          Secure Checkout
        </h1>

        <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            {/* 1. Fulfillment Method */}
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#DC2626]" /> 1. Delivery or Pickup
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setOrderType('delivery')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    orderType === 'delivery'
                      ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 ring-2 ring-[#DC2626]/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Truck className="w-5 h-5 text-[#DC2626] mb-1" />
                  <p className="font-bold text-sm">Home Delivery</p>
                  <p className="text-[11px] text-slate-500">Hot to your doorstep</p>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType('pickup')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    orderType === 'pickup'
                      ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 ring-2 ring-[#DC2626]/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Store className="w-5 h-5 text-[#F59E0B] mb-1" />
                  <p className="font-bold text-sm">Self Pickup</p>
                  <p className="text-[11px] text-slate-500">Zero delivery fee</p>
                </button>
              </div>

              {orderType === 'pickup' && (
                <div className="pt-2">
                  <label className="block text-xs font-bold mb-1.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#F59E0B]" /> Preferred Pickup Time
                  </label>
                  <select
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-semibold"
                  >
                    <option value="ASAP (20 mins)">ASAP (15-20 mins)</option>
                    <option value="In 30 minutes">In 30 minutes</option>
                    <option value="In 45 minutes">In 45 minutes</option>
                    <option value="In 1 hour">In 1 hour</option>
                  </select>
                </div>
              )}

              {/* Schedule for Later Option */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isScheduled}
                    onChange={(e) => setIsScheduled(e.target.checked)}
                    className="rounded border-slate-300 text-[#DC2626] focus:ring-[#DC2626]"
                  />
                  Schedule this order for a later date & time
                </label>
                {isScheduled && (
                  <input
                    type="datetime-local"
                    required={isScheduled}
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    min={new Date(Date.now() + 30 * 60000).toISOString().slice(0, 16)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                )}
              </div>
            </div>

            {/* 2. Customer Contact Info */}
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-lg">2. Contact Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerInfo.name}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerInfo.phone}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, phone: e.target.value })}
                    placeholder="+92 300 1234567"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold mb-1">Email Address (for order updates) *</label>
                  <input
                    type="email"
                    required
                    value={customerInfo.email}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* 3. Delivery Zone & Address */}
            {orderType === 'delivery' && (
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
                <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#DC2626]" /> 3. Delivery Address & Zone
                </h2>

                {user?.addresses?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-500">Quick-fill Saved Address:</p>
                    <div className="flex flex-wrap gap-2">
                      {user.addresses.map((addr) => (
                        <button
                          key={addr._id}
                          type="button"
                          onClick={() => handleSelectSavedAddress(addr)}
                          className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] bg-slate-50 dark:bg-slate-900"
                        >
                          {addr.label}: {addr.address?.slice(0, 26)}...
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeDeliveryZones.length > 0 && (
                  <div>
                    <label className="block text-xs font-bold mb-1">Delivery Zone *</label>
                    <select
                      value={selectedZone?.name || ''}
                      onChange={(e) => {
                        const z = activeDeliveryZones.find((zn) => zn.name === e.target.value);
                        if (z) {
                          setSelectedZone(z);
                          setShippingAddress((prev) => ({ ...prev, area: z.name }));
                        }
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-semibold"
                    >
                      {activeDeliveryZones.map((z) => (
                        <option key={z.name} value={z.name}>
                          {z.name} ({z.estimatedTime}) — {formatPKR(z.fee)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold mb-1">Full Street Address / House / Flat *</label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.address}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, address: e.target.value })}
                    placeholder="House 48-B, Block K, Gulberg II"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">Nearest Landmark (Helps Rider Find You)</label>
                  <input
                    type="text"
                    value={shippingAddress.landmark}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, landmark: e.target.value })}
                    placeholder="e.g. Opposite Liberty Market Park / Near PSO Pump"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <input
                    type="text"
                    value={shippingAddress.city}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                    placeholder="City (e.g. Lahore)"
                    className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={shippingAddress.postalCode}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })}
                    placeholder="Postal Code (Optional)"
                    className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                  />
                </div>

                <input
                  type="text"
                  value={shippingAddress.deliveryInstructions}
                  onChange={(e) => setShippingAddress({ ...shippingAddress, deliveryInstructions: e.target.value })}
                  placeholder="Delivery Instructions (e.g. Call on arrival, ring gate bell)"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                />
              </div>
            )}

            {/* 4. Payment Method */}
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#F59E0B]" /> 4. Payment Method
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('Cash on Delivery')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    paymentMethod === 'Cash on Delivery'
                      ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 ring-2 ring-[#DC2626]/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Banknote className="w-5 h-5 text-emerald-600 mb-1" />
                  <p className="font-bold text-sm">Cash on Delivery (COD)</p>
                  <p className="text-[11px] text-slate-500">Pay cash upon delivery or pickup</p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('Online Payment')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    paymentMethod === 'Online Payment'
                      ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 ring-2 ring-[#DC2626]/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-[#F59E0B] mb-1" />
                  <p className="font-bold text-sm">Online Payment (Pakistan Gateways)</p>
                  <p className="text-[11px] text-slate-500">Safepay, PayFast, JazzCash, Easypaisa</p>
                </button>
              </div>

              {paymentMethod === 'Online Payment' && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(paymentConfig.providers || []).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedProvider(p.id)}
                        className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                          selectedProvider === p.id
                            ? 'border-[#DC2626] bg-white dark:bg-[#1E293B]'
                            : 'border-slate-200 dark:border-slate-700 opacity-75'
                        }`}
                      >
                        <p>{p.name}</p>
                        <p className={`text-[10px] mt-0.5 ${p.configured ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {p.configured ? 'Ready' : 'Not Configured'}
                        </p>
                      </button>
                    ))}
                  </div>

                  {!onlineReady && (
                    <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <strong>Online payment gateway is not configured on this server.</strong> Add Safepay, PayFast, JazzCash, or Easypaisa merchant credentials to enable live card/wallet checkout. Cash on Delivery remains 100% functional!
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Order Summary + Loyalty */}
          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-5 sticky top-24 shadow-md">
              <h2 className="font-heading font-black text-xl">Order Summary</h2>

              <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                {cartItems.map((item) => (
                  <div key={item.cartKey} className="flex justify-between items-center text-xs gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={item.image || '/images/menu/classic-smoky-bbq-beef-burger.jpg'}
                        alt={item.name}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                        }}
                        className="w-11 h-11 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] dark:text-white truncate">
                          {item.quantity}x {item.name}
                        </p>
                        <p className="text-slate-500">
                          {item.size}
                          {item.drinkChoice ? ` • ${item.drinkChoice}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="font-bold shrink-0">{formatPKR(item.itemTotal)}</span>
                  </div>
                ))}
              </div>

              {/* Loyalty Points */}
              {user && settings?.loyaltyEnabled && user.loyaltyPoints > 0 && (
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-1.5 text-[#D97706] dark:text-[#F59E0B]">
                      <Award className="w-4 h-4" /> Loyalty Balance: {user.loyaltyPoints} pts
                    </span>
                    <button
                      type="button"
                      onClick={() => setRedeemPoints(redeemPoints > 0 ? 0 : maxRedeemablePts)}
                      className="text-[#DC2626] underline"
                    >
                      {redeemPoints > 0 ? 'Remove' : `Redeem Max (${maxRedeemablePts} pts)`}
                    </button>
                  </div>
                </div>
              )}

              {/* Digital Gift Card */}
              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-3 space-y-2">
                <p className="text-xs font-bold">Have an ASIA CAFE Gift Card?</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={giftCardInput}
                    onChange={(e) => setGiftCardInput(e.target.value.toUpperCase())}
                    placeholder="GIFT-XXXXXXXX"
                    className="flex-1 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono uppercase"
                  />
                  {appliedGiftCard ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedGiftCard(null);
                        setGiftCardInput('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!giftCardInput.trim()) return;
                        try {
                          const { data } = await API.get(`/crm/gift-cards/validate/${encodeURIComponent(giftCardInput.trim())}`);
                          setAppliedGiftCard(data);
                          toast.success(`Gift Card applied! Available: ${formatPKR(data.balancePKR)}`);
                        } catch (err) {
                          setAppliedGiftCard(null);
                          toast.error(err.response?.data?.message || 'Invalid gift card');
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] text-xs font-bold"
                    >
                      Apply
                    </button>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-700 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Items Subtotal</span>
                  <span className="font-bold text-[#0F172A] dark:text-white">{formatPKR(subtotal)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Coupon ({coupon?.code})</span>
                    <span>-{formatPKR(discount)}</span>
                  </div>
                )}
                {comboDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Meal Combo Savings</span>
                    <span>-{formatPKR(comboDiscount)}</span>
                  </div>
                )}
                {loyaltyValue > 0 && (
                  <div className="flex justify-between text-[#F59E0B] font-bold">
                    <span>Loyalty Points Discount</span>
                    <span>-{formatPKR(loyaltyValue)}</span>
                  </div>
                )}
                {appliedGiftCard && (
                  <div className="flex justify-between text-emerald-600 font-bold">
                    <span>Gift Card ({appliedGiftCard.code})</span>
                    <span>-{formatPKR(Math.min(total, appliedGiftCard.balancePKR))}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Tax ({settings?.taxPercentage || 15}%)</span>
                  <span className="font-bold text-[#0F172A] dark:text-white">{formatPKR(tax)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>{orderType === 'pickup' ? 'Pickup Fee' : 'Delivery Charge'}</span>
                  <span className="font-bold text-emerald-600">
                    {deliveryFee === 0 ? 'FREE' : formatPKR(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-xl font-black pt-3 border-t border-slate-200 dark:border-slate-700">
                  <span>Total Payable</span>
                  <span className="text-[#DC2626] dark:text-[#F59E0B]">
                    {formatPKR(Math.max(0, total - (appliedGiftCard ? Math.min(total, appliedGiftCard.balancePKR) : 0)))}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || (paymentMethod === 'Online Payment' && !onlineReady)}
                className="w-full bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white py-4 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#DC2626]/25"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting
                  ? 'Placing Order...'
                  : `Confirm Order • ${formatPKR(
                      Math.max(0, total - (appliedGiftCard ? Math.min(total, appliedGiftCard.balancePKR) : 0))
                    )}`}
              </button>

              <p className="text-[11px] text-center text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                Final total is strictly verified on the server in PKR.
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Checkout;
