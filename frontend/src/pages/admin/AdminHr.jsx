import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Clock, Banknote, Users, CheckCircle2, XCircle, Plus } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminHr = () => {
  const { toast } = useToast();
  const [tab, setTab] = useState('attendance');
  const [staff, setStaff] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [shiftForm, setShiftForm] = useState({
    staffId: '',
    date: new Date().toISOString().split('T')[0],
    shiftName: 'Morning',
    startTime: '10:00',
    endTime: '18:00',
    station: 'General'
  });

  const loadHr = useCallback(async () => {
    try {
      const [stRes, attRes, shRes, lvRes, payRes] = await Promise.all([
        API.get('/staff'),
        API.get('/hr/attendance'),
        API.get('/hr/shifts'),
        API.get('/hr/leave'),
        API.get(`/hr/payroll?month=${month}`)
      ]);
      setStaff(stRes.data?.staff || []);
      setAttendance(attRes.data?.attendance || []);
      setShifts(shRes.data?.shifts || []);
      setLeaves(lvRes.data?.leaves || []);
      setPayroll(payRes.data?.payroll || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load HR data');
    }
  }, [month, toast]);

  useEffect(() => {
    loadHr();
  }, [loadHr]);

  const handleCreateShift = async (e) => {
    e.preventDefault();
    try {
      await API.post('/hr/shifts', shiftForm);
      toast.success('Shift scheduled!');
      loadHr();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to create shift');
    }
  };

  const handleReviewLeave = async (id, status) => {
    try {
      await API.patch(`/hr/leave/${id}`, { status });
      toast.success(`Leave ${status}`);
      loadHr();
    } catch {
      toast.error('Failed to update leave request');
    }
  };

  const handleGeneratePayroll = async () => {
    try {
      const { data } = await API.post('/hr/payroll/generate', { month });
      toast.success(`Generated ${data.count} payroll slip(s) for ${month}!`);
      loadHr();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payroll generation failed');
    }
  };

  const handlePaySlip = async (id) => {
    try {
      await API.patch(`/hr/payroll/${id}/pay`);
      toast.success('Payroll marked paid');
      loadHr();
    } catch {
      toast.error('Failed to mark payroll paid');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <Users className="w-6 h-6 text-[#DC2626]" /> Employee Attendance, Shifts & Payroll
          </h1>
          <p className="text-xs text-slate-500">Manage staff schedules, leave approvals, and monthly PKR payroll</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: 'attendance', label: 'Attendance' },
            { id: 'shifts', label: 'Shift Scheduling' },
            { id: 'leave', label: `Leave Requests (${leaves.filter((l) => l.status === 'pending').length})` },
            { id: 'payroll', label: 'Payroll & Salaries' }
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                tab === t.id ? 'bg-[#DC2626] text-white' : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'attendance' && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
              <tr>
                <th className="p-3">Employee</th>
                <th className="p-3">Date</th>
                <th className="p-3">Clock In</th>
                <th className="p-3">Clock Out</th>
                <th className="p-3">Hours</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendance.map((a) => (
                <tr key={a._id}>
                  <td className="p-3 font-bold">{a.user?.name} ({a.staff?.employeeCode})</td>
                  <td className="p-3">{a.date}</td>
                  <td className="p-3">{new Date(a.clockIn).toLocaleTimeString()}</td>
                  <td className="p-3">{a.clockOut ? new Date(a.clockOut).toLocaleTimeString() : 'Active'}</td>
                  <td className="p-3 font-bold">{a.hoursWorked} hrs</td>
                  <td className="p-3 uppercase font-black text-emerald-600">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'shifts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateShift} className="lg:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 h-fit">
            <h2 className="font-bold text-sm flex items-center gap-2"><Clock className="w-4 h-4 text-[#F59E0B]" /> Assign Shift</h2>
            <select required value={shiftForm.staffId} onChange={(e) => setShiftForm({ ...shiftForm, staffId: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs">
              <option value="">Select Employee...</option>
              {staff.map((s) => <option key={s._id} value={s._id}>{s.user?.name} ({s.role})</option>)}
            </select>
            <input type="date" required value={shiftForm.date} onChange={(e) => setShiftForm({ ...shiftForm, date: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input type="time" value={shiftForm.startTime} onChange={(e) => setShiftForm({ ...shiftForm, startTime: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
              <input type="time" value={shiftForm.endTime} onChange={(e) => setShiftForm({ ...shiftForm, endTime: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Save Shift
            </button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-2"><Calendar className="w-4 h-4 text-[#DC2626]" /> Scheduled Shifts ({shifts.length})</h2>
            <div className="space-y-2 text-xs">
              {shifts.map((s) => (
                <div key={s._id} className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                  <span className="font-bold">{s.staff?.user?.name} • {s.shiftName} ({s.station})</span>
                  <span>{s.date} ({s.startTime} - {s.endTime})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'leave' && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
              <tr>
                <th className="p-3">Employee</th>
                <th className="p-3">Type & Dates</th>
                <th className="p-3">Reason</th>
                <th className="p-3">Status</th>
                <th className="p-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {leaves.map((l) => (
                <tr key={l._id}>
                  <td className="p-3 font-bold">{l.user?.name}</td>
                  <td className="p-3">{l.leaveType}: {l.startDate} to {l.endDate}</td>
                  <td className="p-3">{l.reason}</td>
                  <td className="p-3 uppercase font-black">{l.status}</td>
                  <td className="p-3 flex gap-2">
                    {l.status === 'pending' && (
                      <>
                        <button type="button" onClick={() => handleReviewLeave(l._id, 'approved')} className="text-emerald-600 font-bold inline-flex items-center gap-1"><CheckCircle2 className="w-4 h-4" /> Approve</button>
                        <button type="button" onClick={() => handleReviewLeave(l._id, 'rejected')} className="text-[#DC2626] font-bold inline-flex items-center gap-1"><XCircle className="w-4 h-4" /> Reject</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payroll' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold">Payroll Month:</span>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 font-bold" />
            </div>
            <button type="button" onClick={handleGeneratePayroll} className="bg-[#DC2626] text-white px-4 py-2 rounded-xl font-bold text-xs inline-flex items-center gap-1.5">
              <Banknote className="w-4 h-4" /> Generate {month} Payroll
            </button>
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 uppercase">
                <tr>
                  <th className="p-3">Employee</th>
                  <th className="p-3">Days / Hours</th>
                  <th className="p-3">Base Salary</th>
                  <th className="p-3">Overtime + Bonus</th>
                  <th className="p-3">Net Pay</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payroll.map((p) => (
                  <tr key={p._id}>
                    <td className="p-3 font-bold">{p.staff?.user?.name} ({p.staff?.role})</td>
                    <td className="p-3">{p.daysWorked}d / {p.totalHoursWorked}h</td>
                    <td className="p-3">{formatPKR(p.baseSalaryPKR)}</td>
                    <td className="p-3">{formatPKR((p.overtimePayPKR || 0) + (p.bonusesPKR || 0))}</td>
                    <td className="p-3 font-black text-[#DC2626]">{formatPKR(p.netPayPKR)}</td>
                    <td className="p-3">
                      {p.status === 'paid' ? (
                        <span className="text-emerald-600 font-black uppercase">Paid</span>
                      ) : (
                        <button type="button" onClick={() => handlePaySlip(p._id)} className="bg-emerald-600 text-white px-3 py-1 rounded-lg font-bold">
                          Mark Paid
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminHr;
