import React, { useState, useEffect, useCallback } from 'react';
import { Building2, Plus, BarChart3, Boxes } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPKR } from '../../utils/currency';

const AdminBranches = () => {
  const { toast } = useToast();
  const { isDark } = useTheme();
  const tooltipStyle = isDark
    ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC', borderRadius: '12px', fontSize: '12px' }
    : { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' };
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const [branches, setBranches] = useState([]);
  const [comparisons, setComparisons] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [branchInventory, setBranchInventory] = useState([]);
  const [form, setForm] = useState({
    name: '',
    code: '',
    city: 'Lahore',
    address: '',
    phone: '',
    franchiseOwnerName: 'ASIA CAFE Central',
    subscriptionPlan: 'Enterprise'
  });

  const loadBranches = useCallback(async () => {
    try {
      const [brRes, cmpRes] = await Promise.all([
        API.get('/branches'),
        API.get('/branches/analytics/comparison')
      ]);
      const list = brRes.data?.branches || [];
      setBranches(list);
      setComparisons(cmpRes.data?.comparisons || []);
      if (list.length > 0 && !selectedBranchId) setSelectedBranchId(list[0]._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load branches');
    }
  }, [selectedBranchId, toast]);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  useEffect(() => {
    if (!selectedBranchId) return;
    API.get(`/branches/${selectedBranchId}/inventory`)
      .then((res) => setBranchInventory(res.data?.inventory || []))
      .catch(() => {});
  }, [selectedBranchId]);

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    try {
      await API.post('/branches', form);
      setForm({ name: '', code: '', city: 'Lahore', address: '', phone: '', franchiseOwnerName: 'ASIA CAFE Central', subscriptionPlan: 'Enterprise' });
      toast.success('Branch / Franchise location created!');
      loadBranches();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create branch');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <Building2 className="w-6 h-6 text-[#DC2626]" /> Multi-Branch & Franchise Management
        </h1>
        <p className="text-xs text-slate-500">Manage restaurant branches, franchise plans, branch-specific stock & revenue comparison</p>
      </div>

      {comparisons.length > 0 && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
          <h2 className="font-heading font-bold text-lg flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#F59E0B]" /> Branch Performance Comparison (PKR)
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisons}>
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatPKR(val)} />
                <Bar dataKey="totalRevenuePKR" name="Revenue (PKR)" fill="#DC2626" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreateBranch} className="lg:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3 h-fit">
          <h2 className="font-heading font-bold text-lg flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#DC2626]" /> Add Branch / Franchise
          </h2>
          <input type="text" required placeholder="Branch Name (e.g. DHA Phase 6)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" required placeholder="Code (e.g. LHR-DHA6)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-mono" />
            <input type="text" required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
          </div>
          <input type="text" required placeholder="Full Street Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" placeholder="Franchise Owner" value={form.franchiseOwnerName} onChange={(e) => setForm({ ...form, franchiseOwnerName: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
            <select value={form.subscriptionPlan} onChange={(e) => setForm({ ...form, subscriptionPlan: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs">
              <option value="Starter">Starter Plan</option>
              <option value="Pro">Pro Plan</option>
              <option value="Enterprise">Enterprise Plan</option>
            </select>
          </div>
          <button type="submit" className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-bold text-xs">Create Branch</button>
        </form>

        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
            <h2 className="font-heading font-bold text-lg">Active Branches ({branches.length})</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {branches.map((b) => (
                <button
                  key={b._id}
                  type="button"
                  onClick={() => setSelectedBranchId(b._id)}
                  className={`text-left p-4 rounded-2xl border transition-all ${
                    selectedBranchId === b._id ? 'border-[#DC2626] bg-red-50/40 dark:bg-red-950/20' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-[11px] font-black text-[#DC2626]">{b.code}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">{b.subscriptionPlan}</span>
                  </div>
                  <p className="font-bold text-sm mt-1">{b.name} — {b.city}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{b.address}</p>
                </button>
              ))}
            </div>
          </div>

          {selectedBranchId && (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Boxes className="w-4 h-4 text-[#F59E0B]" /> Selected Branch Inventory ({branchInventory.length} items)
              </h3>
              {branchInventory.length === 0 ? (
                <p className="text-xs text-slate-500">No branch-specific inventory allocations recorded yet.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {branchInventory.map((inv) => (
                    <div key={inv._id} className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                      <span className="font-bold">{inv.inventoryItem?.name}</span>
                      <span>{inv.quantity} {inv.inventoryItem?.unit}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminBranches;
