import React, { useState, useEffect } from 'react';
import { CalendarClock, CheckCircle2, XCircle } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';

const AdminReservations = () => {
  const [reservations, setReservations] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const loadReservations = async () => {
    setLoading(true);
    try {
      const { data } = await API.get(`/reservations?status=${statusFilter}`);
      setReservations(data.reservations || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to fetch reservations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReservations();
  }, [statusFilter]);

  const updateStatus = async (id, status) => {
    let rejectionReason = '';
    if (status === 'Rejected') {
      const reason = window.prompt('Optional reason for rejecting this reservation:', 'Requested dining zone unavailable at this time');
      if (reason === null) return;
      rejectionReason = reason;
    }
    try {
      await API.put(`/reservations/${id}/status`, { status, rejectionReason });
      toast.success(`Reservation updated to ${status}`);
      loadReservations();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <CalendarClock className="w-6 h-6 text-[#DC2626]" /> Table Reservations
          </h1>
          <p className="text-xs text-slate-500">Confirm VIP booths, family dining tables & seating requests</p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs font-bold"
        >
          <option value="all">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Seated">Seated</option>
          <option value="Completed">Completed</option>
          <option value="Rejected">Rejected</option>
          <option value="Cancelled">Cancelled</option>
          <option value="No-Show">No-Show</option>
        </select>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
              <tr>
                <th className="p-4">Ref #</th>
                <th className="p-4">Guest</th>
                <th className="p-4">Date & Time</th>
                <th className="p-4">Guests / Zone</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {reservations.map((r) => (
                <tr key={r._id}>
                  <td className="p-4 font-mono font-bold text-[#DC2626]">{r.reservationNumber}</td>
                  <td className="p-4">
                    <p className="font-bold">{r.customerName}</p>
                    <p className="text-slate-500">{r.customerPhone} • {r.customerEmail}</p>
                  </td>
                  <td className="p-4 font-semibold">{r.date} at {r.time}</td>
                  <td className="p-4">
                    {r.guests} Guests • {r.tableArea}
                    {r.specialRequests && <p className="text-[11px] italic text-slate-500">{r.specialRequests}</p>}
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold ${
                        r.status === 'Confirmed'
                          ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : r.status === 'Rejected' || r.status === 'Cancelled'
                          ? 'bg-red-100 dark:bg-red-950/50 text-[#DC2626] dark:text-red-300'
                          : 'bg-amber-100 dark:bg-amber-950/50 text-[#D97706] dark:text-[#F59E0B]'
                      }`}
                    >
                      {r.status}
                    </span>
                    {r.rejectionReason && (
                      <p className="text-[11px] text-slate-500 mt-1">{r.rejectionReason}</p>
                    )}
                  </td>
                  <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Confirmed')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Seated')}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold"
                    >
                      Seated
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Completed')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold"
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Rejected')}
                      className="px-2.5 py-1.5 rounded-lg bg-orange-100 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 font-bold"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(r._id, 'Cancelled')}
                      className="px-2.5 py-1.5 rounded-lg bg-red-100 dark:bg-red-950/50 text-[#DC2626] dark:text-red-300 font-bold inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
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

export default AdminReservations;
