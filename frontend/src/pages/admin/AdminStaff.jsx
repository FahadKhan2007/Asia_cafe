import React, { useState, useEffect } from 'react';
import { UserCog, Plus, Trash2 } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';

const AdminStaff = () => {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'kitchen_staff',
    department: 'Kitchen',
    shift: 'Morning',
    vehicleType: 'Bike',
    vehicleNumber: ''
  });
  const { toast } = useToast();

  const loadStaff = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/staff');
      setStaff(data.staff || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load staff roster');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await API.post('/staff', form);
      setModalOpen(false);
      setForm({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: 'kitchen_staff',
        department: 'Kitchen',
        shift: 'Morning',
        vehicleType: 'Bike',
        vehicleNumber: ''
      });
      toast.success('Staff member added with role permissions!');
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to add staff member');
    }
  };

  const handleToggleStatus = async (member) => {
    const nextStatus = member.status === 'active' ? 'inactive' : 'active';
    try {
      await API.put(`/staff/${member._id}`, { status: nextStatus, isAvailable: nextStatus === 'active' });
      toast.success(`Updated ${member.user?.name} to ${nextStatus}`);
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    }
  };

  const handleRemove = async (id) => {
    if (!window.confirm('Remove staff access and revert user to customer role?')) return;
    try {
      await API.delete(`/staff/${id}`);
      toast.info('Staff access removed');
      loadStaff();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot remove staff member');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <UserCog className="w-6 h-6 text-[#DC2626]" /> Staff & RBAC Permissions
          </h1>
          <p className="text-xs text-slate-500">Manage restaurant managers, kitchen chefs, and delivery riders</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="bg-[#DC2626] text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Staff Member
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
                <th className="p-4">Name & Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Department & Shift</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {staff.map((m) => (
                <tr key={m._id}>
                  <td className="p-4 font-mono font-bold text-[#DC2626]">{m.employeeCode}</td>
                  <td className="p-4">
                    <p className="font-bold">{m.user?.name}</p>
                    <p className="text-slate-500">{m.user?.email}</p>
                  </td>
                  <td className="p-4 font-bold uppercase">{m.role}</td>
                  <td className="p-4">
                    {m.department} • {m.shift}
                    {m.role === 'delivery_staff' && m.vehicleNumber ? ` (${m.vehicleNumber})` : ''}
                  </td>
                  <td className="p-4">
                    <button
                      onClick={() => handleToggleStatus(m)}
                      className={`px-2.5 py-1 rounded-full font-bold ${
                        m.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {m.status}
                    </button>
                  </td>
                  <td className="p-4 text-right">
                    <button onClick={() => handleRemove(m._id)} className="p-1.5 text-slate-400 hover:text-[#DC2626]">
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
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 max-w-md w-full space-y-3"
          >
            <h2 className="font-heading font-black text-lg">Create Staff Account</h2>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Work Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              placeholder="Initial Password (min 6 chars)"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
              >
                <option value="kitchen_staff">Kitchen Staff</option>
                <option value="delivery_staff">Delivery Rider</option>
                <option value="manager">Branch Manager</option>
                <option value="restaurant_admin">Restaurant Admin</option>
              </select>
              <select
                value={form.shift}
                onChange={(e) => setForm({ ...form, shift: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
              >
                <option value="Morning">Morning</option>
                <option value="Evening">Evening</option>
                <option value="Night">Night</option>
                <option value="Full Day">Full Day</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" className="bg-[#DC2626] text-white px-5 py-2 rounded-xl text-xs font-bold">
                Save Staff
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminStaff;
