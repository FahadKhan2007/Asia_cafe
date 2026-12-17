import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Utensils,
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  ShieldCheck,
  CheckCircle2,
  Globe,
  Share2,
  MessageCircle,
  ExternalLink
} from 'lucide-react';
import API from '../../api/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

const Footer = () => {
  const { settings } = useCart();
  const { toast } = useToast();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribedMsg, setSubscribedMsg] = useState('');

  const handleSubscribe = async (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim() || submitting) return;
    setSubmitting(true);
    try {
      const { data } = await API.post('/engagement/newsletter', { email: newsletterEmail.trim() });
      setSubscribedMsg(data.message || 'Subscribed to ASIA CAFE exclusive deals!');
      setNewsletterEmail('');
      toast.success('Successfully subscribed to ASIA CAFE deals!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to subscribe right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#0F172A] dark:bg-[#090F1D] text-slate-300 pt-16 pb-10 border-t border-slate-800 relative overflow-hidden no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
          {/* Brand + Newsletter */}
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#DC2626] to-[#F59E0B] p-0.5">
                <div className="w-full h-full bg-[#0F172A] rounded-[10px] flex items-center justify-center">
                  <Utensils className="w-5 h-5 text-[#F59E0B]" />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="font-heading font-black text-2xl tracking-tight text-white">
                  ASIA <span className="text-[#DC2626]">CAFE</span>
                </span>
                <span className="text-[10px] font-bold tracking-[0.2em] text-[#F59E0B] uppercase">
                  {settings?.tagline || 'Delicious Food, Delivered Fresh!'}
                </span>
              </div>
            </Link>

            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">
              International QSR quality crafted daily with 100% Halal-certified ingredients: flame-grilled burgers, stone-baked pizzas, crispy fried chicken, biryani & combos.
            </p>

            <div className="pt-2">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">
                Subscribe for Exclusive PKR Combos
              </h4>
              {subscribedMsg ? (
                <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold bg-slate-900 p-3 rounded-xl border border-emerald-800 max-w-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{subscribedMsg}</span>
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex gap-2 max-w-sm">
                  <input
                    type="email"
                    required
                    placeholder="Enter your email address"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    className="bg-slate-900 text-white text-xs px-4 py-3 rounded-xl border border-slate-700 focus:outline-none focus:border-[#F59E0B] flex-1 placeholder-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white px-5 py-3 rounded-xl font-bold text-xs flex items-center justify-center transition-all"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              {[
                { href: 'https://instagram.com', icon: Globe, label: 'Instagram' },
                { href: 'https://facebook.com', icon: Share2, label: 'Facebook' },
                { href: 'https://twitter.com', icon: MessageCircle, label: 'Twitter' },
                { href: 'https://youtube.com', icon: ExternalLink, label: 'YouTube' }
              ].map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Asia Cafe ${s.label}`}
                  className="w-9 h-9 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-[#F59E0B] hover:border-[#F59E0B] transition-colors"
                >
                  <s.icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li><Link to="/menu" className="hover:text-[#F59E0B] transition-colors">Explore Full Menu</Link></li>
              <li><Link to="/categories" className="hover:text-[#F59E0B] transition-colors">All 16 Food Categories</Link></li>
              <li><Link to="/meal-builder" className="hover:text-[#F59E0B] transition-colors">Custom Meal Builder</Link></li>
              <li><Link to="/offers" className="hover:text-[#F59E0B] transition-colors">Hot Deals & Coupons</Link></li>
              <li><Link to="/reservations" className="hover:text-[#F59E0B] transition-colors">Book a Table</Link></li>
              <li><Link to="/track-order" className="hover:text-[#F59E0B] transition-colors">Live Order Tracking</Link></li>
              <li><Link to="/kiosk" className="hover:text-[#F59E0B] transition-colors">Self-Service Kiosk</Link></li>
              <li><Link to="/about" className="hover:text-[#F59E0B] transition-colors">Our Story</Link></li>
              <li><Link to="/contact" className="hover:text-[#F59E0B] transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          {/* Policies & Support */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Policies</h4>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li><Link to="/delivery-policy" className="hover:text-[#F59E0B] transition-colors">Delivery Zones & Fees</Link></li>
              <li><Link to="/faq" className="hover:text-[#F59E0B] transition-colors">Frequently Asked Questions</Link></li>
              <li><Link to="/refund-policy" className="hover:text-[#F59E0B] transition-colors">Refund & Cancellation</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-[#F59E0B] transition-colors">Privacy Policy</Link></li>
              <li><Link to="/terms-and-conditions" className="hover:text-[#F59E0B] transition-colors">Terms & Conditions</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Branch & Hours</h4>
            <ul className="space-y-3 text-xs sm:text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                <span>{settings?.address || '124 MM Alam Road, Gulberg III, Lahore'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>{settings?.phone || '+92 300 5551234'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span>{settings?.email || 'contact@asiacafe.pk'}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{settings?.openingTime || '11:00 AM'} – {settings?.closingTime || '12:00 AM'}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} ASIA CAFE Enterprise Restaurant Ecosystem. All rights reserved.</p>
          <div className="flex items-center gap-2 text-slate-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>100% Halal Certified • Secure COD & Verified Gateway Architecture</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
