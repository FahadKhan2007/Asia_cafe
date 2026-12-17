import React, { useState, useEffect } from 'react';
import { TicketPercent, Plus, Trash2, X } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminCoupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    discountType: 'percentage',
    discountAmount: 20,
    minOrderAmount: 1000,
    maxDiscountAmount: 1000,
    usageLimit: 500,
    perCustomerLimit: 1,
    description: '',
    expiryDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    isActive: true
  });
  const { toast } = useToast();

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/coupons');
      setCoupons(data.coupons || []);
    } catch {
      toast.error('Failed to load coupons');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await API.post('/coupons', form);
      setModalOpen(false);
      setForm({
        code: '',
        discountType: 'percentage',
        discountAmount: 20,
        minOrderAmount: 1000,
        maxDiscountAmount: 1000,
        usageLimit: 500,
        perCustomerLimit: 1,
        description: '',
        expiryDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        isActive: true
      });
      toast.success('Coupon created!');
      loadCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create coupon');
    }
  };

  const handleToggle = async (c) => {
    try {
      await API.put(`/coupons/${c._id}`, { isActive: !c.isActive });
      loadCoupons();
    } catch {
      toast.error('Toggle failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      await API.delete(`/coupons/${id}`);
      toast.info('Coupon deleted');
      loadCoupons();
    } catch {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <TicketPercent className="w-6 h-6 text-[#DC2626]" /> Discount Coupons ({coupons.length})
          </h1>
          <p className="text-xs text-slate-500">Percentage, Fixed PKR & Free Delivery promotions with usage limits</p>
        </div>
        <button onClick={() => setModalOpen(true)} className="bg-[#DC2626] text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Create Coupon
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
              <tr>
                <th className="p-4">Code</th>
                <th className="p-4">Discount</th>
                <th className="p-4">Min Order</th>
                <th className="p-4">Usage</th>
                <th className="p-4">Expiry</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {coupons.map((c) => (
                <tr key={c._id}>
                  <td className="p-4 font-mono font-black text-[#DC2626]">{c.code}</td>
                  <td className="p-4 font-bold">
                    {c.discountType === 'percentage'
                      ? `${c.discountAmount}% (Max ${formatPKR(c.maxDiscountAmount)})`
                      : c.discountType === 'free_delivery'
                      ? 'FREE DELIVERY'
                      : formatPKR(c.discountAmount)}
                  </td>
                  <td className="p-4">{formatPKR(c.minOrderAmount)}</td>
                  <td className="p-4">{c.usedCount || 0} / {c.usageLimit || '∞'}</td>
                  <td className="p-4">{c.expiryDate ? new Date(c.expiryDate).toLocaleDateString() : '—'}</td>
                  <td className="p-4">
                    <button onClick={() => handleToggle(c)} className={`px-2.5 py-0.5 rounded-full font-bold ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-[#DC2626]'}`}>
                      {c.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="p-4 text-right">
                    <button onClick={() => handleDelete(c._id)} className="text-slate-400 hover:text-[#DC2626]">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 max-w-md w-full space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h2 className="font-heading font-black text-lg">Create Promo Coupon</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <input type="text" required placeholder="COUPON CODE (e.g. EID30)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 font-mono uppercase font-bold" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (PKR)</option>
                <option value="free_delivery">Free Delivery</option>
              </select>
              <input type="number" required placeholder="Discount Value" value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: Number(e.target.value) })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
              <input type="number" placeholder="Min Order (PKR)" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
              <input type="number" placeholder="Usage Limit" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: Number(e.target.value) })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
            </div>
            <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
            <input type="text" placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
            <button type="submit" className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-bold">Create Coupon</button>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminCoupons;
