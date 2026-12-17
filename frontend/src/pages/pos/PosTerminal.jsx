import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Calculator,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  ChefHat,
  LayoutDashboard,
  RotateCcw,
  Banknote,
  CreditCard,
  Smartphone,
  DoorOpen,
  DoorClosed,
  ArrowUpDown,
  UtensilsCrossed,
  ShoppingBag,
  X,
  CheckCircle2,
  Clock,
  Sun,
  Moon
} from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPKR } from '../../utils/currency';

const PosTerminal = () => {
  const { toast } = useToast();
  const { isDark, toggleTheme } = useTheme();

  const [session, setSession] = useState(null);
  const [sessionsHistory, setSessionsHistory] = useState([]);
  const [tables, setTables] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [settings, setSettings] = useState({ taxRate: 0, restaurantName: 'ASIA CAFE' });
  const [loading, setLoading] = useState(true);

  // Catalog filters & ticket state
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [orderType, setOrderType] = useState('dine-in');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [ticket, setTicket] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Guest');
  const [customerPhone, setCustomerPhone] = useState('03000000000');
  const [discountPKR, setDiscountPKR] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('POS Cash');
  const [tenderedAmount, setTenderedAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Modals
  const [activeView, setActiveView] = useState('register'); // register | tables | history | sessions
  const [openShiftCash, setOpenShiftCash] = useState('5000');
  const [terminalName, setTerminalName] = useState('Counter POS-1');
  const [closeModalOpen, setCloseModalOpen] = useState(false);
  const [countedCash, setCountedCash] = useState('');
  const [cashMoveModal, setCashMoveModal] = useState(false);
  const [cashMoveForm, setCashMoveForm] = useState({ type: 'out', amount: '', reason: '' });
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [customizingProd, setCustomizingProd] = useState(null);
  const [customChoice, setCustomChoice] = useState({ size: 'Regular', addOns: [], spiceChoice: 'Mild', note: '' });

  const loadPosData = useCallback(async () => {
    try {
      const [sessRes, tblRes, catRes, prodRes, setRes, ordRes, histRes] = await Promise.all([
        API.get('/pos/session/current'),
        API.get('/pos/tables'),
        API.get('/categories?activeOnly=true'),
        API.get('/products?limit=250'),
        API.get('/settings'),
        API.get('/pos/orders/recent'),
        API.get('/pos/sessions')
      ]);
      setSession(sessRes.data?.session || null);
      setTables(tblRes.data?.tables || []);
      setCategories(catRes.data?.categories || []);
      setProducts(prodRes.data?.products || []);
      setSettings(setRes.data?.setting || { taxRate: 0, restaurantName: 'ASIA CAFE' });
      setRecentOrders(ordRes.data?.orders || []);
      setSessionsHistory(histRes.data?.sessions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load POS terminal data');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (p.isAvailable === false) return false;
      const matchesCat =
        selectedCat === 'all' ||
        p.category?._id === selectedCat ||
        p.category === selectedCat ||
        p.category?.slug === selectedCat;
      const matchesQuery =
        !q || p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, search, selectedCat]);

  const addProductToTicket = (product, opts = { size: 'Regular', addOns: [], spiceChoice: product.spiceLevel || 'Mild', note: '' }) => {
    const basePrice = product.discountPrice > 0 ? product.discountPrice : product.price;
    const sizeObj = (product.customizationOptions?.sizes || []).find((s) => s.name === opts.size);
    const sizeExtra = Number(sizeObj?.extraPrice || 0);
    const addOnSum = (opts.addOns || []).reduce((acc, a) => acc + Number(a.price || 0), 0);
    const unitPrice = basePrice + sizeExtra + addOnSum;
    const key = `${product._id}-${opts.size}-${(opts.addOns || []).map((a) => a.name).sort().join(',')}-${opts.spiceChoice}`;

    setTicket((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          key,
          product: product._id,
          name: product.name,
          image: product.image,
          unitPrice,
          quantity: 1,
          size: opts.size || 'Regular',
          addOns: opts.addOns || [],
          spiceChoice: opts.spiceChoice || 'Mild',
          specialInstructions: opts.note || ''
        }
      ];
    });
  };

  const updateTicketQty = (key, delta) => {
    setTicket((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = useMemo(
    () => ticket.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [ticket]
  );
  const effectiveDiscount = Math.min(subtotal, Math.max(0, Number(discountPKR) || 0));
  const netSubtotal = Math.max(0, subtotal - effectiveDiscount);
  const taxAmount = Math.round((netSubtotal * (Number(settings.taxRate) || 0)) / 100);
  const grandTotal = netSubtotal + taxAmount;
  const changeDue =
    paymentMethod === 'POS Cash' ? Math.max(0, (Number(tenderedAmount) || grandTotal) - grandTotal) : 0;

  const handleOpenShift = async (e) => {
    e.preventDefault();
    try {
      const { data } = await API.post('/pos/session/open', {
        openingCash: Number(openShiftCash) || 0,
        terminalName
      });
      setSession(data.session);
      toast.success('Cashier shift opened!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to open shift');
    }
  };

  const handleCashMovement = async (e) => {
    e.preventDefault();
    try {
      const { data } = await API.post('/pos/session/cash-movement', {
        type: cashMoveForm.type,
        amount: Number(cashMoveForm.amount),
        reason: cashMoveForm.reason
      });
      setSession(data.session);
      setCashMoveModal(false);
      setCashMoveForm({ type: 'out', amount: '', reason: '' });
      toast.success('Cash drawer movement recorded');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record cash movement');
    }
  };

  const handleCloseShift = async (e) => {
    e.preventDefault();
    try {
      const { data } = await API.post('/pos/session/close', {
        actualCountedCash: Number(countedCash) || 0
      });
      toast.success(
        `Shift closed! Variance: ${formatPKR((data.session?.variancePaisa || 0) / 100)}`
      );
      setSession(null);
      setCloseModalOpen(false);
      setCountedCash('');
      loadPosData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to close shift');
    }
  };

  const handleCheckout = async () => {
    if (!session) {
      toast.error('Please open a cashier shift first');
      return;
    }
    if (ticket.length === 0) {
      toast.error('Add items to ticket before checkout');
      return;
    }
    if (orderType === 'dine-in' && !selectedTableId) {
      toast.error('Please select a dining table or switch to Takeaway');
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await API.post('/pos/orders', {
        orderItems: ticket.map((item) => ({
          product: item.product,
          quantity: item.quantity,
          size: item.size,
          addOns: item.addOns,
          spiceChoice: item.spiceChoice,
          specialInstructions: item.specialInstructions
        })),
        orderType,
        tableId: orderType === 'dine-in' ? selectedTableId : null,
        customerName,
        customerPhone,
        paymentMethod,
        tenderedAmount: paymentMethod === 'POS Cash' ? Number(tenderedAmount) || grandTotal : grandTotal,
        discountAmount: effectiveDiscount,
        notes
      });

      setReceiptOrder(data.order);
      setSession(data.session);
      setTicket([]);
      setDiscountPKR(0);
      setTenderedAmount('');
      setNotes('');
      toast.success(`POS Order ${data.order.orderNumber} sent to Kitchen KDS!`);
      loadPosData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefundOrder = async (orderId) => {
    try {
      const { data } = await API.post(`/pos/orders/${orderId}/refund`, {
        reason: 'Counter cashier refund'
      });
      setSession(data.session || session);
      toast.success('Order refunded and stock restored');
      loadPosData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Refund failed');
    }
  };

  const handleTableStatus = async (tableId, status) => {
    try {
      await API.patch(`/pos/tables/${tableId}`, { status });
      loadPosData();
    } catch {
      toast.error('Unable to update table status');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-white flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#F59E0B] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${isDark ? 'dark' : ''} bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-white flex flex-col`}>
      {/* Top POS Bar */}
      <header className="bg-white dark:bg-[#1E293B] text-[#0F172A] dark:text-white border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#F59E0B] text-white flex items-center justify-center font-black">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-heading font-black text-base leading-none">
              ASIA CAFE <span className="text-[#DC2626] dark:text-[#F59E0B]">POS TERMINAL</span>
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {session
                ? `Shift Open • ${session.terminalName} • Drawer: ${formatPKR((session.expectedCashPaisa || 0) / 100)}`
                : 'No Active Shift — Open Drawer to Start Billing'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'register', label: 'Register' },
            { id: 'tables', label: `Tables (${tables.filter((t) => t.status === 'occupied').length}/${tables.length})` },
            { id: 'history', label: 'Receipts & Refunds' },
            { id: 'sessions', label: 'Reconciliation' }
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setActiveView(v.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                activeView === v.id
                  ? 'bg-[#DC2626] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {v.label}
            </button>
          ))}

          {session && (
            <>
              <button
                type="button"
                onClick={() => setCashMoveModal(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[#F59E0B]" /> Cash In/Out
              </button>
              <button
                type="button"
                onClick={() => setCloseModalOpen(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-[#0F172A] inline-flex items-center gap-1"
              >
                <DoorClosed className="w-3.5 h-3.5" /> Close Shift
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light or Dark mode"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-[#F59E0B]"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/kitchen" className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1">
            <ChefHat className="w-3.5 h-3.5 text-[#F59E0B]" /> KDS
          </Link>
          <Link to="/admin" className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center gap-1">
            <LayoutDashboard className="w-3.5 h-3.5" /> Admin
          </Link>
        </div>
      </header>

      {/* Open Shift Banner if closed */}
      {!session && activeView === 'register' && (
        <div className="max-w-lg mx-auto my-12 bg-white dark:bg-[#1E293B] rounded-3xl p-8 border border-slate-200 dark:border-slate-700 shadow-xl space-y-5 no-print">
          <div className="flex items-center gap-3">
            <DoorOpen className="w-8 h-8 text-[#DC2626]" />
            <div>
              <h2 className="font-heading font-black text-xl">Open Cashier Shift</h2>
              <p className="text-xs text-slate-500">Count opening till cash before ringing counter orders.</p>
            </div>
          </div>
          <form onSubmit={handleOpenShift} className="space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1">Terminal Name</label>
              <input
                type="text"
                value={terminalName}
                onChange={(e) => setTerminalName(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Opening Cash Drawer Float (PKR)</label>
              <input
                type="number"
                min={0}
                required
                value={openShiftCash}
                onChange={(e) => setOpenShiftCash(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-bold"
              />
            </div>
            <button type="submit" className="w-full bg-[#DC2626] hover:bg-[#B91C1C] text-white py-3 rounded-xl font-black text-sm">
              Start Cashier Shift
            </button>
          </form>
        </div>
      )}

      {/* Main POS Split Register */}
      {session && activeView === 'register' && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 no-print">
          {/* Catalog Side */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search menu item or SKU..."
                  className="w-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl pl-10 pr-4 py-2.5 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => setOrderType('dine-in')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                  orderType === 'dine-in' ? 'bg-[#DC2626] text-white' : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700'
                }`}
              >
                <UtensilsCrossed className="w-4 h-4" /> Dine-in
              </button>
              <button
                type="button"
                onClick={() => setOrderType('pickup')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
                  orderType === 'pickup' ? 'bg-[#F59E0B] text-[#0F172A]' : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700'
                }`}
              >
                <ShoppingBag className="w-4 h-4" /> Takeaway
              </button>
            </div>

            {orderType === 'dine-in' && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {tables.map((tbl) => (
                  <button
                    key={tbl._id}
                    type="button"
                    onClick={() => setSelectedTableId(tbl._id)}
                    className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      selectedTableId === tbl._id
                        ? 'bg-[#DC2626] text-white border-[#DC2626]'
                        : tbl.status === 'occupied'
                        ? 'bg-amber-100 dark:bg-amber-950/40 border-amber-300 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {tbl.tableNumber} ({tbl.capacity}p)
                  </button>
                ))}
              </div>
            )}

            {/* Category Bar */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCat('all')}
                className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold ${
                  selectedCat === 'all' ? 'bg-[#0F172A] text-white dark:bg-[#F59E0B] dark:text-[#0F172A]' : 'bg-white dark:bg-[#1E293B]'
                }`}
              >
                All Items ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat._id}
                  type="button"
                  onClick={() => setSelectedCat(cat._id)}
                  className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold ${
                    selectedCat === cat._id ? 'bg-[#0F172A] text-white dark:bg-[#F59E0B] dark:text-[#0F172A]' : 'bg-white dark:bg-[#1E293B]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Product Tiles */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 overflow-y-auto max-h-[65vh] pr-1">
              {filteredProducts.map((p) => {
                const price = p.discountPrice > 0 ? p.discountPrice : p.price;
                return (
                  <div
                    key={p._id}
                    className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-2.5 flex flex-col justify-between gap-2 hover:border-[#DC2626] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => addProductToTicket(p)}
                      className="text-left space-y-1.5"
                    >
                      <img src={p.image} alt={p.name} className="w-full h-24 object-cover rounded-xl" />
                      <p className="font-bold text-xs line-clamp-1">{p.name}</p>
                      <p className="font-black text-xs text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(price)}</p>
                    </button>
                    {p.customizationOptions?.sizes?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomizingProd(p);
                          setCustomChoice({
                            size: p.customizationOptions.sizes[0]?.name || 'Regular',
                            addOns: [],
                            spiceChoice: p.spiceLevel || 'Mild',
                            note: ''
                          });
                        }}
                        className="w-full text-[10px] font-bold py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#F59E0B] hover:text-[#0F172A]"
                      >
                        + Options
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Ticket Side */}
          <div className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-4 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Guest Name"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="03000000000"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
              </div>

              {/* Ticket Lines */}
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {ticket.length === 0 ? (
                  <p className="text-center text-xs text-slate-400 py-8">Tap dishes on the left to build ticket.</p>
                ) : (
                  ticket.map((item) => (
                    <div key={item.key} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold truncate">{item.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {item.size} {item.addOns?.length ? `+ ${item.addOns.map((a) => a.name).join(', ')}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button type="button" onClick={() => updateTicketQty(item.key, -1)} className="p-1 bg-slate-100 dark:bg-slate-800 rounded">
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="font-black w-5 text-center">{item.quantity}</span>
                        <button type="button" onClick={() => updateTicketQty(item.key, 1)} className="p-1 bg-slate-100 dark:bg-slate-800 rounded">
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="font-black w-16 text-right">{formatPKR(item.unitPrice * item.quantity)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200 dark:border-slate-700 pt-3">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="font-bold text-[11px] block mb-1">Counter Discount (PKR)</label>
                  <input
                    type="number"
                    min={0}
                    value={discountPKR}
                    onChange={(e) => setDiscountPKR(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[11px] block mb-1">Kitchen Note</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="No ice / Extra crisp"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'POS Cash', label: 'Cash', icon: Banknote },
                  { id: 'POS Card Terminal', label: 'Card', icon: CreditCard },
                  { id: 'POS Mobile Wallet', label: 'Wallet', icon: Smartphone }
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`py-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 border ${
                      paymentMethod === m.id ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 text-[#DC2626]' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <m.icon className="w-4 h-4" />
                    {m.label}
                  </button>
                ))}
              </div>

              {paymentMethod === 'POS Cash' && (
                <div className="space-y-1.5">
                  <div className="flex gap-1.5">
                    {[500, 1000, 2000, 5000].map((bill) => (
                      <button
                        key={bill}
                        type="button"
                        onClick={() => setTenderedAmount(String(bill))}
                        className="flex-1 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold"
                      >
                        Rs.{bill}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <input
                      type="number"
                      min={0}
                      value={tenderedAmount}
                      onChange={(e) => setTenderedAmount(e.target.value)}
                      placeholder={`Cash tendered (default ${grandTotal})`}
                      className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 font-bold"
                    />
                    <span className="font-black text-emerald-600 shrink-0">Change: {formatPKR(changeDue)}</span>
                  </div>
                </div>
              )}

              <div className="space-y-1 text-xs">
                <div className="flex justify-between"><span>Subtotal</span><span>{formatPKR(subtotal)}</span></div>
                {effectiveDiscount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>-{formatPKR(effectiveDiscount)}</span></div>}
                <div className="flex justify-between"><span>Tax ({settings.taxRate || 0}%)</span><span>{formatPKR(taxAmount)}</span></div>
                <div className="flex justify-between text-base font-black text-[#DC2626] dark:text-[#F59E0B] pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span>Total Payable</span><span>{formatPKR(grandTotal)}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTicket([])}
                  className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-[#DC2626]"
                  title="Clear ticket"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={submitting || ticket.length === 0}
                  onClick={handleCheckout}
                  className="flex-1 bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white py-3 rounded-xl font-black text-sm shadow-lg"
                >
                  {submitting ? 'Processing...' : `Charge ${formatPKR(grandTotal)} & Send to KDS`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Dining Table Management View */}
      {activeView === 'tables' && (
        <div className="p-6 max-w-6xl mx-auto w-full grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 no-print">
          {tables.map((t) => (
            <div key={t._id} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-black text-lg">{t.tableNumber}</h3>
                  <p className="text-[11px] text-slate-500">{t.section} • {t.capacity} Seats</p>
                </div>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                  t.status === 'available' ? 'bg-emerald-100 text-emerald-700' :
                  t.status === 'occupied' ? 'bg-red-100 text-[#DC2626]' :
                  'bg-amber-100 text-amber-700'
                }`}>
                  {t.status}
                </span>
              </div>
              {t.currentOrderId && (
                <p className="text-xs font-bold text-[#F59E0B]">#{t.currentOrderId.orderNumber} • {formatPKR(t.currentOrderId.totalPrice)}</p>
              )}
              <div className="flex gap-1.5">
                {t.status !== 'available' && (
                  <button
                    type="button"
                    onClick={() => handleTableStatus(t._id, 'available')}
                    className="flex-1 bg-emerald-600 text-white py-1.5 rounded-lg text-[11px] font-bold"
                  >
                    Mark Free
                  </button>
                )}
                {t.status === 'available' && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrderType('dine-in');
                      setSelectedTableId(t._id);
                      setActiveView('register');
                    }}
                    className="flex-1 bg-[#DC2626] text-white py-1.5 rounded-lg text-[11px] font-bold"
                  >
                    Open Ticket
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recent POS Orders & Refunds View */}
      {activeView === 'history' && (
        <div className="p-6 max-w-6xl mx-auto w-full space-y-4 no-print">
          <h2 className="font-heading font-black text-xl">Recent POS Orders & Refunds</h2>
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
                <tr>
                  <th className="p-3">Order #</th>
                  <th className="p-3">Type / Table</th>
                  <th className="p-3">Payment</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentOrders.map((ord) => (
                  <tr key={ord._id}>
                    <td className="p-3 font-black">{ord.orderNumber}</td>
                    <td className="p-3">{ord.orderType} {ord.tableNumber ? `(${ord.tableNumber})` : ''}</td>
                    <td className="p-3">{ord.paymentMethod} • {ord.paymentStatus}</td>
                    <td className="p-3 font-black">{formatPKR(ord.totalPrice)}</td>
                    <td className="p-3">{ord.orderStatus}</td>
                    <td className="p-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold inline-flex items-center gap-1"
                      >
                        <Printer className="w-3 h-3" /> Receipt
                      </button>
                      {ord.paymentStatus !== 'Refunded' && (
                        <button
                          type="button"
                          onClick={() => handleRefundOrder(ord._id)}
                          className="px-2.5 py-1 rounded-lg bg-red-100 text-[#DC2626] font-bold inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" /> Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Daily Sales Reconciliation View */}
      {activeView === 'sessions' && (
        <div className="p-6 max-w-6xl mx-auto w-full space-y-4 no-print">
          <h2 className="font-heading font-black text-xl">Cashier Shift Sales Reconciliation</h2>
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
                <tr>
                  <th className="p-3">Terminal / Cashier</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Orders</th>
                  <th className="p-3">Cash Sales</th>
                  <th className="p-3">Card / Wallet</th>
                  <th className="p-3">Expected Drawer</th>
                  <th className="p-3">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sessionsHistory.map((s) => (
                  <tr key={s._id}>
                    <td className="p-3 font-bold">{s.terminalName} • {s.cashierName}</td>
                    <td className="p-3 uppercase font-black">{s.status}</td>
                    <td className="p-3">{s.ordersCount}</td>
                    <td className="p-3">{formatPKR((s.cashSalesPaisa || 0) / 100)}</td>
                    <td className="p-3">{formatPKR(((s.cardSalesPaisa || 0) + (s.walletSalesPaisa || 0)) / 100)}</td>
                    <td className="p-3 font-black">{formatPKR((s.expectedCashPaisa || 0) / 100)}</td>
                    <td className={`p-3 font-black ${s.variancePaisa < 0 ? 'text-[#DC2626]' : 'text-emerald-600'}`}>
                      {s.status === 'closed' ? formatPKR((s.variancePaisa || 0) / 100) : 'Open'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Customization Modal */}
      {customizingProd && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 no-print">
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-heading font-black text-lg">{customizingProd.name}</h3>
              <button type="button" onClick={() => setCustomizingProd(null)}><X className="w-5 h-5" /></button>
            </div>
            {customizingProd.customizationOptions?.sizes?.length > 0 && (
              <div>
                <p className="text-xs font-bold mb-1.5">Size</p>
                <div className="flex flex-wrap gap-2">
                  {customizingProd.customizationOptions.sizes.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => setCustomChoice((c) => ({ ...c, size: s.name }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        customChoice.size === s.name ? 'bg-[#DC2626] text-white border-[#DC2626]' : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {s.name} (+{formatPKR(s.extraPrice || 0)})
                    </button>
                  ))}
                </div>
              </div>
            )}
            {customizingProd.customizationOptions?.addOns?.length > 0 && (
              <div>
                <p className="text-xs font-bold mb-1.5">Add-ons</p>
                <div className="flex flex-wrap gap-2">
                  {customizingProd.customizationOptions.addOns.map((a) => {
                    const selected = customChoice.addOns.some((x) => x.name === a.name);
                    return (
                      <button
                        key={a.name}
                        type="button"
                        onClick={() =>
                          setCustomChoice((c) => ({
                            ...c,
                            addOns: selected ? c.addOns.filter((x) => x.name !== a.name) : [...c.addOns, a]
                          }))
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                          selected ? 'bg-[#F59E0B] text-[#0F172A] border-[#F59E0B]' : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {a.name} (+{formatPKR(a.price)})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                addProductToTicket(customizingProd, customChoice);
                setCustomizingProd(null);
              }}
              className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-black text-sm"
            >
              Add Customized Item to Ticket
            </button>
          </div>
        </div>
      )}

      {/* Cash Drawer Pay-In/Drop Modal */}
      {cashMoveModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 no-print">
          <form onSubmit={handleCashMovement} className="bg-white dark:bg-[#1E293B] rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-heading font-black text-lg">Cash Drawer Pay-In / Drop</h3>
              <button type="button" onClick={() => setCashMoveModal(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setCashMoveForm((f) => ({ ...f, type: 'in' }))} className={`py-2 rounded-xl text-xs font-bold ${cashMoveForm.type === 'in' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>Pay In</button>
              <button type="button" onClick={() => setCashMoveForm((f) => ({ ...f, type: 'out' }))} className={`py-2 rounded-xl text-xs font-bold ${cashMoveForm.type === 'out' ? 'bg-[#DC2626] text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>Cash Drop</button>
            </div>
            <input type="number" required min={1} value={cashMoveForm.amount} onChange={(e) => setCashMoveForm((f) => ({ ...f, amount: e.target.value }))} placeholder="Amount in PKR" className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm" />
            <input type="text" required value={cashMoveForm.reason} onChange={(e) => setCashMoveForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Reason (e.g. Safe drop, Change refill)" className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm" />
            <button type="submit" className="w-full bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] py-3 rounded-xl font-black text-sm">Record Movement</button>
          </form>
        </div>
      )}

      {/* Close Shift Modal */}
      {closeModalOpen && session && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 no-print">
          <form onSubmit={handleCloseShift} className="bg-white dark:bg-[#1E293B] rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-heading font-black text-lg">Close Shift & Reconcile Till</h3>
              <button type="button" onClick={() => setCloseModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <div className="bg-slate-50 dark:bg-slate-900 rounded-2xl p-4 text-xs space-y-1">
              <div className="flex justify-between"><span>Orders Rung</span><strong>{session.ordersCount}</strong></div>
              <div className="flex justify-between"><span>Cash Sales</span><strong>{formatPKR((session.cashSalesPaisa || 0) / 100)}</strong></div>
              <div className="flex justify-between"><span>Expected Till Cash</span><strong className="text-[#DC2626]">{formatPKR((session.expectedCashPaisa || 0) / 100)}</strong></div>
            </div>
            <input
              type="number"
              required
              min={0}
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
              placeholder="Actual Counted Cash (PKR)"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-bold"
            />
            <button type="submit" className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-black text-sm">Finalize & Close Shift</button>
          </form>
        </div>
      )}

      {/* Printable POS Thermal Receipt */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-2xl max-w-sm w-full p-6 space-y-3 font-mono text-xs shadow-2xl">
            <div className="text-center border-b border-dashed border-slate-300 pb-3">
              <p className="font-black text-base">ASIA CAFE</p>
              <p>Delicious Food, Delivered Fresh!</p>
              <p className="mt-1 font-bold">Receipt #{receiptOrder.orderNumber}</p>
              <p>{receiptOrder.orderType?.toUpperCase()} {receiptOrder.tableNumber ? `• Table ${receiptOrder.tableNumber}` : ''}</p>
            </div>
            <div className="space-y-1 border-b border-dashed border-slate-300 pb-3">
              {(receiptOrder.orderItems || []).map((item, i) => (
                <div key={i} className="flex justify-between">
                  <span>{item.quantity}x {item.name} ({item.size})</span>
                  <span>{formatPKR(item.itemTotal)}</span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <div className="flex justify-between"><span>Subtotal</span><span>{formatPKR(receiptOrder.itemsPrice)}</span></div>
              <div className="flex justify-between"><span>Tax</span><span>{formatPKR(receiptOrder.taxPrice)}</span></div>
              <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-200">
                <span>TOTAL</span><span>{formatPKR(receiptOrder.totalPrice)}</span>
              </div>
              {receiptOrder.tenderedAmount > 0 && (
                <>
                  <div className="flex justify-between"><span>Tendered ({receiptOrder.paymentMethod})</span><span>{formatPKR(receiptOrder.tenderedAmount)}</span></div>
                  <div className="flex justify-between font-bold"><span>Change Due</span><span>{formatPKR(receiptOrder.changeDue)}</span></div>
                </>
              )}
            </div>
            <div className="flex gap-2 pt-2 no-print">
              <button type="button" onClick={() => window.print()} className="flex-1 bg-[#0F172A] text-white py-2.5 rounded-xl font-sans font-bold inline-flex items-center justify-center gap-1.5">
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
              <button type="button" onClick={() => setReceiptOrder(null)} className="px-4 py-2.5 rounded-xl bg-slate-200 font-sans font-bold">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PosTerminal;
