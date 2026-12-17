import React, { useState, useEffect } from 'react';
import { Users, Search, Ban, CheckCircle2, Eye, X } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminCustomers = () => {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userOrders, setUserOrders] = useState([]);
  const { toast } = useToast();

  const loadUsers = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/auth/users');
      setUsers(data.users || []);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleToggleBlock = async (u) => {
    try {
      await API.put(`/auth/users/${u._id}/block`);
      toast.success(`${u.name} ${u.isBlocked ? 'unblocked' : 'blocked'}`);
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action blocked');
    }
  };

  const handleViewOrders = async (u) => {
    setSelectedUser(u);
    try {
      const { data } = await API.get(`/auth/users/${u._id}/orders`);
      setUserOrders(data.orders || []);
    } catch {
      setUserOrders([]);
    }
  };

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    return !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q) || u.phone?.includes(q);
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <Users className="w-6 h-6 text-[#DC2626]" /> Customers ({filtered.length})
          </h1>
          <p className="text-xs text-slate-500">Customer profiles, loyalty balances, order histories & account access</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
              <tr>
                <th className="p-4">Customer</th>
                <th className="p-4">Role</th>
                <th className="p-4">Loyalty Points</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((u) => (
                <tr key={u._id}>
                  <td className="p-4">
                    <p className="font-bold">{u.name}</p>
                    <p className="text-slate-500">{u.email} • {u.phone}</p>
                  </td>
                  <td className="p-4 uppercase font-bold">{u.role}</td>
                  <td className="p-4 font-black text-[#F59E0B]">{u.loyaltyPoints || 0} pts</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-0.5 rounded-full font-bold ${u.isBlocked ? 'bg-red-100 text-[#DC2626]' : 'bg-emerald-100 text-emerald-700'}`}>
                      {u.isBlocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-2">
                    <button onClick={() => handleViewOrders(u)} className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> History
                    </button>
                    {u.role === 'customer' && (
                      <button
                        onClick={() => handleToggleBlock(u)}
                        className={`px-2.5 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 ${
                          u.isBlocked ? 'bg-emerald-600 text-white' : 'bg-red-100 text-[#DC2626]'
                        }`}
                      >
                        {u.isBlocked ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                        {u.isBlocked ? 'Unblock' : 'Block'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 max-w-xl w-full space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-heading font-black text-lg">Order History: {selectedUser.name}</h2>
              <button onClick={() => setSelectedUser(null)}><X className="w-5 h-5" /></button>
            </div>
            {userOrders.length === 0 ? (
              <p className="text-xs text-slate-500">No orders found for this user.</p>
            ) : (
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {userOrders.map((o) => (
                  <div key={o._id} className="py-3 flex justify-between">
                    <div>
                      <p className="font-mono font-bold text-[#DC2626]">#{o.orderNumber}</p>
                      <p className="text-slate-500">{new Date(o.createdAt).toLocaleString()}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black">{formatPKR(o.totalPrice)}</p>
                      <p className="text-[#F59E0B] font-bold">{o.orderStatus}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCustomers;
