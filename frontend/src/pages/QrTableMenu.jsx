import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  QrCode,
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  Search,
  Utensils,
  ArrowRight,
  SlidersHorizontal,
  MapPin,
  Clock
} from 'lucide-react';
import API from '../api/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { formatPKR } from '../utils/currency';
import FoodCustomizerModal from '../components/ui/FoodCustomizerModal';

const QrTableMenu = () => {
  const { qrToken } = useParams();
  const { socket } = useSocket();
  const { toast } = useToast();

  const [table, setTable] = useState(null);
  const [restaurant, setRestaurant] = useState({ name: 'ASIA CAFE', taxPercent: 15 });
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [tableOrders, setTableOrders] = useState([]);
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [customizerProduct, setCustomizerProduct] = useState(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const refreshTableOrders = useCallback(async () => {
    try {
      const { data } = await API.get(`/ops/qr/orders/${qrToken}`);
      if (data?.orders) setTableOrders(data.orders);
    } catch {
      // ignore poll failure
    }
  }, [qrToken]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await API.get(`/ops/qr/table/${qrToken}`);
        setTable(data.table);
        setTableOrders(data.table?.activeOrders || (data.table?.currentOrder ? [data.table.currentOrder] : []));
        if (data.restaurant) setRestaurant(data.restaurant);
        setCategories(data.categories || []);
        setProducts(data.products || []);
      } catch (err) {
        setError(err.response?.data?.message || 'Invalid or expired Table QR code.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [qrToken]);

  // Subscribe to real-time table order updates over Socket.IO
  useEffect(() => {
    if (!socket || !qrToken) return undefined;
    socket.emit('table:join', qrToken);
    tableOrders.forEach((o) => {
      if (o?.orderNumber && o?.trackingToken) {
        socket.emit('track:join', { orderNumber: o.orderNumber, trackingToken: o.trackingToken });
      }
    });

    const handleTableOrder = () => refreshTableOrders();
    socket.on('table:order-created', handleTableOrder);
    socket.on('order:updated', handleTableOrder);

    return () => {
      socket.emit('table:leave', qrToken);
      socket.off('table:order-created', handleTableOrder);
      socket.off('order:updated', handleTableOrder);
    };
  }, [socket, qrToken, tableOrders.length, refreshTableOrders]);

  const addItem = (product, subName = '', custom = null, customQty = 1, customUnitPrice = null) => {
    const unitBase =
      product.discountPrice && product.discountPrice > 0 ? product.discountPrice : product.price;
    const matchedSub = subName
      ? (product.substitutions || []).find((s) => s.substituteIngredient === subName)
      : null;
    const extraPKR = matchedSub ? (matchedSub.extraPricePaisa || 0) / 100 : 0;
    const unitPKR = customUnitPrice !== null ? Number(customUnitPrice) : unitBase + extraPKR;
    const key = custom
      ? `${product._id}-${custom.size}-${custom.drinkChoice}-${(custom.addOns || []).map((a) => a.name).join(',')}-${custom.spiceChoice}`
      : `${product._id}-${subName}`;

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + customQty } : i));
      }
      return [
        ...prev,
        {
          key,
          product: product._id,
          name: product.name,
          image: product.image,
          substitution: subName,
          size: custom?.size || 'Regular',
          drinkChoice: custom?.drinkChoice || '',
          spiceChoice: custom?.spiceChoice || '',
          addOns: custom?.addOns || [],
          removedIngredients: custom?.removedIngredients || [],
          specialInstructions: custom?.specialInstructions || '',
          unitPKR,
          quantity: customQty
        }
      ];
    });
    toast.success(`${product.name} added for Table ${table?.tableNumber || ''}`);
  };

  const updateQty = (key, delta) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const subtotal = cart.reduce((acc, i) => acc + i.unitPKR * i.quantity, 0);
  const tax = Math.round(subtotal * ((restaurant.taxPercent ?? 15) / 100));
  const total = subtotal + tax;

  const filteredProducts = products.filter((p) => {
    const matchCat = activeCat === 'all' || p.category?.slug === activeCat;
    const matchSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      p.description?.toLowerCase().includes(search.trim().toLowerCase());
    return matchCat && matchSearch;
  });

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return toast.error('Please add dishes before placing order');
    setSubmitting(true);
    try {
      const { data } = await API.post('/ops/qr/order', {
        qrToken,
        customerName: guestName.trim() || `Table ${table?.tableNumber} Guest`,
        customerPhone: guestPhone.trim() || '03000000000',
        orderItems: cart.map((c) => ({
          product: c.product,
          quantity: c.quantity,
          size: c.size,
          drinkChoice: c.drinkChoice,
          spiceChoice: c.spiceChoice,
          addOns: c.addOns,
          removedIngredients: c.removedIngredients,
          specialInstructions: c.specialInstructions,
          substitution: c.substitution || undefined
        }))
      });
      setTableOrders((prev) => [data.order, ...prev]);
      setCart([]);
      toast.success(`Order #${data.order.orderNumber} sent directly to kitchen!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to place QR table order');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center">
        <div className="w-12 h-12 border-4 border-[#DC2626] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-bold text-slate-500 mt-4">Loading Table QR Menu...</p>
      </div>
    );
  }

  if (error || !table) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <QrCode className="w-12 h-12 text-[#DC2626] mx-auto" />
        <h1 className="font-heading font-black text-2xl">Table QR Unavailable</h1>
        <p className="text-sm text-slate-500">{error}</p>
        <Link to="/menu" className="inline-flex items-center gap-2 bg-[#DC2626] text-white px-5 py-3 rounded-xl text-xs font-bold">
          Browse Regular Menu <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-gradient-to-r from-[#0F172A] to-slate-900 text-white rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 bg-[#F59E0B] text-[#0F172A] text-[10px] font-black uppercase px-3 py-1 rounded-full">
            <QrCode className="w-3.5 h-3.5" /> Interactive QR Table Ordering
          </span>
          <h1 className="font-heading font-black text-2xl sm:text-3xl mt-2">
            {restaurant.name} — Table {table.tableNumber}
          </h1>
          <p className="text-xs text-slate-300 mt-1 flex flex-wrap items-center gap-2">
            <span>{table.section} • Seats {table.capacity} {table.label ? `• ${table.label}` : ''}</span>
            {table.branch && (
              <span className="inline-flex items-center gap-1 text-[#F59E0B] font-bold">
                <MapPin className="w-3.5 h-3.5" /> {table.branch.name} ({table.branch.city})
              </span>
            )}
          </p>
        </div>
        {tableOrders.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/track-order/${tableOrders[0].orderNumber}?token=${tableOrders[0].trackingToken || ''}`}
              className="bg-emerald-500 text-white px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" /> Live Track #{tableOrders[0].orderNumber}
            </Link>
          </div>
        )}
      </div>

      {/* Active Multiple Orders on This Table */}
      {tableOrders.length > 0 && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#DC2626]" /> Table {table.tableNumber} Active Orders ({tableOrders.length})
            </h2>
            <span className="text-[11px] text-slate-400">You can add another round anytime below</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {tableOrders.map((ord) => (
              <Link
                key={ord._id || ord.orderNumber}
                to={`/track-order/${ord.orderNumber}?token=${ord.trackingToken || ''}`}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs hover:border-[#DC2626]"
              >
                <div>
                  <span className="font-mono font-black text-[#DC2626]">#{ord.orderNumber}</span>
                  <p className="text-[11px] text-slate-500">{formatPKR(ord.totalPrice)} • {ord.orderItems?.length || 0} item(s)</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-[#F59E0B] font-black text-[10px]">
                  {ord.orderStatus}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Menu Selection */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dine-in dishes..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCat('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                activeCat === 'all' ? 'bg-[#DC2626] text-white' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setActiveCat(cat.slug)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap ${
                  activeCat === cat.slug ? 'bg-[#DC2626] text-white' : 'bg-slate-100 dark:bg-slate-800'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredProducts.slice(0, 60).map((prod) => {
              const price = prod.discountPrice > 0 ? prod.discountPrice : prod.price;
              const activeSubs = (prod.substitutions || []).filter((s) => s.isAvailable !== false);
              return (
                <div
                  key={prod._id}
                  className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-3 flex gap-3"
                >
                  <img
                    src={prod.image}
                    alt={prod.name}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                    }}
                    className="w-20 h-20 rounded-xl object-cover shrink-0 bg-slate-100"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm truncate">{prod.name}</h3>
                      <p className="text-xs font-black text-[#DC2626] dark:text-[#F59E0B] mt-0.5">
                        {formatPKR(price)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => addItem(prod)}
                        className="bg-[#DC2626] text-white px-3 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomizerProduct(prod)}
                        className="border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1"
                      >
                        <SlidersHorizontal className="w-3 h-3" /> Customize
                      </button>
                      {activeSubs.slice(0, 1).map((sub) => (
                        <button
                          key={sub.substituteIngredient}
                          type="button"
                          onClick={() => addItem(prod, sub.substituteIngredient)}
                          className="border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-lg text-[10px] font-bold"
                        >
                          +{sub.substituteIngredient}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Table Cart */}
        <form
          onSubmit={handlePlaceOrder}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4 h-fit sticky top-20"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="font-heading font-black text-lg flex items-center gap-2">
              <Utensils className="w-4 h-4 text-[#DC2626]" /> Table {table.tableNumber} Tray
            </h2>
            <span className="text-xs font-bold text-slate-500">{cart.length} line(s)</span>
          </div>

          {cart.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Tap dishes on the left to send an instant order from your table.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{item.name}</p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {item.size}
                      {item.spiceChoice ? ` • ${item.spiceChoice}` : ''}
                      {item.addOns?.length ? ` • +${item.addOns.length} add-on` : ''}
                    </p>
                    {item.substitution && (
                      <p className="text-[10px] text-amber-600">Sub: {item.substitution}</p>
                    )}
                    <p className="text-[11px] text-slate-500">{formatPKR(item.unitPKR)}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQty(item.key, -1)}
                      className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-bold w-4 text-center">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.key, 1)}
                      className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your Name (Optional)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <input
              type="text"
              value={guestPhone}
              onChange={(e) => setGuestPhone(e.target.value)}
              placeholder="Phone (e.g. 03001234567)"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="text-xs space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex justify-between">
              <span className="text-slate-500">Subtotal</span>
              <span className="font-bold">{formatPKR(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Tax ({restaurant.taxPercent ?? 15}%)</span>
              <span className="font-bold">{formatPKR(tax)}</span>
            </div>
            <div className="flex justify-between text-sm font-black pt-1">
              <span>Total</span>
              <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || cart.length === 0}
            className="w-full bg-[#DC2626] hover:bg-red-700 disabled:opacity-50 text-white py-3 rounded-xl font-black text-xs inline-flex items-center justify-center gap-2"
          >
            <ShoppingBag className="w-4 h-4" />
            {submitting ? 'Sending to Kitchen...' : `Send Table ${table.tableNumber} Order`}
          </button>
        </form>
      </div>

      <FoodCustomizerModal
        product={customizerProduct}
        isOpen={Boolean(customizerProduct)}
        onClose={() => setCustomizerProduct(null)}
        onAddCustomItem={(prod, qty, custom, unitPrice) => addItem(prod, '', custom, qty, unitPrice)}
      />
    </div>
  );
};

export default QrTableMenu;
