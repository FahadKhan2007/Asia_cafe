import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { UtensilsCrossed, Plus, Minus, Send, RefreshCw, ArrowLeft, CheckCircle2, Sparkles, Sun, Moon } from 'lucide-react';
import API from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPKR } from '../../utils/currency';

const WaiterPortal = () => {
  const { user } = useAuth();
  const { socket } = useSocket();
  const { toast } = useToast();
  const { isDark, toggleTheme } = useTheme();

  const [tables, setTables] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeOrders, setActiveOrders] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [cart, setCart] = useState([]);
  const [priority, setPriority] = useState('Normal');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const { data } = await API.get('/ops/waiter/overview');
      setTables(data.tables || []);
      setProducts(data.products || []);
      setActiveOrders(data.activeOrders || []);
      if (!selectedTable && data.tables?.length) {
        setSelectedTable(data.tables[0]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load Waiter Floor View');
    }
  }, [selectedTable, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadData();
    socket.on('table:updated', refresh);
    socket.on('order:updated', refresh);
    socket.on('order:new', refresh);
    return () => {
      socket.off('table:updated', refresh);
      socket.off('order:updated', refresh);
      socket.off('order:new', refresh);
    };
  }, [socket, loadData]);

  const addItem = (prod) => {
    const price = prod.discountPrice > 0 ? prod.discountPrice : prod.price;
    setCart((prev) => {
      const ex = prev.find((i) => i.product === prod._id);
      if (ex) return prev.map((i) => (i.product === prod._id ? { ...i, quantity: i.quantity + 1 } : i));
      return [...prev, { product: prod._id, name: prod.name, price, quantity: 1 }];
    });
  };

  const updateQty = (productId, delta) => {
    setCart((prev) =>
      prev.map((i) => (i.product === productId ? { ...i, quantity: i.quantity + delta } : i)).filter((i) => i.quantity > 0)
    );
  };

  const handleSendOrder = async () => {
    if (!selectedTable) return toast.error('Tap a dining table first');
    if (cart.length === 0) return toast.error('Add dishes to ring order');
    setSubmitting(true);
    try {
      const { data } = await API.post('/ops/waiter/orders', {
        tableId: selectedTable._id,
        orderItems: cart.map((c) => ({ product: c.product, quantity: c.quantity })),
        priority,
        notes
      });
      toast.success(`KOT #${data.order.orderNumber} sent to Kitchen for ${selectedTable.tableNumber}!`);
      setCart([]);
      setNotes('');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Waiter order failed');
    } finally {
      setSubmitting(false);
    }
  };

  const setTableState = async (tableId, status) => {
    try {
      await API.patch(`/pos/tables/${tableId}`, { status });
      toast.success(`Table marked ${status}`);
      loadData();
    } catch {
      toast.error('Failed to update table');
    }
  };

  const filteredProducts = products.filter(
    (p) => !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase())
  );

  const subtotal = cart.reduce((acc, i) => acc + i.price * i.quantity, 0);

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-white p-4 sm:p-6 space-y-5">
      <header className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/" className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-heading font-black text-lg flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-[#DC2626]" /> Waiter Mobile Ordering
            </h1>
            <p className="text-[11px] text-slate-500">Logged in as {user?.name} ({user?.role})</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light or Dark mode"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-[#F59E0B]"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={loadData}
            className="bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Floor
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Interactive Floor Selection + Active Dine-in Tickets */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
            <h2 className="font-bold text-sm">1. Tap Table on Floor Plan</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5">
              {tables.map((t) => {
                const isSelected = selectedTable?._id === t._id;
                const badgeColor =
                  t.status === 'occupied'
                    ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30'
                    : t.status === 'cleaning'
                    ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/20'
                    : 'border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/20';
                return (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => setSelectedTable(t)}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${badgeColor} ${
                      isSelected ? 'ring-2 ring-[#0F172A] dark:ring-[#F59E0B]' : ''
                    }`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-black text-sm">{t.tableNumber}</span>
                      <span className="text-[10px] font-bold uppercase">{t.status}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 truncate">{t.section} • {t.capacity}P</p>
                  </button>
                );
              })}
            </div>
            {selectedTable && (
              <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTableState(selectedTable._id, 'available')}
                  className="flex-1 bg-emerald-600 text-white py-1.5 rounded-lg text-[11px] font-bold"
                >
                  Mark Free
                </button>
                <button
                  type="button"
                  onClick={() => setTableState(selectedTable._id, 'cleaning')}
                  className="flex-1 bg-amber-500 text-[#0F172A] py-1.5 rounded-lg text-[11px] font-bold"
                >
                  Needs Cleaning
                </button>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2">
            <h3 className="font-bold text-xs uppercase text-slate-500">Live Dine-In Kitchen Tickets ({activeOrders.length})</h3>
            {activeOrders.slice(0, 6).map((o) => (
              <div key={o._id} className="flex justify-between items-center text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                <div>
                  <span className="font-black">{o.tableNumber || 'Dine-in'}</span> • #{o.orderNumber}
                </div>
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-[#F59E0B] font-bold text-[10px]">
                  {o.orderStatus}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Fast Item Picker */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
          <h2 className="font-bold text-sm">2. Quick Menu Selection</h2>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter dishes by name..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[540px] overflow-y-auto pr-1">
            {filteredProducts.slice(0, 36).map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => addItem(p)}
                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#DC2626] text-left flex items-center gap-2.5"
              >
                <img src={p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-xs truncate">{p.name}</p>
                  <p className="text-[11px] font-black text-[#DC2626] dark:text-[#F59E0B]">
                    {formatPKR(p.discountPrice > 0 ? p.discountPrice : p.price)}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Table KOT Pad */}
        <div className="bg-white dark:bg-[#1E293B] rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4 h-fit">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="font-black text-base">
              {selectedTable ? `Table ${selectedTable.tableNumber} KOT` : 'Select Table'}
            </h2>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800"
            >
              <option value="Normal">Normal</option>
              <option value="High">High Priority</option>
              <option value="VIP">VIP Rush</option>
            </select>
          </div>

          {cart.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-8">Tap dishes to compose table ticket</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {cart.map((item) => (
                <div key={item.product} className="flex justify-between items-center text-xs">
                  <span className="font-bold truncate pr-2">{item.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => updateQty(item.product, -1)} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center"><Minus className="w-3 h-3" /></button>
                    <span className="font-bold">{item.quantity}</span>
                    <button onClick={() => updateQty(item.product, 1)} className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 flex items-center justify-center"><Plus className="w-3 h-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Waiter cooking notes (e.g. No onions, serve starters first)"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
          />

          <div className="flex justify-between font-black text-sm pt-2 border-t border-slate-100 dark:border-slate-800">
            <span>Est. Subtotal (+Tax on KOT)</span>
            <span className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(subtotal)}</span>
          </div>

          <button
            type="button"
            disabled={submitting || !selectedTable || cart.length === 0}
            onClick={handleSendOrder}
            className="w-full bg-[#DC2626] hover:bg-red-700 disabled:opacity-50 text-white py-3 rounded-xl font-black text-xs inline-flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Transmitting...' : 'Send Ticket to Kitchen KDS'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WaiterPortal;
