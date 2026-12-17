import React, { useState, useEffect } from 'react';
import { Settings, Save } from 'lucide-react';
import API from '../../api/api';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

const AdminSettings = () => {
  const { refreshSettings } = useCart();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    restaurantName: 'ASIA CAFE',
    tagline: 'Delicious Food, Delivered Fresh!',
    phone: '',
    email: '',
    whatsapp: '',
    address: '',
    city: 'Lahore',
    currency: 'Rs.',
    deliveryCharge: 150,
    minimumOrderAmount: 500,
    freeDeliveryThreshold: 2500,
    taxPercentage: 15,
    openingTime: '11:00 AM',
    closingTime: '12:00 AM',
    announcement: '',
    isAcceptingOrders: true,
    loyaltyEnabled: true,
    loyaltyPointsPer100Rs: 5,
    loyaltyPointValueRs: 1,
    activePaymentProvider: 'none',
    enableOnlinePayment: false,
    kioskSettings: {
      enabled: true,
      idleTimeoutSeconds: 90,
      autoResetSeconds: 12,
      allowDineIn: true,
      allowTakeaway: true,
      allowCashAtCounter: true,
      allowOnlinePayment: true,
      requireTableForDineIn: true,
      welcomeTitle: 'Order Fresh at Touch Kiosk',
      welcomeSubtitle: 'Browse all 16 categories, customize your meal, and get an instant kitchen token!'
    }
  });

  useEffect(() => {
    API.get('/settings')
      .then((res) => {
        if (res.data?.settings) setForm((f) => ({ ...f, ...res.data.settings }));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await API.put('/settings', form);
      refreshSettings();
      toast.success('Restaurant settings saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="h-60 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <Settings className="w-6 h-6 text-[#DC2626]" /> Restaurant Settings (PKR)
        </h1>
        <p className="text-xs text-slate-500">Tax rates, delivery fees, loyalty conversion, announcement banner & gateways</p>
      </div>

      <form onSubmit={handleSave} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-5 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="font-bold block mb-1">Restaurant Name</label>
            <input type="text" value={form.restaurantName} onChange={(e) => setForm({ ...form, restaurantName: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Tagline</label>
            <input type="text" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Order Hotline</label>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Support Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div className="sm:col-span-2">
            <label className="font-bold block mb-1">Branch Address</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Base Delivery Fee (PKR)</label>
            <input type="number" value={form.deliveryCharge} onChange={(e) => setForm({ ...form, deliveryCharge: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Free Delivery Threshold (PKR)</label>
            <input type="number" value={form.freeDeliveryThreshold} onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Minimum Order Amount (PKR)</label>
            <input type="number" value={form.minimumOrderAmount} onChange={(e) => setForm({ ...form, minimumOrderAmount: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Tax Percentage (GST %)</label>
            <input type="number" step="0.5" value={form.taxPercentage} onChange={(e) => setForm({ ...form, taxPercentage: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Loyalty Earn (Points per Rs. 100)</label>
            <input type="number" value={form.loyaltyPointsPer100Rs} onChange={(e) => setForm({ ...form, loyaltyPointsPer100Rs: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
          <div>
            <label className="font-bold block mb-1">Preferred Online Gateway</label>
            <select value={form.activePaymentProvider} onChange={(e) => setForm({ ...form, activePaymentProvider: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-bold">
              <option value="none">None (COD Only)</option>
              <option value="safepay">Safepay Pakistan</option>
              <option value="payfast">PayFast Pakistan</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="font-bold block mb-1">Announcement Banner</label>
            <input type="text" value={form.announcement} onChange={(e) => setForm({ ...form, announcement: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 font-bold">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.isAcceptingOrders} onChange={(e) => setForm({ ...form, isAcceptingOrders: e.target.checked })} /> Store Accepting Orders</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.loyaltyEnabled} onChange={(e) => setForm({ ...form, loyaltyEnabled: e.target.checked })} /> Loyalty Program Enabled</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.enableOnlinePayment} onChange={(e) => setForm({ ...form, enableOnlinePayment: e.target.checked })} /> Enable Online Gateways (when keys exist)</label>
        </div>

        {/* Self-Service Ordering Kiosk Settings */}
        <div className="border-t border-slate-200 dark:border-slate-700 pt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading font-black text-base">Self-Service Kiosk Configuration (/kiosk)</h2>
              <p className="text-[11px] text-slate-500">Touchscreen idle auto-reset, post-order countdown, dining mode & payment rules</p>
            </div>
            <label className="flex items-center gap-2 font-black text-[#DC2626]">
              <input
                type="checkbox"
                checked={form.kioskSettings?.enabled !== false}
                onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, enabled: e.target.checked } })}
              />
              Kiosk Active
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-bold block mb-1">Welcome Headline</label>
              <input
                type="text"
                value={form.kioskSettings?.welcomeTitle || ''}
                onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, welcomeTitle: e.target.value } })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Welcome Subtitle</label>
              <input
                type="text"
                value={form.kioskSettings?.welcomeSubtitle || ''}
                onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, welcomeSubtitle: e.target.value } })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Inactivity Auto-Reset (seconds)</label>
              <input
                type="number"
                min={15}
                max={600}
                value={form.kioskSettings?.idleTimeoutSeconds ?? 90}
                onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, idleTimeoutSeconds: Number(e.target.value) } })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">Order Completion Countdown (seconds)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={form.kioskSettings?.autoResetSeconds ?? 12}
                onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, autoResetSeconds: Number(e.target.value) } })}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-5 font-bold">
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.kioskSettings?.allowDineIn !== false} onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, allowDineIn: e.target.checked } })} /> Allow Dine-In</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.kioskSettings?.allowTakeaway !== false} onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, allowTakeaway: e.target.checked } })} /> Allow Takeaway</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.kioskSettings?.allowCashAtCounter !== false} onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, allowCashAtCounter: e.target.checked } })} /> Allow Cash at Counter</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={form.kioskSettings?.requireTableForDineIn !== false} onChange={(e) => setForm({ ...form, kioskSettings: { ...form.kioskSettings, requireTableForDineIn: e.target.checked } })} /> Require Table Selection for Dine-In</label>
          </div>
        </div>

        <button type="submit" disabled={saving} className="bg-[#DC2626] hover:bg-[#B91C1C] text-white px-6 py-3 rounded-xl font-black inline-flex items-center gap-2">
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
};

export default AdminSettings;
