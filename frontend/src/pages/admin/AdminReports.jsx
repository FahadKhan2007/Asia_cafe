import React, { useState, useEffect } from 'react';
import { FileBarChart2, Download, Printer, RotateCcw, Plus, Trash2, ShieldCheck } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { formatPKR } from '../../utils/currency';

const COLORS = ['#DC2626', '#F59E0B', '#10B981', '#0EA5E9', '#8B5CF6', '#64748B'];

const AdminReports = () => {
  const { isDark } = useTheme();
  const tooltipStyle = isDark
    ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC', borderRadius: '12px', fontSize: '12px' }
    : { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' };
  const [stats, setStats] = useState(null);
  const [profit, setProfit] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [payments, setPayments] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [expForm, setExpForm] = useState({ title: '', category: 'Utilities', amountPKR: '', notes: '' });
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const loadReports = async () => {
    setLoading(true);
    try {
      const [statsRes, profRes, expRes, payRes, refRes, audRes] = await Promise.all([
        API.get('/orders/stats/summary?range=30d'),
        API.get('/expenses/profit-summary?range=30d'),
        API.get('/expenses'),
        API.get('/payments'),
        API.get('/payments/refunds').catch(() => ({ data: { refunds: [] } })),
        API.get('/audit-logs?limit=40').catch(() => ({ data: { logs: [] } }))
      ]);
      setStats(statsRes.data?.stats || null);
      setProfit(profRes.data?.summary || null);
      setExpenses(expRes.data?.expenses || []);
      setPayments(payRes.data?.payments || []);
      setRefunds(refRes.data?.refunds || []);
      setAuditLogs(audRes.data?.logs || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleDownloadCsv = async () => {
    try {
      const res = await API.get('/orders/export/csv', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `asia-cafe-orders-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('CSV export downloaded!');
    } catch {
      toast.error('CSV export failed.');
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    try {
      await API.post('/expenses', expForm);
      setExpForm({ title: '', category: 'Utilities', amountPKR: '', notes: '' });
      toast.success('Operational expense recorded!');
      loadReports();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add expense');
    }
  };

  const handleRefund = async (paymentId) => {
    const reason = window.prompt('Refund reason:');
    if (!reason) return;
    const partialStr = window.prompt('Enter refund amount in PKR (leave blank for full remaining refund):');
    try {
      await API.post(`/payments/${paymentId}/refund`, {
        reason,
        ...(partialStr ? { amountPKR: Number(partialStr) } : {})
      });
      toast.success('Refund recorded!');
      loadReports();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Refund failed');
    }
  };

  const pieData = (stats?.statusCounts || []).map((s) => ({ name: s._id, value: s.count }));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <FileBarChart2 className="w-6 h-6 text-[#DC2626]" /> Profit, Expenses, Refunds & Audit Reports
          </h1>
          <p className="text-xs text-slate-500">True Net Profit = Net Revenue − Ingredient COGS − Operational Expenses</p>
        </div>

        <div className="flex gap-2">
          <button onClick={handleDownloadCsv} className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={() => window.print()} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print Report
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <>
          {/* Real Profit P&L Summary */}
          {profit && (
            <div className="space-y-3">
              <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>
                  Accounting Basis: <strong>{profit.accountingBasis || 'Verified Accounting Ledger'}</strong>
                </span>
                <span>
                  Tax Collected: <strong>{formatPKR(profit.taxCollectedPKR || 0)}</strong> • Inventory Value: <strong>{formatPKR(profit.stockValuationPKR || 0)}</strong>
                </span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Gross Revenue', val: formatPKR(profit.grossRevenuePKR), cls: 'text-[#0F172A] dark:text-white' },
                  { label: 'Refunds Issued', val: `-${formatPKR(profit.refundsPKR)}`, cls: 'text-[#DC2626]' },
                  { label: 'Gross Profit', val: formatPKR(profit.grossProfitPKR ?? profit.netRevenuePKR), cls: 'text-sky-600' },
                  { label: 'Ingredient COGS', val: `-${formatPKR(profit.ingredientCogsPKR)}`, cls: 'text-amber-600' },
                  { label: 'Op. Expenses', val: `-${formatPKR(profit.operationalExpensesPKR)}`, cls: 'text-amber-600' },
                  { label: profit.isEstimated ? 'Est. Net Profit' : 'Verified Net Profit', val: formatPKR(profit.netProfitPKR), cls: profit.netProfitPKR >= 0 ? 'text-emerald-600' : 'text-[#DC2626]' }
                ].map((m) => (
                  <div key={m.label} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
                    <p className="text-[10px] font-bold uppercase text-slate-500">{m.label}</p>
                    <p className={`text-lg font-black mt-1 ${m.cls}`}>{m.val}</p>
                  </div>
                ))}
              </div>
              {profit.productProfitability?.length > 0 && (
                <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs space-y-2">
                  <h2 className="font-bold text-base">Top Dishes by Revenue (30 Days)</h2>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {profit.productProfitability.slice(0, 8).map((pp) => (
                      <div key={pp.name} className="bg-slate-50 dark:bg-slate-900 rounded-xl p-2.5">
                        <p className="font-bold truncate">{pp.name}</p>
                        <p className="text-[11px] text-slate-500">{pp.qtySold} sold • <strong className="text-[#DC2626]">{formatPKR(pp.revenuePKR)}</strong></p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Charts + Expenses */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-base">Order Lifecycle Distribution</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={80} label>
                      {pieData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-base">Operational Expenses ({expenses.length})</h2>
              <form onSubmit={handleAddExpense} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                <input type="text" required placeholder="Expense Title" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
                <select value={expForm.category} onChange={(e) => setExpForm({ ...expForm, category: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 font-bold">
                  {['Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Delivery Fuel', 'Packaging', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input type="number" required placeholder="PKR Amount" value={expForm.amountPKR} onChange={(e) => setExpForm({ ...expForm, amountPKR: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
                <button type="submit" className="bg-[#DC2626] text-white rounded-xl font-bold px-3 py-2 inline-flex items-center justify-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Record
                </button>
              </form>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {expenses.map((ex) => (
                  <div key={ex._id} className="py-2 flex justify-between items-center">
                    <span><strong>{ex.title}</strong> ({ex.category})</span>
                    <div className="flex items-center gap-3">
                      <span className="font-black text-[#DC2626]">{formatPKR((ex.amountPaisa || 0) / 100)}</span>
                      <button onClick={async () => { await API.delete(`/expenses/${ex._id}`); loadReports(); }} className="text-slate-400 hover:text-[#DC2626]">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Payments & Refunds */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 text-xs">
              <h2 className="font-bold text-base">Online Gateway Payments ({payments.length})</h2>
              {payments.length === 0 ? (
                <p className="text-slate-500">No online gateway payments yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <div key={p._id} className="py-2.5 flex justify-between items-center">
                      <div>
                        <p className="font-mono font-bold">{p.merchantRef} ({p.provider})</p>
                        <p className="text-slate-500">Status: {p.status}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-black">{formatPKR((p.amountPaisa || 0) / 100)}</span>
                        {['Paid', 'paid', 'Partially Refunded'].includes(p.status) && (
                          <button onClick={() => handleRefund(p._id)} className="px-2 py-1 rounded bg-red-100 text-[#DC2626] font-bold inline-flex items-center gap-1">
                            <RotateCcw className="w-3 h-3" /> Refund
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 text-xs">
              <h2 className="font-bold text-base flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#DC2626]" /> Immutable Security Audit Logs ({auditLogs.length})
              </h2>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <div key={log._id} className="py-2">
                    <div className="flex justify-between">
                      <span className="font-black text-[#DC2626]">{log.action}</span>
                      <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-500">
                      {log.actorName} ({log.actorRole}) • {log.entityType} {log.entityId}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {refunds.length > 0 && (
            <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs">
              <h2 className="font-bold text-base mb-2">Processed Refunds ({refunds.length})</h2>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {refunds.map((r) => (
                  <div key={r._id} className="py-2 flex justify-between">
                    <span>Order #{r.order?.orderNumber} — {r.reason} (by {r.refundedBy?.name})</span>
                    <span className="font-black text-[#DC2626]">{formatPKR((r.amountPaisa || 0) / 100)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AdminReports;
