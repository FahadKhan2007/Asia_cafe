import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Clock, Radio, KeyRound } from 'lucide-react';
import API from '../api/api';
import OrderTimeline from '../components/ui/OrderTimeline';
import LiveDeliveryMap from '../components/ui/LiveDeliveryMap';
import { useSocket } from '../context/SocketContext';
import { useAuth } from '../context/AuthContext';
import { formatPKR } from '../utils/currency';

const SAMPLE_ORDERS = ['AC-39182', 'AC-10294', 'AC-55410'];

const OrderTracking = () => {
  const { orderNumber: routeOrderNum } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, connected } = useSocket();

  const [query, setQuery] = useState(routeOrderNum || '');
  const [order, setOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      API.get('/orders/myorders')
        .then((res) => setMyOrders((res.data?.orders || []).slice(0, 4)))
        .catch(() => {});
    }
  }, [user?._id]);

  const fetchTrackOrder = async (num) => {
    if (!num?.trim()) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await API.get(`/orders/track/${encodeURIComponent(num.trim())}`);
      setOrder(data.order);
    } catch (err) {
      setOrder(null);
      setError(err.response?.data?.message || 'Order not found. Check your order number (e.g. AC-39182).');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeOrderNum) {
      setQuery(routeOrderNum);
      fetchTrackOrder(routeOrderNum);
    }
  }, [routeOrderNum]);

  // Real-time Socket.IO room subscription for this orderNumber
  useEffect(() => {
    const activeNum = order?.orderNumber;
    if (!socket || !activeNum) return;

    socket.emit('track:join', {
      orderNumber: activeNum,
      trackingToken: searchParams.get('token') || ''
    });

    const handleUpdate = (payload) => {
      if (payload?.orderNumber?.toUpperCase() === activeNum.toUpperCase()) {
        setOrder((prev) =>
          prev
            ? {
              ...prev,
              orderStatus: payload.orderStatus || prev.orderStatus,
              statusTimeline: payload.statusTimeline || prev.statusTimeline
            }
            : prev
        );
      }
    };

    const handleLocation = (loc) => {
      if (loc?.orderNumber?.toUpperCase() === activeNum.toUpperCase()) {
        setOrder((prev) =>
          prev
            ? {
              ...prev,
              deliveryTracking: {
                ...(prev.deliveryTracking || {}),
                currentLocation: { lat: loc.lat, lng: loc.lng, updatedAt: loc.updatedAt }
              }
            }
            : prev
        );
      }
    };

    socket.on('order:updated', handleUpdate);
    socket.on('delivery:location', handleLocation);
    return () => {
      socket.emit('track:leave', activeNum);
      socket.off('order:updated', handleUpdate);
      socket.off('delivery:location', handleLocation);
    };
  }, [socket, order?.orderNumber]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/track-order/${query.trim().toUpperCase()}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-bold px-3 py-1 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700">
            <Radio className={`w-3.5 h-3.5 ${connected ? 'text-emerald-500 animate-pulse' : 'text-slate-400'}`} />
            <span>{connected ? 'Live Socket.IO Kitchen Sync Active' : 'Real-Time Order Tracker'}</span>
          </div>
          <h1 className="font-heading font-black text-3xl text-[#0F172A] dark:text-white">
            Track Your Order Live
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>Quick Sample Orders:</span>
            {SAMPLE_ORDERS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => navigate(`/track-order/${num}`)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 font-mono font-bold text-[#DC2626] dark:text-[#F59E0B] hover:border-[#DC2626] transition-colors"
              >
                {num}
              </button>
            ))}
          </div>
          {myOrders.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span>Your Recent Orders:</span>
              {myOrders.map((mo) => (
                <button
                  key={mo._id}
                  type="button"
                  onClick={() => navigate(`/track-order/${mo.orderNumber}`)}
                  className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 font-mono font-bold text-[#DC2626] dark:text-[#F59E0B]"
                >
                  {mo.orderNumber} ({mo.orderStatus})
                </button>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 max-w-lg mx-auto">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter Order # (e.g. AC-39182)"
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-sm uppercase font-bold"
            />
          </div>
          <button type="submit" className="bg-[#DC2626] hover:bg-[#B91C1C] text-white px-6 py-3 rounded-xl font-black text-xs">
            Track
          </button>
        </form>

        {loading && (
          <div className="bg-white dark:bg-[#1E293B] rounded-3xl p-10 text-center text-sm">Loading live status...</div>
        )}

        {error && (
          <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-2xl p-6 text-center text-sm font-bold text-[#DC2626]">
            {error}
          </div>
        )}

        {order && (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
              <div>
                <p className="text-xs font-bold text-slate-500">Order Reference</p>
                <h2 className="font-heading font-black text-2xl text-[#DC2626]">{order.orderNumber}</h2>
              </div>
              <div className="text-right">
                <span className="inline-flex items-center gap-1.5 bg-[#F59E0B] text-[#0F172A] px-3 py-1 rounded-full text-xs font-black">
                  <Clock className="w-3.5 h-3.5" /> {order.orderStatus}
                </span>
                {order.totalPrice !== undefined && (
                  <p className="text-sm font-black mt-1">{formatPKR(order.totalPrice)}</p>
                )}
              </div>
            </div>

            <OrderTimeline
              currentStatus={order.orderStatus}
              orderType={order.orderType || 'delivery'}
              timeline={order.statusTimeline || []}
            />

            {order.deliveryTracking?.deliveryOtp && (
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <KeyRound className="w-5 h-5 text-[#F59E0B]" />
                  <div>
                    <p className="font-black text-[#0F172A] dark:text-white">Customer Delivery Verification OTP</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Share this 4-digit PIN with your rider only when handing over the order.
                    </p>
                  </div>
                </div>
                <span className="font-mono font-black text-2xl tracking-widest text-[#DC2626] dark:text-[#F59E0B]">
                  {order.deliveryTracking.deliveryOtp}
                </span>
              </div>
            )}

            {order.orderType === 'delivery' && (
              <LiveDeliveryMap
                location={order.deliveryTracking?.currentLocation}
                destinationText={`${order.shippingAddress?.area || ''}, ${order.shippingAddress?.city || ''}`}
              />
            )}

            <div className="bg-slate-50 dark:bg-slate-900 rounded-2xl p-4 space-y-2 border border-slate-200 dark:border-slate-700">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">Order Items</h3>
              {order.orderItems?.map((i, idx) => (
                <div key={idx} className="flex justify-between text-xs font-semibold">
                  <span>
                    {i.quantity}x {i.name} ({i.size})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OrderTracking;
