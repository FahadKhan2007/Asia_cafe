import React, { useState, useEffect } from 'react';
import { BellRing, Send, Mail, Users } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';

const AdminNotifications = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [link, setLink] = useState('/offers');
  const [sending, setSending] = useState(false);

  const [inquiries, setInquiries] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const { toast } = useToast();

  const loadCRM = async () => {
    try {
      const [cRes, sRes] = await Promise.all([
        API.get('/engagement/contact'),
        API.get('/engagement/newsletter')
      ]);
      setInquiries(cRes.data?.messages || []);
      setSubscribers(sRes.data?.subscribers || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadCRM();
  }, []);

  const handleBroadcast = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      await API.post('/notifications/broadcast', { title, message, link, type: 'promo', roleTarget: 'all' });
      setTitle('');
      setMessage('');
      toast.success('Live notification broadcast sent to connected users!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Broadcast failed');
    } finally {
      setSending(false);
    }
  };

  const handleResolveInquiry = async (id, status) => {
    try {
      await API.put(`/engagement/contact/${id}`, { status });
      toast.success(`Marked message as ${status}`);
      loadCRM();
    } catch {
      toast.error('Failed to update inquiry');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <BellRing className="w-6 h-6 text-[#DC2626]" /> Notifications, Inquiries & Subscribers
        </h1>
        <p className="text-xs text-slate-500">Push real-time Socket.IO promo alerts & respond to customer inquiries</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Broadcast Notification */}
        <form
          onSubmit={handleBroadcast}
          className="lg:col-span-5 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 h-fit"
        >
          <h2 className="font-heading font-bold text-lg">Send Live Promo Broadcast</h2>
          <input
            type="text"
            required
            placeholder="Notification Title (e.g. Weekend Zinger Flash Deal!)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
          />
          <textarea
            rows={3}
            required
            placeholder="Message body..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
          />
          <input
            type="text"
            placeholder="Target Route (e.g. /offers)"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" /> {sending ? 'Broadcasting...' : 'Broadcast Live Notification'}
          </button>
        </form>

        {/* Contact Inquiries & Newsletter Subscribers */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4">
            <h2 className="font-heading font-bold text-lg flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#F59E0B]" /> Customer Contact Inquiries ({inquiries.length})
            </h2>
            {inquiries.length === 0 ? (
              <p className="text-xs text-slate-500">No inquiries submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {inquiries.map((m) => (
                  <div key={m._id} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-2 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-sm">{m.subject}</p>
                        <p className="text-slate-500">{m.name} ({m.email})</p>
                      </div>
                      <select
                        value={m.status}
                        onChange={(e) => handleResolveInquiry(m._id, e.target.value)}
                        className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 font-bold"
                      >
                        <option value="new">New</option>
                        <option value="read">Read</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{m.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-[#DC2626]" /> Newsletter Subscribers ({subscribers.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {subscribers.map((s) => (
                <span key={s._id} className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-medium">
                  {s.email}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminNotifications;
