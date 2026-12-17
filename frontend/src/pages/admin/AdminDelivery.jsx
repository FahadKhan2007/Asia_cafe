import React, { useState, useEffect } from 'react';
import { Truck, MapPin, Plus, Trash2, UserCheck } from 'lucide-react';
import API from '../../api/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminDelivery = () => {
  const { refreshSettings } = useCart();
  const { toast } = useToast();

  const [zones, setZones] = useState([]);
  const [orders, setOrders] = useState([]);
  const [riders, setRiders] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [riderAnalytics, setRiderAnalytics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newZone, setNewZone] = useState({ name: '', area: '', fee: 150, minOrder: 500, estimatedTime: '30 mins', isActive: true });

  const loadData = async () => {
    setLoading(true);
    try {
      const [setRes, ordRes, stfRes, delRes, anaRes] = await Promise.all([
        API.get('/settings'),
        API.get('/orders?limit=60'),
        API.get('/staff?role=delivery_staff'),
        API.get('/staff/my-deliveries'),
        API.get('/staff/rider-analytics')
      ]);
      setZones(setRes.data?.settings?.deliveryZones || []);
      setOrders((ordRes.data?.orders || []).filter((o) => o.orderType !== 'pickup' && !['Delivered', 'Cancelled', 'Rejected'].includes(o.orderStatus)));
      setRiders(stfRes.data?.staff || []);
      setDeliveries(delRes.data?.deliveries || []);
      setRiderAnalytics(anaRes.data?.riders || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load delivery operations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveZones = async (updatedZones) => {
    try {
      await API.put('/settings', { deliveryZones: updatedZones });
      setZones(updatedZones);
      refreshSettings();
      toast.success('Delivery zones updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save zones');
    }
  };

  const handleAddZone = (e) => {
    e.preventDefault();
    if (!newZone.name || !newZone.area) return;
    saveZones([...zones, newZone]);
    setNewZone({ name: '', area: '', fee: 150, minOrder: 500, estimatedTime: '30 mins', isActive: true });
  };

  const handleAssignRider = async (orderId, staffId) => {
    if (!staffId) return;
    try {
      await API.post('/staff/assign-delivery', { orderId, staffId });
      toast.success('Rider assigned & notified!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not assign rider');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <Truck className="w-6 h-6 text-[#DC2626]" /> Delivery Zones & Rider Dispatch
        </h1>
        <p className="text-xs text-slate-500">Configure PKR delivery charges per zone and assign riders to active orders</p>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Delivery Zones Manager */}
          <div className="lg:col-span-6 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
            <h2 className="font-heading font-bold text-lg flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#F59E0B]" /> Configured Zones ({zones.length})
            </h2>

            <div className="space-y-2.5">
              {zones.map((z, idx) => (
                <div
                  key={`${z.name}-${idx}`}
                  className="flex items-center justify-between bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                >
                  <div>
                    <p className="font-bold">{z.name}</p>
                    <p className="text-slate-500">
                      {z.area} • {z.estimatedTime} • Min: {formatPKR(z.minOrder)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-black text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(z.fee)}</span>
                    <button
                      onClick={() => saveZones(zones.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddZone} className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
              <p className="text-xs font-bold">Add New Delivery Zone</p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Zone Name (e.g. Bahria Town)"
                  value={newZone.name}
                  onChange={(e) => setNewZone({ ...newZone, name: e.target.value })}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Coverage Area"
                  value={newZone.area}
                  onChange={(e) => setNewZone({ ...newZone, area: e.target.value })}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Fee (PKR)"
                  value={newZone.fee}
                  onChange={(e) => setNewZone({ ...newZone, fee: Number(e.target.value) })}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Min Order (PKR)"
                  value={newZone.minOrder}
                  onChange={(e) => setNewZone({ ...newZone, minOrder: Number(e.target.value) })}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <button type="submit" className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
                <Plus className="w-4 h-4" /> Add Zone
              </button>
            </form>
          </div>

          {/* Dispatch Orders to Riders */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#DC2626]" /> Assign Rider to Active Orders ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <p className="text-xs text-slate-500">All delivery orders are completed or assigned.</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((o) => (
                    <div
                      key={o._id}
                      className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs"
                    >
                      <div>
                        <p className="font-mono font-black text-[#DC2626]">#{o.orderNumber} ({o.orderStatus})</p>
                        <p>{o.customerInfo?.name} • {o.shippingAddress?.area || o.deliveryZone}</p>
                      </div>
                      <select
                        defaultValue=""
                        onChange={(e) => handleAssignRider(o._id, e.target.value)}
                        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 font-bold"
                      >
                        <option value="">Assign Rider...</option>
                        {riders.map((r) => (
                          <option key={r._id} value={r._id}>
                            {r.user?.name} ({r.vehicleNumber || r.vehicleType})
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
              <h3 className="font-bold text-sm">Recent Rider Dispatches ({deliveries.length})</h3>
              <div className="space-y-2 text-xs">
                {deliveries.slice(0, 6).map((d) => (
                  <div key={d._id} className="flex justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span>
                      #{d.order?.orderNumber} → {d.rider?.user?.name}
                      {d.currentLocation?.lat ? ' 📍 GPS Live' : ''}
                    </span>
                    <span className="font-bold text-[#F59E0B]">{d.status}</span>
                  </div>
                ))}
              </div>
            </div>

            {riderAnalytics.length > 0 && (
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
                <h3 className="font-bold text-sm">Rider Earnings & Performance</h3>
                <div className="space-y-2 text-xs">
                  {riderAnalytics.map((r) => (
                    <div key={r.riderId} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                      <div>
                        <p className="font-bold">{r.riderName}</p>
                        <p className="text-[11px] text-slate-500">
                          {r.delivered}/{r.totalAssigned} delivered • {r.avgMinutes ? `${r.avgMinutes}m avg` : 'No timing yet'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-emerald-600">{formatPKR(r.earningsPKR)} earned</p>
                        <p className="text-[11px] text-slate-500">COD: {formatPKR(r.codCollectedPKR)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDelivery;
