import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Lock,
  MapPin,
  Award,
  Bell,
  Clock,
  Trash2,
  Plus,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  MonitorSmartphone,
  Gift,
  Share2
} from 'lucide-react';
import API from '../api/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import FoodCard from '../components/ui/FoodCard';

const MyAccount = () => {
  const {
    user,
    refreshUser,
    updateProfile,
    changePassword,
    addAddress,
    deleteAddress,
    requestAccountDeletion
  } = useAuth();
  const { notifications, markNotificationRead, markAllRead } = useSocket();
  const { toast } = useToast();

  const [tab, setTab] = useState('profile');
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    avatar: user?.avatar || ''
  });
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [addrForm, setAddrForm] = useState({ label: 'Home', address: '', city: 'Lahore', area: 'Gulberg & Liberty', phone: user?.phone || '' });
  const [loyaltyData, setLoyaltyData] = useState({ points: user?.loyaltyPoints || 0, transactions: [] });
  const [recentProducts, setRecentProducts] = useState([]);
  const [deleteReason, setDeleteReason] = useState('');
  const [sessions, setSessions] = useState([]);
  const [emailOtp, setEmailOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState({ email: '', phone: '' });
  const [giftCards, setGiftCards] = useState([]);
  const [referralData, setReferralData] = useState({ referralCode: user?.referralCode || '', referredCount: 0, bonusPointsEarned: 0, referredFriends: [] });
  const [giftForm, setGiftForm] = useState({ amount: 1500, recipientName: '', recipientEmail: '', message: '' });
  const [commPrefs, setCommPrefs] = useState({
    marketingEmails: user?.communicationPrefs?.marketingEmails ?? true,
    smsPromos: user?.communicationPrefs?.smsPromos ?? true,
    pushNotifications: user?.communicationPrefs?.pushNotifications ?? true,
    birthDate: user?.birthDate ? new Date(user.birthDate).toISOString().slice(0, 10) : ''
  });

  useEffect(() => {
    if (tab === 'profile') {
      API.get('/auth/sessions')
        .then((res) => setSessions(res.data?.sessions || []))
        .catch(() => { });
    }
    if (tab === 'giftcards') {
      Promise.all([API.get('/crm/gift-cards/my'), API.get('/crm/referral')])
        .then(([gRes, rRes]) => {
          setGiftCards(gRes.data?.giftCards || []);
          setReferralData(rRes.data || {});
        })
        .catch(() => { });
    }
    if (tab === 'loyalty') {
      API.get('/auth/loyalty')
        .then((res) => setLoyaltyData(res.data || { points: 0, transactions: [] }))
        .catch(() => { });
    }
    if (tab === 'recent') {
      try {
        setRecentProducts(JSON.parse(localStorage.getItem('asia_cafe_recent') || '[]'));
      } catch {
        setRecentProducts([]);
      }
    }
  }, [tab]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      await updateProfile(profileForm);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await changePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdForm({ currentPassword: '', newPassword: '' });
      toast.success('Password updated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Password change failed');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await addAddress(addrForm);
      setAddrForm({ label: 'Other', address: '', city: 'Lahore', area: 'Gulberg & Liberty', phone: user?.phone || '' });
      toast.success('Address added to your address book!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add address');
    }
  };

  const handleDeleteRequest = async (e) => {
    e.preventDefault();
    try {
      const res = await requestAccountDeletion(deleteReason);
      toast.info(res.message || 'Account deletion request logged.');
      setDeleteReason('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit deletion request');
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile & Security', icon: User },
    { id: 'addresses', label: 'Address Book', icon: MapPin },
    { id: 'loyalty', label: 'Loyalty Rewards', icon: Award },
    { id: 'giftcards', label: 'Gift Cards & Referrals', icon: Gift },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'recent', label: 'Recently Viewed', icon: Clock }
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
              alt={user?.name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-[#F59E0B]"
            />
            <div>
              <h1 className="font-heading font-black text-2xl text-[#0F172A] dark:text-white">{user?.name}</h1>
              <p className="text-xs text-slate-500">{user?.email} • Role: {user?.role}</p>
            </div>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-5 py-3 rounded-2xl text-center">
            <p className="text-[11px] font-bold uppercase text-[#D97706] dark:text-[#F59E0B]">Loyalty Balance</p>
            <p className="text-2xl font-black text-[#0F172A] dark:text-white">{user?.loyaltyPoints || 0} pts</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all ${tab === t.id
                ? 'bg-[#DC2626] text-white'
                : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
            >
              <t.icon className="w-4 h-4" /> {t.label}
            </button>
          ))}
        </div>

        {tab === 'profile' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <form onSubmit={handleProfileSave} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
              <h2 className="font-heading font-bold text-lg">Personal Details</h2>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                placeholder="Full Name"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
              />
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                placeholder="Phone Number"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
              />
              <input
                type="url"
                value={profileForm.avatar}
                onChange={(e) => setProfileForm({ ...profileForm, avatar: e.target.value })}
                placeholder="Profile Image URL"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
              />
              <button type="submit" className="bg-[#DC2626] text-white px-5 py-3 rounded-xl font-bold text-xs">
                Save Profile
              </button>
            </form>

            <div className="space-y-6">
              <form onSubmit={handlePasswordChange} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
                <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#F59E0B]" /> Change Password
                </h2>
                <input
                  type="password"
                  required
                  value={pwdForm.currentPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
                  placeholder="Current Password"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwdForm.newPassword}
                  onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
                  placeholder="New Password (min 6 characters)"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                />
                <button type="submit" className="bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] px-5 py-3 rounded-xl font-bold text-xs">
                  Update Password
                </button>
              </form>

              {/* Email & Phone OTP Verification */}
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
                <h3 className="font-heading font-bold text-sm flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" /> Contact Verification
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span>Email: <strong>{user?.email}</strong></span>
                    {user?.emailVerified ? (
                      <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Verified</span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await API.post('/auth/verify/send-email-otp');
                            setOtpSentInfo((p) => ({ ...p, email: res.data?.message || 'OTP sent' }));
                            toast.info(res.data?.message || 'Verification requested');
                          } catch (err) {
                            toast.error(err.response?.data?.message || 'Failed to send email OTP');
                          }
                        }}
                        className="text-[#DC2626] font-bold hover:underline"
                      >
                        Send Email OTP
                      </button>
                    )}
                  </div>
                  {!user?.emailVerified && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={emailOtp}
                        onChange={(e) => setEmailOtp(e.target.value)}
                        placeholder="Enter 6-digit Email OTP"
                        className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await API.post('/auth/verify/confirm-email', { otp: emailOtp });
                            await refreshUser();
                            toast.success('Email verified!');
                          } catch (err) {
                            toast.error(err.response?.data?.message || 'Invalid OTP');
                          }
                        }}
                        className="bg-emerald-600 text-white px-3 py-1.5 rounded-xl font-bold text-xs"
                      >
                        Verify
                      </button>
                    </div>
                  )}
                  {otpSentInfo.email && <p className="text-[11px] text-slate-500">{otpSentInfo.email}</p>}

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span>Phone: <strong>{user?.phone || 'Not set'}</strong></span>
                    {user?.phoneVerified ? (
                      <span className="text-emerald-600 font-bold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Verified</span>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await API.post('/auth/verify/send-phone-otp');
                            setOtpSentInfo((p) => ({ ...p, phone: res.data?.message || 'OTP sent' }));
                            toast.info(res.data?.message || 'Phone OTP requested');
                          } catch (err) {
                            toast.error(err.response?.data?.message || 'Failed to send phone OTP');
                          }
                        }}
                        className="text-[#DC2626] font-bold hover:underline"
                      >
                        Send Phone OTP
                      </button>
                    )}
                  </div>
                  {!user?.phoneVerified && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={phoneOtp}
                        onChange={(e) => setPhoneOtp(e.target.value)}
                        placeholder="Enter 6-digit Phone OTP"
                        className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await API.post('/auth/verify/confirm-phone', { otp: phoneOtp });
                            await refreshUser();
                            toast.success('Phone verified!');
                          } catch (err) {
                            toast.error(err.response?.data?.message || 'Invalid OTP');
                          }
                        }}
                        className="bg-emerald-600 text-white px-3 py-1.5 rounded-xl font-bold text-xs"
                      >
                        Verify
                      </button>
                    </div>
                  )}
                  {otpSentInfo.phone && <p className="text-[11px] text-slate-500">{otpSentInfo.phone}</p>}
                </div>
              </div>

              {/* Active Device Sessions */}
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-3">
                <h3 className="font-heading font-bold text-sm flex items-center gap-2">
                  <MonitorSmartphone className="w-4 h-4 text-[#F59E0B]" /> Active Device Sessions ({sessions.length})
                </h3>
                {sessions.length === 0 ? (
                  <p className="text-xs text-slate-500">No active session records.</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {sessions.map((s) => (
                      <div key={s.sessionId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold truncate">{s.userAgent || s.device || 'Web Client'}</p>
                          <p className="text-[11px] text-slate-500">IP: {s.ipAddress || 'unknown'}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await API.delete(`/auth/sessions/${s.sessionId}`);
                              setSessions((prev) => prev.filter((item) => item.sessionId !== s.sessionId));
                              toast.success('Device session revoked');
                            } catch {
                              toast.error('Unable to revoke session');
                            }
                          }}
                          className="text-[#DC2626] font-bold hover:underline shrink-0"
                        >
                          Revoke
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleDeleteRequest} className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 rounded-3xl p-6 space-y-3">
                <h3 className="font-bold text-sm text-[#DC2626] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" /> Request Account Deletion
                </h3>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Optional reason for leaving..."
                  className="w-full bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 rounded-xl px-4 py-2 text-xs"
                />
                <button type="submit" className="bg-[#DC2626] text-white px-4 py-2 rounded-xl font-bold text-xs">
                  Submit Deletion Request
                </button>
              </form>
            </div>
          </div>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              {(user?.addresses || []).map((addr) => (
                <div
                  key={addr._id}
                  className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <span className="text-xs font-black text-[#DC2626] uppercase">{addr.label}</span>
                    <p className="text-sm font-bold">{addr.address}</p>
                    <p className="text-xs text-slate-500">{addr.area}, {addr.city} • {addr.phone}</p>
                  </div>
                  <button
                    onClick={() => deleteAddress(addr._id)}
                    className="p-2 text-slate-400 hover:text-[#DC2626]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-3">
              <h2 className="font-heading font-bold text-lg flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#DC2626]" /> Add New Address
              </h2>
              <input
                type="text"
                required
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                placeholder="Label (Home, Office, Hostel)"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
              />
              <input
                type="text"
                required
                value={addrForm.address}
                onChange={(e) => setAddrForm({ ...addrForm, address: e.target.value })}
                placeholder="Street Address"
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={addrForm.area}
                  onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })}
                  placeholder="Zone / Area"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={addrForm.city}
                  onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                  placeholder="City"
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm"
                />
              </div>
              <button type="submit" className="bg-[#DC2626] text-white px-5 py-3 rounded-xl font-bold text-xs">
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'loyalty' && (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl">Loyalty Point Ledger</h2>
              <span className="bg-[#F59E0B] text-[#0F172A] px-3 py-1 rounded-full text-xs font-black">
                Balance: {loyaltyData.points} pts (= Rs. {loyaltyData.points})
              </span>
            </div>
            {(loyaltyData.transactions || []).length === 0 ? (
              <p className="text-xs text-slate-500">Order food to earn ASIA CAFE Loyalty Points automatically!</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {loyaltyData.transactions.map((tx) => (
                  <div key={tx._id} className="py-3 flex justify-between text-xs">
                    <div>
                      <p className="font-bold">{tx.description}</p>
                      <p className="text-slate-500">{new Date(tx.createdAt).toLocaleString()}</p>
                    </div>
                    <span className={`font-black ${tx.points >= 0 ? 'text-emerald-600' : 'text-[#DC2626]'}`}>
                      {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'giftcards' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-3">
                <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                  <Share2 className="w-5 h-5 text-[#DC2626]" /> Referral Rewards Program
                </h2>
                <p className="text-xs text-slate-500">
                  Share your code when friends register. You earn <strong>250 Loyalty Points</strong> on their first order!
                </p>
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-[#D97706] uppercase">Your Referral Code</p>
                    <p className="font-mono font-black text-xl text-[#DC2626] dark:text-[#F59E0B]">
                      {referralData.referralCode || user?.referralCode || 'N/A'}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p><strong>{referralData.referredCount || 0}</strong> Friends Joined</p>
                    <p className="text-emerald-600 font-bold">+{referralData.bonusPointsEarned || 0} pts earned</p>
                  </div>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await API.put('/crm/preferences', commPrefs);
                    toast.success('Communication preferences updated!');
                  } catch {
                    toast.error('Unable to update preferences');
                  }
                }}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-3"
              >
                <h3 className="font-heading font-bold text-base">Birthday & Communication Preferences</h3>
                <div>
                  <label className="block text-xs font-bold mb-1">Birth Date (for Birthday Offers)</label>
                  <input
                    type="date"
                    value={commPrefs.birthDate}
                    onChange={(e) => setCommPrefs((p) => ({ ...p, birthDate: e.target.value }))}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={commPrefs.marketingEmails} onChange={(e) => setCommPrefs((p) => ({ ...p, marketingEmails: e.target.checked }))} />
                  Promotional & Abandoned Cart Emails
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={commPrefs.smsPromos} onChange={(e) => setCommPrefs((p) => ({ ...p, smsPromos: e.target.checked }))} />
                  SMS Flash Deal Alerts
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={commPrefs.pushNotifications} onChange={(e) => setCommPrefs((p) => ({ ...p, pushNotifications: e.target.checked }))} />
                  In-App Offers & Loyalty Alerts
                </label>
                <button type="submit" className="bg-[#0F172A] dark:bg-[#F59E0B] text-white dark:text-[#0F172A] px-4 py-2 rounded-xl font-bold text-xs">
                  Save Preferences
                </button>
              </form>
            </div>

            <div className="space-y-6">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const { data } = await API.post('/crm/gift-cards', giftForm);
                    setGiftCards((prev) => [data.giftCard, ...prev]);
                    toast.success(`Gift Card ${data.giftCard.code} created!`);
                  } catch (err) {
                    toast.error(err.response?.data?.message || 'Unable to purchase gift card');
                  }
                }}
                className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-3"
              >
                <h2 className="font-heading font-bold text-lg flex items-center gap-2">
                  <Gift className="w-5 h-5 text-[#F59E0B]" /> Buy Digital Gift Card
                </h2>
                <input
                  type="number"
                  min={200}
                  max={100000}
                  required
                  value={giftForm.amount}
                  onChange={(e) => setGiftForm({ ...giftForm, amount: Number(e.target.value) })}
                  placeholder="Amount (PKR)"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs font-bold"
                />
                <input
                  type="text"
                  value={giftForm.recipientName}
                  onChange={(e) => setGiftForm({ ...giftForm, recipientName: e.target.value })}
                  placeholder="Recipient Name (Optional)"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs"
                />
                <input
                  type="email"
                  value={giftForm.recipientEmail}
                  onChange={(e) => setGiftForm({ ...giftForm, recipientEmail: e.target.value })}
                  placeholder="Recipient Email (Optional)"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2 text-xs"
                />
                <button type="submit" className="bg-[#DC2626] text-white px-5 py-2.5 rounded-xl font-bold text-xs">
                  Issue Digital Gift Card
                </button>
              </form>

              <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-3">
                <h3 className="font-bold text-sm">My Gift Cards ({giftCards.length})</h3>
                {giftCards.length === 0 ? (
                  <p className="text-xs text-slate-500">No digital gift cards yet.</p>
                ) : (
                  <div className="space-y-2">
                    {giftCards.map((gc) => (
                      <div key={gc._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 flex justify-between items-center text-xs">
                        <div>
                          <p className="font-mono font-black text-[#DC2626]">{gc.code}</p>
                          <p className="text-[11px] text-slate-500">{gc.recipientName || 'Self / Gift'}</p>
                        </div>
                        <span className="font-black text-emerald-600">Rs. {gc.balancePKR}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-xl">Inbox Notifications</h2>
              <button onClick={markAllRead} className="text-xs font-bold text-[#DC2626] hover:underline">
                Mark all read
              </button>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">All caught up! No notifications yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {notifications.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => markNotificationRead(n._id)}
                    className="py-3 flex items-start justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <p className="font-bold text-sm">{n.title}</p>
                      <p className="text-xs text-slate-500">{n.message}</p>
                    </div>
                    {n.isRead ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shrink-0 mt-1" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'recent' && (
          <div className="space-y-4">
            <h2 className="font-heading font-bold text-xl">Recently Viewed Dishes</h2>
            {recentProducts.length === 0 ? (
              <div className="bg-white dark:bg-[#1E293B] rounded-2xl p-8 text-center text-xs text-slate-500">
                No recently viewed items yet. <Link to="/menu" className="text-[#DC2626] underline">Explore Menu</Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {recentProducts.slice(0, 8).map((prod) => (
                  <FoodCard key={prod._id} product={prod} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyAccount;
