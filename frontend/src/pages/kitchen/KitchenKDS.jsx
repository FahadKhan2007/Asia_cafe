import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ChefHat,
  Volume2,
  VolumeX,
  RefreshCw,
  Clock,
  Radio,
  ArrowLeft,
  AlertTriangle,
  Flame,
  Sun,
  Moon
} from 'lucide-react';
import API from '../../api/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';

const KITCHEN_STATIONS = [
  'All',
  'Burger Station',
  'Pizza Station',
  'Fried Chicken Station',
  'BBQ Station',
  'Drinks Station',
  'Desserts Station',
  'General Preparation Station'
];

const playChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1108, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // ignore before interaction
  }
};

const getElapsedSeconds = (isoDate, nowMs) =>
  Math.max(0, Math.floor((nowMs - new Date(isoDate).getTime()) / 1000));

const formatElapsed = (sec) => {
  const mins = Math.floor(sec / 60);
  const secs = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const KitchenKDS = () => {
  const { socket, connected } = useSocket();
  const { toast } = useToast();
  const { isDark, toggleTheme } = useTheme();

  const [orders, setOrders] = useState([]);
  const [workload, setWorkload] = useState([]);
  const [balanceNote, setBalanceNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [station, setStation] = useState('All');
  const [nowMs, setNowMs] = useState(Date.now());
  const [wasteModalOpen, setWasteModalOpen] = useState(false);
  const [wasteForm, setWasteForm] = useState({ itemName: '', quantity: 1, reason: 'Overcooked', station: 'Burger' });

  const fetchOrders = useCallback(async () => {
    try {
      const [ordRes, queueRes] = await Promise.all([
        API.get('/orders?limit=100'),
        API.get('/ops/kitchen/queue').catch(() => ({ data: null }))
      ]);
      const baseOrders = ordRes.data?.orders || [];
      const queueMap = new Map((queueRes?.data?.orders || []).map((q) => [q._id, q]));
      const merged = baseOrders
        .map((o) => {
          const q = queueMap.get(o._id);
          return q ? { ...o, priorityScore: q.priorityScore, stations: q.stations } : o;
        })
        .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0));
      setOrders(merged);
      setWorkload(queueRes?.data?.workload || []);
      setBalanceNote(queueRes?.data?.balancingRecommendation || '');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load kitchen queue');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handleReconnect = () => fetchOrders();
    const handleNew = (newOrder) => {
      if (soundEnabled) playChime();
      toast.info(`New KDS Ticket #${newOrder.orderNumber}!`);
      fetchOrders();
    };
    const handleUpdated = () => fetchOrders();

    socket.on('connect', handleReconnect);
    socket.on('order:new', handleNew);
    socket.on('order:updated', handleUpdated);
    socket.on('kitchen:item-updated', handleUpdated);
    return () => {
      socket.off('connect', handleReconnect);
      socket.off('order:new', handleNew);
      socket.off('order:updated', handleUpdated);
      socket.off('kitchen:item-updated', handleUpdated);
    };
  }, [socket, soundEnabled, fetchOrders, toast]);

  const updateOrder = async (orderId, payload) => {
    try {
      await API.put(`/orders/${orderId}/status`, payload);
      toast.success(`Ticket updated to ${payload.status}`);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update ticket');
    }
  };

  const updateItemPrepStatus = async (orderId, itemId, prepStatus) => {
    try {
      const { data } = await API.patch(`/ops/kitchen/orders/${orderId}/items/${itemId}/status`, {
        prepStatus
      });
      toast.success(
        data?.combinedReady
          ? `All stations ready! Combined Order #${data.order?.orderNumber} marked Ready.`
          : `Item marked ${prepStatus}`
      );
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update station item status');
    }
  };

  const handleLogWaste = async (e) => {
    e.preventDefault();
    try {
      await API.post('/ops/waste', wasteForm);
      toast.success('Kitchen prep waste recorded');
      setWasteModalOpen(false);
      setWasteForm({ itemName: '', quantity: 1, reason: 'Overcooked', station: 'Burger' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to log waste');
    }
  };

  const stationOrders = orders.filter((o) => {
    if (station === 'All') return true;
    const itemStations = (o.orderItems || []).map((it) => it.kitchenStation || 'General Preparation Station');
    return itemStations.includes(station) || (o.stations || []).includes(station);
  });

  const activeQueue = stationOrders.filter((o) =>
    ['Order Placed', 'Placed', 'Order Confirmed', 'Confirmed', 'Preparing', 'Preparing Food'].includes(o.orderStatus)
  );
  const overdueCount = activeQueue.filter((o) => getElapsedSeconds(o.createdAt, nowMs) >= 900).length;
  const avgWaitMins =
    activeQueue.length > 0
      ? Math.round(activeQueue.reduce((sum, o) => sum + getElapsedSeconds(o.createdAt, nowMs), 0) / activeQueue.length / 60)
      : 0;
  const columns = [
    {
      id: 'new',
      title: 'New Orders',
      color: 'border-red-500 bg-red-50/70 dark:bg-red-950/20',
      badge: 'bg-[#DC2626] text-white',
      filter: (o) => ['Order Placed', 'Placed', 'Order Confirmed', 'Confirmed'].includes(o.orderStatus),
      actions: (o) => [
        { label: 'Accept & Prepare', status: 'Preparing', style: 'bg-[#DC2626] text-white' },
        { label: 'Reject', status: 'Rejected', style: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200' }
      ]
    },
    {
      id: 'preparing',
      title: 'Preparing',
      color: 'border-[#F59E0B] bg-amber-50/70 dark:bg-amber-950/20',
      badge: 'bg-[#F59E0B] text-[#0F172A]',
      filter: (o) => ['Preparing', 'Preparing Food'].includes(o.orderStatus),
      actions: (o) => [
        {
          label: o.orderType === 'pickup' ? 'Mark Ready for Pickup' : o.orderType === 'dine-in' ? 'Mark Ready' : 'Mark Ready / Dispatch',
          status: o.orderType === 'pickup' ? 'Ready for Pickup' : o.orderType === 'dine-in' ? 'Ready' : 'Out for Delivery',
          style: 'bg-emerald-600 text-white'
        }
      ]
    },
    {
      id: 'ready',
      title: 'Ready for Pickup',
      color: 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/20',
      badge: 'bg-emerald-600 text-white',
      filter: (o) => ['Ready for Pickup', 'Ready for Delivery', 'Ready'].includes(o.orderStatus),
      actions: (o) => [
        {
          label: o.orderType === 'pickup' ? 'Confirm Picked Up' : o.orderType === 'dine-in' ? 'Served / Complete' : 'Send Out for Delivery',
          status: o.orderType === 'pickup' ? 'Picked Up' : o.orderType === 'dine-in' ? 'Completed' : 'Out for Delivery',
          style: 'bg-[#0F172A] text-white'
        }
      ]
    },
    {
      id: 'dispatched',
      title: 'Dispatched',
      color: 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/20',
      badge: 'bg-sky-600 text-white',
      filter: (o) => ['Out for Delivery', 'Arriving'].includes(o.orderStatus),
      actions: () => [
        { label: 'Mark Delivered', status: 'Delivered', style: 'bg-emerald-600 text-white' }
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#0F172A] text-[#0F172A] dark:text-white p-4 sm:p-6 space-y-6">
      <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#DC2626] text-white flex items-center justify-center">
            <ChefHat className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-heading font-black text-xl sm:text-2xl">
              ASIA CAFE — Kitchen Display System (KDS)
            </h1>
            <p className="text-xs text-slate-500 flex items-center gap-2">
              <Radio className={`w-3.5 h-3.5 ${connected ? 'text-emerald-500 animate-pulse' : 'text-red-500'}`} />
              <span>{connected ? 'Live Socket.IO Sync Connected' : 'Offline — Auto-reconnecting...'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/" className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5">
            <ArrowLeft className="w-3.5 h-3.5" /> Storefront
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle Light or Dark mode"
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-[#F59E0B]"
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => setSoundEnabled((s) => !s)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
              soundEnabled
                ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0F172A]'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            {soundEnabled ? 'Chime On' : 'Muted'}
          </button>
          <button onClick={() => setWasteModalOpen(true)} className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
            Log Prep Waste
          </button>
          <button onClick={fetchOrders} className="px-3.5 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Station Tabs & Prep-Time SLA Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5">
          {KITCHEN_STATIONS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStation(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                station === st ? 'bg-[#DC2626] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {st === 'All' ? 'All 7 Kitchen Stations' : st}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 text-xs font-bold">
          <span>Active Queue: <strong className="text-[#DC2626]">{activeQueue.length}</strong></span>
          <span>Avg Wait: <strong className="text-[#F59E0B]">{avgWaitMins} min</strong></span>
          <span>Overdue (&gt;15m): <strong className={overdueCount > 0 ? 'text-[#DC2626] animate-pulse' : 'text-emerald-600'}>{overdueCount}</strong></span>
        </div>
      </div>

      {/* Station Workload Balancing Summary */}
      {workload.length > 0 && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {workload.map((w) => (
              <span
                key={w.station}
                className={`px-2.5 py-1 rounded-xl font-bold border ${
                  w.loadStatus === 'Overloaded'
                    ? 'bg-red-50 border-red-300 text-[#DC2626]'
                    : w.loadStatus === 'Busy'
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                }`}
              >
                {w.station}: {w.activeTickets} tickets ({w.loadStatus})
              </span>
            ))}
          </div>
          {balanceNote && <span className="font-bold text-slate-600 dark:text-slate-300">{balanceNote}</span>}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((c) => (
            <div key={c} className="h-96 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
          {columns.map((col) => {
            const colOrders = stationOrders.filter(col.filter);
            return (
              <div
                key={col.id}
                className={`rounded-2xl border-t-4 p-4 space-y-4 shadow-sm ${col.color} border border-slate-200 dark:border-slate-800`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-heading font-black text-base">{col.title}</h2>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black ${col.badge}`}>
                    {colOrders.length}
                  </span>
                </div>

                {colOrders.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-10">No tickets in {col.title}</p>
                ) : (
                  <div className="space-y-3">
                    {colOrders.map((order) => {
                      const elapsed = getElapsedSeconds(order.createdAt, nowMs);
                      const isOverdue = elapsed >= 900; // > 15 mins SLA warning
                      return (
                        <div
                          key={order._id}
                          className={`bg-white dark:bg-[#1E293B] border rounded-xl p-4 space-y-3 shadow-sm ${
                            isOverdue ? 'border-[#DC2626] ring-2 ring-[#DC2626]/25' : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-black text-sm text-[#DC2626]">#{order.orderNumber}</span>
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                {order.fulfillmentType || order.orderType}
                              </span>
                              {order.priority && order.priority !== 'Normal' && (
                                <span className="inline-flex items-center gap-0.5 bg-[#DC2626] text-white text-[10px] font-black px-2 py-0.5 rounded">
                                  <Flame className="w-3 h-3" /> {order.priority}
                                </span>
                              )}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-xs font-black ${
                                isOverdue ? 'text-[#DC2626] animate-pulse' : 'text-[#D97706] dark:text-[#F59E0B]'
                              }`}
                            >
                              {isOverdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                              {formatElapsed(elapsed)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold">
                              {order.customerInfo?.name} •{' '}
                              {order.orderType === 'pickup'
                                ? order.pickupTime
                                : order.orderType === 'dine-in'
                                ? `Table ${order.tableNumber || 'Counter'}`
                                : order.deliveryZone || order.shippingAddress?.area}
                            </span>
                            <select
                              value={order.priority || 'Normal'}
                              onChange={(e) =>
                                updateOrder(order._id, {
                                  status: order.orderStatus,
                                  priority: e.target.value,
                                  note: `Priority changed to ${e.target.value}`
                                })
                              }
                              className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-[10px] font-bold"
                            >
                              <option value="Normal">Normal</option>
                              <option value="High">High</option>
                              <option value="VIP">VIP</option>
                            </select>
                          </div>

                          {order.stationSummary && (
                            <div className="space-y-1 text-[10px]">
                              <div className="flex justify-between font-bold text-slate-500">
                                <span>Station Combine Progress</span>
                                <span className={order.stationSummary.allReady ? 'text-emerald-600 font-black' : ''}>
                                  {order.stationSummary.readyItems}/{order.stationSummary.totalItems} Ready
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 transition-all"
                                  style={{
                                    width: `${Math.round(
                                      ((order.stationSummary.readyItems || 0) /
                                        Math.max(1, order.stationSummary.totalItems || 1)) *
                                        100
                                    )}%`
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="space-y-2 border-t border-slate-100 dark:border-slate-700 pt-2">
                            {(order.orderItems || [])
                              .filter((it) => station === 'All' || (it.kitchenStation || 'General Preparation Station') === station)
                              .map((item, idx) => {
                                const prep = item.prepStatus || 'Pending';
                                const pillCls =
                                  prep === 'Ready'
                                    ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                    : prep === 'Preparing'
                                    ? 'bg-amber-100 text-amber-800 border-amber-300'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
                                return (
                                  <div key={item._id || idx} className="text-xs p-2 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1">
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <p className="font-black">
                                          {item.quantity}x {item.name}{' '}
                                          <span className="font-semibold text-slate-500">({item.size})</span>
                                        </p>
                                        <span className="text-[10px] font-bold text-slate-400">
                                          {item.kitchenStation || 'General Preparation Station'}
                                        </span>
                                      </div>
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 ${pillCls}`}>
                                        {prep}
                                      </span>
                                    </div>
                                    {(item.spiceChoice || item.drinkChoice || item.addOns?.length > 0) && (
                                      <p className="text-[11px] text-[#DC2626] dark:text-[#F59E0B] font-semibold">
                                        {[
                                          item.spiceChoice && `Spice: ${item.spiceChoice}`,
                                          item.drinkChoice && `Drink: ${item.drinkChoice}`,
                                          item.addOns?.length > 0 && `+ ${item.addOns.map((a) => a.name).join(', ')}`
                                        ]
                                          .filter(Boolean)
                                          .join(' • ')}
                                      </p>
                                    )}
                                    {item.removedIngredients?.length > 0 && (
                                      <p className="text-[11px] text-amber-600">Remove: {item.removedIngredients.join(', ')}</p>
                                    )}
                                    {item.specialInstructions && (
                                      <p className="text-[11px] bg-yellow-50 dark:bg-yellow-950/30 text-yellow-800 dark:text-yellow-300 px-2 py-1 rounded mt-1">
                                        Note: {item.specialInstructions}
                                      </p>
                                    )}
                                    {item._id && prep !== 'Ready' && !['Completed', 'Delivered', 'Picked Up', 'Cancelled', 'Rejected'].includes(order.orderStatus) && (
                                      <div className="flex gap-1.5 pt-1">
                                        {prep === 'Pending' && (
                                          <button
                                            type="button"
                                            onClick={() => updateItemPrepStatus(order._id, item._id, 'Preparing')}
                                            className="px-2.5 py-1 rounded-lg bg-[#F59E0B] text-[#0F172A] text-[10px] font-black"
                                          >
                                            Start Prep
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => updateItemPrepStatus(order._id, item._id, 'Ready')}
                                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-black"
                                        >
                                          Mark Ready
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                          </div>

                          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                            {col.actions(order).map((act, idx) => (
                              <button
                                key={act.status}
                                onClick={() => updateOrder(order._id, { status: act.status, note: `KDS Bump (${station}): ${act.status}` })}
                                className={`flex-1 py-2 px-3 rounded-lg text-[11px] font-black transition-opacity hover:opacity-90 ${act.style}`}
                              >
                                {idx === 0 ? `Bump: ${act.label}` : act.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {wasteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleLogWaste}
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl max-w-md w-full p-6 space-y-4"
          >
            <h2 className="font-heading font-black text-lg">Log Kitchen Prep Waste</h2>
            <input
              type="text"
              required
              value={wasteForm.itemName}
              onChange={(e) => setWasteForm((f) => ({ ...f, itemName: e.target.value }))}
              placeholder="Dish or Ingredient (e.g. Zinger Fillet)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={wasteForm.quantity}
                onChange={(e) => setWasteForm((f) => ({ ...f, quantity: e.target.value }))}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              />
              <select
                value={wasteForm.reason}
                onChange={(e) => setWasteForm((f) => ({ ...f, reason: e.target.value }))}
                className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <option value="Overcooked">Overcooked</option>
                <option value="Dropped">Dropped</option>
                <option value="Prep Trim">Prep Trim</option>
                <option value="Spoilage">Spoilage</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWasteModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#DC2626] text-white text-xs font-black">
                Record Waste
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default KitchenKDS;
