import React, { useState, useEffect, useCallback } from 'react';
import { Users, Send, ShoppingCart, Gift, Sparkles } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminCrm = () => {
  const { toast } = useToast();
  const [segmentsSummary, setSegmentsSummary] = useState({ VIP: 0, Frequent: 0, 'At-Risk': 0, New: 0 });
  const [customers, setCustomers] = useState([]);
  const [abandonedCarts, setAbandonedCarts] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [giftCards, setGiftCards] = useState([]);
  const [segmentFilter, setSegmentFilter] = useState('all');
  const [form, setForm] = useState({
    name: '',
    type: 'promotional',
    segment: 'all',
    channel: 'multi',
    subject: '',
    message: '',
    promoCode: ''
  });

  const loadCRM = useCallback(async () => {
    try {
      const [segRes, cartRes, campRes, gcRes] = await Promise.all([
        API.get('/crm/segments'),
        API.get('/crm/abandoned-carts?minMinutes=1'),
        API.get('/crm/campaigns'),
        API.get('/crm/gift-cards')
      ]);
      setSegmentsSummary(segRes.data?.summary || {});
      setCustomers(segRes.data?.customers || []);
      setAbandonedCarts(cartRes.data?.abandonedCarts || []);
      setCampaigns(campRes.data?.campaigns || []);
      setGiftCards(gcRes.data?.giftCards || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load CRM data');
    }
  }, [toast]);

  useEffect(() => {
    loadCRM();
  }, [loadCRM]);

  const handleCreateAndSend = async (e) => {
    e.preventDefault();
    try {
      const created = await API.post('/crm/campaigns', form);
      const sent = await API.post(`/crm/campaigns/${created.data.campaign._id}/send`);
      toast.success(`Campaign dispatched to ${sent.data.campaign.stats.targetedCount} customer(s)!`);
      setForm({ name: '', type: 'promotional', segment: 'all', channel: 'multi', subject: '', message: '', promoCode: '' });
      loadCRM();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Campaign dispatch failed');
    }
  };

  const handleRemindCart = async (userId) => {
    try {
      await API.post(`/crm/abandoned-carts/${userId}/remind`);
      toast.success('Abandoned cart reminder sent!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reminder skipped (opted out or empty)');
    }
  };

  const visibleCustomers = customers.filter((c) => segmentFilter === 'all' || c.segment === segmentFilter);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-[#DC2626]" /> Advanced CRM, Segmentation & Marketing
        </h1>
        <p className="text-xs text-slate-500">Customer LTV tiers, opt-out-compliant campaigns, abandoned cart recovery & digital gift cards</p>
      </div>

      {/* Segment Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {['VIP', 'Frequent', 'At-Risk', 'New'].map((seg) => (
          <button
            key={seg}
            type="button"
            onClick={() => setSegmentFilter(segmentFilter === seg ? 'all' : seg)}
            className={`text-left bg-white dark:bg-[#1E293B] border rounded-2xl p-5 transition-all ${
              segmentFilter === seg ? 'border-[#DC2626] ring-2 ring-[#DC2626]/20' : 'border-slate-200 dark:border-slate-700'
            }`}
          >
            <p className="text-xs font-bold uppercase text-slate-500">{seg} Customers</p>
            <p className="text-3xl font-black mt-1 text-[#0F172A] dark:text-white">{segmentsSummary[seg] || 0}</p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Campaign Builder */}
        <form onSubmit={handleCreateAndSend} className="lg:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3 h-fit">
          <h2 className="font-heading font-bold text-lg flex items-center gap-2">
            <Send className="w-4 h-4 text-[#DC2626]" /> Launch Marketing Campaign
          </h2>
          <input type="text" required placeholder="Campaign Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs" />
          <div className="grid grid-cols-3 gap-2 text-xs">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-2">
              <option value="promotional">Promotional</option>
              <option value="winback">Win-back</option>
              <option value="birthday">Birthday</option>
              <option value="abandoned_cart">Abandoned Cart</option>
            </select>
            <select value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-2">
              <option value="all">All Segments</option>
              <option value="VIP">VIP</option>
              <option value="Frequent">Frequent</option>
              <option value="At-Risk">At-Risk</option>
              <option value="New">New</option>
            </select>
            <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-2">
              <option value="multi">Multi-Channel</option>
              <option value="in_app">In-App</option>
              <option value="email">Email</option>
              <option value="sms">SMS</option>
            </select>
          </div>
          <input type="text" required placeholder="Subject Line" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs" />
          <textarea rows={3} required placeholder="Campaign Message..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs" />
          <input type="text" placeholder="Optional Coupon Code" value={form.promoCode} onChange={(e) => setForm({ ...form, promoCode: e.target.value.toUpperCase() })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs font-mono" />
          <button type="submit" className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-bold text-xs">
            Create & Dispatch Campaign
          </button>
        </form>

        {/* Customer LTV + Campaigns + Abandoned Carts */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
            <h2 className="font-heading font-bold text-lg flex items-center gap-2">
              <Users className="w-5 h-5 text-[#F59E0B]" /> Customer LTV & Segmentation ({visibleCustomers.length})
            </h2>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
                  <tr>
                    <th className="p-2.5">Customer</th>
                    <th className="p-2.5">Segment</th>
                    <th className="p-2.5">Orders</th>
                    <th className="p-2.5">Lifetime Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleCustomers.slice(0, 30).map((c) => (
                    <tr key={c._id}>
                      <td className="p-2.5">
                        <p className="font-bold">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{c.email}</p>
                      </td>
                      <td className="p-2.5 font-black">{c.segment}</td>
                      <td className="p-2.5">{c.orderCount}</td>
                      <td className="p-2.5 font-bold text-[#DC2626]">{formatPKR(c.lifetimeValuePKR)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-[#DC2626]" /> Abandoned Carts ({abandonedCarts.length})
              </h3>
              {abandonedCarts.length === 0 ? (
                <p className="text-xs text-slate-500">No abandoned carts pending.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {abandonedCarts.slice(0, 5).map((u) => (
                    <div key={u._id} className="flex items-center justify-between bg-slate-50 dark:bg-slate-900 p-2.5 rounded-xl">
                      <div>
                        <p className="font-bold">{u.name}</p>
                        <p className="text-[11px] text-slate-500">{u.savedCart?.length || 0} item(s)</p>
                      </div>
                      <button type="button" onClick={() => handleRemindCart(u._id)} className="bg-[#DC2626] text-white px-2.5 py-1 rounded-lg font-bold">
                        Remind
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#F59E0B]" /> Recent Campaigns & Gift Cards
              </h3>
              <div className="space-y-2 text-xs max-h-40 overflow-y-auto">
                {campaigns.slice(0, 4).map((cp) => (
                  <div key={cp._id} className="bg-slate-50 dark:bg-slate-900 p-2.5 rounded-xl">
                    <p className="font-bold">{cp.name} ({cp.segment})</p>
                    <p className="text-[11px] text-slate-500">
                      Targeted: {cp.stats?.targetedCount || 0} • Skipped Opt-out: {cp.stats?.skippedOptOutCount || 0}
                    </p>
                  </div>
                ))}
                <p className="text-[11px] text-slate-500 pt-1">Active Gift Cards Issued: <strong>{giftCards.length}</strong></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminCrm;
