import React, { useState } from 'react';
import { Phone, Mail, MapPin, Send, CheckCircle2 } from 'lucide-react';
import API from '../api/api';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';

const ContactUs = () => {
  const { settings } = useCart();
  const { toast } = useToast();

  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await API.post('/engagement/contact', form);
      setSubmitted(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
      toast.success('Your message has been saved & forwarded to our management team!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to submit message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-5">
          <span className="text-xs font-black uppercase tracking-widest text-[#DC2626]">24/7 Support</span>
          <h1 className="font-heading font-black text-3xl sm:text-4xl text-[#0F172A] dark:text-white">
            Get in Touch with ASIA CAFE
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Questions about catering, bulk corporate orders, table bookings, or feedback? Every inquiry is stored directly in our branch management inbox.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: MapPin, label: 'Flagship Kitchen', val: settings?.address || '124 MM Alam Road, Gulberg III, Lahore' },
              { icon: Phone, label: 'Order & Support Line', val: settings?.phone || '+92 300 5551234' },
              { icon: Mail, label: 'Email', val: settings?.email || 'contact@asiacafe.pk' }
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex items-start gap-3"
              >
                <item.icon className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-slate-500">{item.label}</p>
                  <p className="text-sm font-bold text-[#0F172A] dark:text-white">{item.val}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm">
          {submitted ? (
            <div className="text-center py-12 space-y-4">
              <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto" />
              <h2 className="font-heading font-black text-2xl">Message Received!</h2>
              <p className="text-sm text-slate-500">Thank you for reaching out. Our manager will respond promptly.</p>
              <button onClick={() => setSubmitted(false)} className="bg-[#DC2626] text-white px-5 py-2.5 rounded-xl font-bold text-xs">
                Send Another Inquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-heading font-bold text-xl">Send Us a Message</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your Name *"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Email Address *"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Phone Number"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Subject *"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
                />
              </div>
              <textarea
                rows={4}
                required
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Write your message..."
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#DC2626] hover:bg-[#B91C1C] text-white py-3.5 rounded-xl font-black text-sm flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" /> {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ContactUs;
