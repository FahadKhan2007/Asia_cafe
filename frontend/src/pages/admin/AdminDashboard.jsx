import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Banknote,
  Users,
  Calendar,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Eye
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import API from '../../api/api';
import { useTheme } from '../../context/ThemeContext';
import { formatPKR } from '../../utils/currency';

const AdminDashboard = () => {
  const { isDark } = useTheme();
  const [stats, setStats] = useState(null);
  const tooltipStyle = isDark
    ? { backgroundColor: '#1E293B', borderColor: '#334155', color: '#F8FAFC', borderRadius: '12px', fontSize: '12px' }
    : { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', color: '#0F172A', borderRadius: '12px', fontSize: '12px' };
  const tickColor = isDark ? '#94A3B8' : '#475569';
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState('30d');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ range });
        if (range === 'custom' && startDate) {
          params.set('startDate', startDate);
          if (endDate) params.set('endDate', endDate);
        }
        const { data } = await API.get(`/orders/stats/summary?${params.toString()}`);
        if (data.success) setStats(data.stats);
      } catch (err) {
        console.error('Error loading dashboard stats:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [range, startDate, endDate]);

  const cards = [
    { label: 'Total Revenue', val: formatPKR(stats?.totalRevenue || 0), icon: Banknote, accent: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/50' },
    { label: "Today's Revenue", val: formatPKR(stats?.todaySales || 0), icon: Calendar, accent: 'text-[#F59E0B] bg-amber-100 dark:bg-amber-950/50' },
    { label: 'Total Orders', val: stats?.totalOrders || 0, icon: ShoppingBag, accent: 'text-[#DC2626] bg-red-100 dark:bg-red-950/50' },
    { label: 'Average Order Value', val: formatPKR(stats?.averageOrderValue || 0), icon: TrendingUp, accent: 'text-sky-600 bg-sky-100 dark:bg-sky-950/50' },
    { label: 'Pending / Active', val: stats?.pendingOrders || 0, icon: Clock, accent: 'text-amber-600 bg-amber-100 dark:bg-amber-950/50' },
    { label: 'Completed Orders', val: stats?.completedOrders || 0, icon: CheckCircle2, accent: 'text-emerald-600 bg-emerald-100 dark:bg-emerald-950/50' },
    { label: 'Cancelled / Rejected', val: stats?.cancelledOrders || 0, icon: XCircle, accent: 'text-red-600 bg-red-100 dark:bg-red-950/50' },
    { label: 'Registered Customers', val: stats?.totalCustomers || 0, icon: Users, accent: 'text-indigo-600 bg-indigo-100 dark:bg-indigo-950/50' }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl">Restaurant Analytics & Overview</h1>
          <p className="text-xs text-slate-500">Live PKR sales metrics, order pipeline & top dishes</p>
        </div>

        {/* Date Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: '12m', label: 'Last 12 Months' },
            { id: 'custom', label: 'Custom Range' }
          ].map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                range === r.id
                  ? 'bg-[#DC2626] border-[#DC2626] text-white'
                  : 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {range === 'custom' && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex flex-wrap gap-3 items-center">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
          />
          <span className="text-xs font-bold">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
          />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* 8 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {cards.map((c) => (
              <div
                key={c.label}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex items-center justify-between shadow-sm"
              >
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-500">{c.label}</p>
                  <p className="text-2xl font-black mt-1">{c.val}</p>
                </div>
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${c.accent}`}>
                  <c.icon className="w-5 h-5" />
                </div>
              </div>
            ))}
          </div>

          {/* Recharts Analytics Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4">
              <h2 className="font-heading font-bold text-base">Revenue Trend (PKR)</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={stats?.revenueChart || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#E2E8F0'} />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: tickColor }} />
                    <YAxis tick={{ fontSize: 11, fill: tickColor }} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(val) => formatPKR(val)} />
                    <Area type="monotone" dataKey="revenue" stroke="#DC2626" fill="#DC262633" strokeWidth={2.5} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4">
              <h2 className="font-heading font-bold text-base">Top-Selling Products (Units)</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={(stats?.bestSellers || []).slice(0, 6)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#E2E8F0'} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: tickColor }} />
                    <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 10, fill: tickColor }} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="quantity" fill="#F59E0B" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recent Orders */}
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base">Recent Orders</h2>
              <Link to="/admin/orders" className="text-xs font-bold text-[#DC2626] hover:underline">
                View All Orders →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
                    <th className="py-2.5 pr-4">Order #</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Total</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(stats?.recentOrders || []).map((o) => (
                    <tr key={o._id}>
                      <td className="py-3 pr-4 font-mono font-bold text-[#DC2626]">{o.orderNumber}</td>
                      <td className="py-3 pr-4 font-semibold">{o.customerInfo?.name}</td>
                      <td className="py-3 pr-4 uppercase text-[10px] font-bold">{o.orderType || 'delivery'}</td>
                      <td className="py-3 pr-4">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/50 text-[#D97706] dark:text-[#F59E0B] font-bold">
                          {o.orderStatus}
                        </span>
                      </td>
                      <td className="py-3 pr-4 font-black">{formatPKR(o.totalPrice)}</td>
                      <td className="py-3 text-right">
                        <Link to={`/orders/${o._id}`} className="inline-flex items-center gap-1 font-bold text-[#DC2626] hover:underline">
                          <Eye className="w-3.5 h-3.5" /> View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminDashboard;
