import React, { useState, useEffect } from 'react';
import { Calendar, Clock, Users, CheckCircle2, XCircle, Utensils } from 'lucide-react';
import API from '../api/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const TIME_SLOTS = [
  '12:30 PM',
  '01:30 PM',
  '03:00 PM',
  '05:30 PM',
  '07:00 PM',
  '08:00 PM',
  '09:00 PM',
  '10:30 PM'
];

const AREAS = ['Indoor Lounge', 'Family Hall', 'Outdoor Patio', 'VIP Booth'];

const Reservations = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [form, setForm] = useState({
    customerName: user?.name || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    time: '08:00 PM',
    guests: 4,
    tableArea: 'Family Hall',
    specialRequests: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);
  const [myReservations, setMyReservations] = useState([]);

  const loadMyReservations = async () => {
    if (!user) return;
    try {
      const { data } = await API.get('/reservations/my');
      setMyReservations(data.reservations || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        ...f,
        customerName: f.customerName || user.name || '',
        customerEmail: f.customerEmail || user.email || '',
        customerPhone: f.customerPhone || user.phone || ''
      }));
      loadMyReservations();
    }
  }, [user?._id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await API.post('/reservations', form);
      setConfirmed(data.reservation);
      toast.success(`Table reservation #${data.reservation.reservationNumber} submitted!`);
      if (user) loadMyReservations();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reserve table.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    try {
      await API.put(`/reservations/${id}/cancel`, { reason: 'Cancelled by guest' });
      toast.info('Reservation cancelled.');
      loadMyReservations();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not cancel reservation.');
    }
  };

  return (
    <div className="bg-slate-50 dark:bg-[#0F172A] min-h-screen py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <span className="inline-flex items-center gap-1.5 bg-[#DC2626] text-white text-xs font-black uppercase px-3 py-1 rounded-full">
            <Utensils className="w-3.5 h-3.5" /> Dine-In Experience
          </span>
          <h1 className="font-heading font-black text-3xl sm:text-4xl text-[#0F172A] dark:text-white">
            Reserve Your Table at ASIA CAFE
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Book family booths, VIP dining areas, or outdoor patio tables at MM Alam Road, Gulberg III.
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-md">
          {confirmed ? (
            <div className="text-center py-8 space-y-4">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
              <h2 className="font-heading font-black text-2xl">Reservation Request Received!</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Reference: <strong className="text-[#DC2626]">{confirmed.reservationNumber}</strong> — {confirmed.guests} Guests on {confirmed.date} at {confirmed.time} ({confirmed.tableArea})
              </p>
              <button
                onClick={() => setConfirmed(null)}
                className="bg-[#DC2626] text-white px-6 py-3 rounded-xl font-bold text-xs"
              >
                Make Another Reservation
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="+92 300 1234567"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5">Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#DC2626]" /> Number of Guests *
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  required
                  value={form.guests}
                  onChange={(e) => setForm({ ...form, guests: Number(e.target.value) })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#DC2626]" /> Date *
                </label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#F59E0B]" /> Preferred Time *
                </label>
                <select
                  value={form.time}
                  onChange={(e) => setForm({ ...form, time: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                >
                  {TIME_SLOTS.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold mb-2">Dining Zone</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {AREAS.map((area) => (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setForm({ ...form, tableArea: area })}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${
                        form.tableArea === area
                          ? 'bg-[#DC2626] border-[#DC2626] text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {area}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold mb-1.5">Special Requests (Optional)</label>
                <textarea
                  rows={2}
                  value={form.specialRequests}
                  onChange={(e) => setForm({ ...form, specialRequests: e.target.value })}
                  placeholder="Birthday celebration, baby high chair, quiet corner booth..."
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[#DC2626] hover:bg-[#B91C1C] text-white py-4 rounded-xl font-black text-sm shadow-lg shadow-[#DC2626]/25"
                >
                  {submitting ? 'Confirming Request...' : 'Confirm Table Reservation'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Customer Reservation History */}
        {user && myReservations.length > 0 && (
          <div className="space-y-4">
            <h2 className="font-heading font-bold text-xl">Your Reservations</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myReservations.map((r) => (
                <div
                  key={r._id}
                  className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[#DC2626]">{r.reservationNumber}</span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        {r.status}
                      </span>
                    </div>
                    <p className="font-bold text-sm mt-1">
                      {r.date} • {r.time} ({r.guests} Guests)
                    </p>
                    <p className="text-xs text-slate-500">{r.tableArea}</p>
                  </div>
                  {['Pending', 'Confirmed'].includes(r.status) && (
                    <button
                      onClick={() => handleCancel(r._id)}
                      className="text-xs font-bold text-[#DC2626] hover:underline flex items-center gap-1"
                    >
                      <XCircle className="w-4 h-4" /> Cancel
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reservations;
