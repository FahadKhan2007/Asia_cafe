import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bike, MapPin, Phone, CheckCircle2, RefreshCw, ArrowLeft, XCircle, Banknote, Navigation, Award, KeyRound, Sun, Moon } from 'lucide-react';
import API from '../../api/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPKR } from '../../utils/currency';

const DeliveryPortal = () => {
  const { socket } = useSocket();
  const { toast } = useToast();
  const { isDark, toggleTheme } = useTheme();
  const [deliveries, setDeliveries] = useState([]);
  const [available, setAvailable] = useState(true);
  const [codCollected, setCodCollected] = useState(0);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [otpInputs, setOtpInputs] = useState({});
  const [proofUrls, setProofUrls] = useState({});
  const [loading, setLoading] = useState(true);

  const loadDeliveries = useCallback(async () => {
    try {
      const { data } = await API.get('/staff/my-deliveries');
      setDeliveries(data.deliveries || []);
      if (data.riderAvailable !== undefined) setAvailable(data.riderAvailable);
      setCodCollected(data.codCollectedPKR || 0);
      setTotalEarnings(data.totalEarningsPKR || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load assigned deliveries');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDeliveries();
  }, [loadDeliveries]);

  useEffect(() => {
    if (!socket) return;
    socket.on('delivery:assigned', loadDeliveries);
    return () => socket.off('delivery:assigned', loadDeliveries);
  }, [socket, loadDeliveries]);

  const handleToggleAvailability = async () => {
    try {
      const { data } = await API.put('/staff/my-availability', { isAvailable: !available });
      setAvailable(data.isAvailable);
      toast.success(data.isAvailable ? 'You are now Online / Available for dispatch' : 'Status set to Offline');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to update availability');
    }
  };

  const handleShareGps = (deliveryId) => {
    if (!navigator?.geolocation) {
      toast.error('Geolocation is not supported by this browser/device');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await API.post(`/staff/deliveries/${deliveryId}/location`, {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
          toast.success('Live GPS location shared with customer!');
          loadDeliveries();
        } catch (err) {
          toast.error(err.response?.data?.message || 'Unable to push GPS telemetry');
        }
      },
      (geoErr) => {
        toast.error(geoErr.message || 'Location permission denied by browser');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleStatusUpdate = async (deliveryId, status) => {
    let proofNote = `Rider marked ${status}`;
    let otp = otpInputs[deliveryId] || '';
    const proofImageUrl = proofUrls[deliveryId] || '';

    if (status === 'Failed') {
      const reason = window.prompt('Reason delivery failed (e.g. Customer unreachable / Wrong address):');
      if (!reason) return;
      proofNote = reason;
    } else if (status === 'Delivered') {
      if (!otp.trim()) {
        toast.error('Enter the customer 4-digit Delivery OTP before confirming delivery');
        return;
      }
      proofNote = 'Delivered and verified with customer OTP';
    }

    try {
      await API.put(`/staff/deliveries/${deliveryId}/status`, { status, proofNote, otp, proofImageUrl });
      toast.success(`Delivery updated to ${status}`);
      loadDeliveries();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update delivery status');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] text-[#0F172A] dark:text-white p-4 sm:p-8 space-y-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#F59E0B] text-[#0F172A] flex items-center justify-center">
              <Bike className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-heading font-black text-2xl">Rider Delivery Portal</h1>
              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <Banknote className="w-3.5 h-3.5 text-emerald-600" />
                  COD Collected: <strong>{formatPKR(codCollected)}</strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-[#F59E0B]" />
                  Rider Earnings: <strong>{formatPKR(totalEarnings)}</strong>
                </span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleToggleAvailability}
              className={`px-4 py-2 rounded-xl text-xs font-black ${
                available ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {available ? '● Online for Dispatch' : '○ Offline'}
            </button>
            <Link to="/" className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle Light or Dark mode"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-[#F59E0B]"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button onClick={loadDeliveries} className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-bold inline-flex items-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
        ) : deliveries.length === 0 ? (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-10 text-center text-sm text-slate-500">
            No deliveries currently assigned.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {deliveries.map((d) => {
              const ord = d.order || {};
              const terminal = ['Delivered', 'Failed'].includes(d.status);
              return (
                <div
                  key={d._id}
                  className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-sm"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div>
                      <span className="font-mono font-black text-base text-[#DC2626]">
                        #{ord.orderNumber || 'ORDER'}
                      </span>
                      <p className="text-xs text-slate-500">Rider: {d.rider?.user?.name || 'Assigned'}</p>
                    </div>
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/50 text-[#D97706] dark:text-[#F59E0B]">
                      {d.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <p className="font-bold text-sm">{ord.customerInfo?.name}</p>
                    <p className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <Phone className="w-3.5 h-3.5 text-[#DC2626]" /> {ord.customerInfo?.phone}
                    </p>
                    <p className="flex items-start gap-1.5 text-slate-600 dark:text-slate-300">
                      <MapPin className="w-3.5 h-3.5 text-[#F59E0B] shrink-0 mt-0.5" />
                      <span>
                        {ord.shippingAddress?.address}, {ord.shippingAddress?.area}, {ord.shippingAddress?.city}
                      </span>
                    </p>
                    <p className="font-black text-sm pt-1">
                      Collect: {ord.isPaid ? 'PAID ONLINE' : `${formatPKR(ord.totalPrice)} (COD)`}
                    </p>
                    {!terminal && (
                      <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-700">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleShareGps(d._id)}
                            className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <Navigation className="w-3 h-3" /> Share Real GPS
                          </button>
                          {d.currentLocation?.lat && (
                            <span className="text-[11px] text-emerald-600 font-bold self-center">
                              GPS Sent ({Number(d.currentLocation.lat).toFixed(4)}, {Number(d.currentLocation.lng).toFixed(4)})
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            value={otpInputs[d._id] || ''}
                            onChange={(e) => setOtpInputs((p) => ({ ...p, [d._id]: e.target.value }))}
                            placeholder="Customer 4-digit OTP *"
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono"
                          />
                          <input
                            type="url"
                            value={proofUrls[d._id] || ''}
                            onChange={(e) => setProofUrls((p) => ({ ...p, [d._id]: e.target.value }))}
                            placeholder="Proof photo URL (optional)"
                            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                    {['Picked Up', 'Arrived', 'Delivered', 'Failed'].map((st) => (
                      <button
                        key={st}
                        disabled={terminal}
                        onClick={() => handleStatusUpdate(d._id, st)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-black transition-all disabled:opacity-40 ${
                          st === 'Delivered'
                            ? 'bg-emerald-600 text-white'
                            : st === 'Failed'
                            ? 'bg-red-100 text-[#DC2626]'
                            : 'bg-slate-100 dark:bg-slate-800 hover:bg-[#F59E0B] hover:text-[#0F172A]'
                        }`}
                      >
                        {st === 'Delivered' && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                        {st === 'Failed' && <XCircle className="w-3 h-3 inline mr-1" />}
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default DeliveryPortal;
