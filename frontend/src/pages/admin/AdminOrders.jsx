import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Search, Eye, Download, Printer, XCircle } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const STATUS_LIST = [
  'Order Placed',
  'Order Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Arriving',
  'Delivered',
  'Picked Up',
  'Cancelled',
  'Rejected'
];

const AdminOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [search, setSearch] = useState('');
  const { toast } = useToast();

  const loadOrders = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/orders?limit=200');
      setOrders(data.orders || []);
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleStatusChange = async (orderId, nextStatus) => {
    let note = `Updated by Admin to ${nextStatus}`;
    if (nextStatus === 'Cancelled' || nextStatus === 'Rejected') {
      const reason = window.prompt(`Enter reason to mark order as ${nextStatus}:`);
      if (!reason) return;
      note = reason;
    }
    try {
      await API.put(`/orders/${orderId}/status`, { status: nextStatus, note });
      toast.success(`Order status updated to ${nextStatus}`);
      loadOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleCsvExport = async () => {
    try {
      const res = await API.get('/orders/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `orders-${Date.now()}.csv`);
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      toast.error('CSV export failed');
    }
  };

  const filtered = orders.filter((o) => {
    const matchStatus = statusFilter === 'all' || o.orderStatus === statusFilter;
    const matchPay = paymentFilter === 'all' || o.paymentMethod === paymentFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      o.orderNumber?.toLowerCase().includes(q) ||
      o.customerInfo?.name?.toLowerCase().includes(q) ||
      o.customerInfo?.phone?.toLowerCase().includes(q);
    return matchStatus && matchPay && matchQ;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-[#DC2626]" /> Order Management ({filtered.length})
          </h1>
          <p className="text-xs text-slate-500">Live status control, invoice printing & CSV reporting</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleCsvExport} className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={() => window.print()} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print List
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 no-print">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer name, phone..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-bold"
        >
          <option value="all">All Statuses</option>
          {STATUS_LIST.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-bold"
        >
          <option value="all">All Payments</option>
          <option value="Cash on Delivery">Cash on Delivery</option>
          <option value="Online Payment">Online Payment</option>
        </select>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
              <tr>
                <th className="p-3.5">Order #</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Type & Payment</th>
                <th className="p-3.5">Total PKR</th>
                <th className="p-3.5">Update Status</th>
                <th className="p-3.5 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((o) => (
                <tr key={o._id}>
                  <td className="p-3.5 font-mono font-black text-[#DC2626]">#{o.orderNumber}</td>
                  <td className="p-3.5">
                    <p className="font-bold">{o.customerInfo?.name}</p>
                    <p className="text-slate-500">{o.customerInfo?.phone}</p>
                  </td>
                  <td className="p-3.5">
                    <span className="uppercase font-bold text-[10px]">{o.orderType || 'delivery'}</span>
                    <span className="block text-slate-500">{o.paymentMethod}</span>
                  </td>
                  <td className="p-3.5 font-black">{formatPKR(o.totalPrice)}</td>
                  <td className="p-3.5">
                    <select
                      value={o.orderStatus}
                      onChange={(e) => handleStatusChange(o._id, e.target.value)}
                      className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 font-bold"
                    >
                      {STATUS_LIST.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    <Link to={`/orders/${o._id}`} className="inline-flex items-center gap-1 font-bold text-[#DC2626] hover:underline">
                      <Eye className="w-3.5 h-3.5" /> Invoice
                    </Link>
                    {!['Cancelled', 'Rejected', 'Delivered'].includes(o.orderStatus) && (
                      <button onClick={() => handleStatusChange(o._id, 'Rejected')} className="text-slate-400 hover:text-[#DC2626]" title="Reject Order">
                        <XCircle className="w-4 h-4 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminOrders;
