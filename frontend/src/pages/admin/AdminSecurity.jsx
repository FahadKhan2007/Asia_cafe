import React, { useState, useEffect } from 'react';
import { ShieldAlert, KeyRound, LogOut, Building2, Plus, CheckCircle2 } from 'lucide-react';
import API from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const AdminSecurity = () => {
  const { user, refreshUser, logout } = useAuth();
  const { toast } = useToast();

  const [setupData, setSetupData] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState([]);
  const [disableForm, setDisableForm] = useState({ password: '', totpCode: '' });

  const [tenants, setTenants] = useState([]);
  const [tenantForm, setTenantForm] = useState({ name: '', slug: '', tagline: 'Delicious Food, Delivered Fresh!' });

  const loadTenants = async () => {
    try {
      const { data } = await API.get('/tenants');
      setTenants(data.tenants || []);
    } catch {
      // ignore for non-super_admin
    }
  };

  useEffect(() => {
    loadTenants();
  }, []);

  const handleStart2FA = async () => {
    try {
      const { data } = await API.post('/auth/2fa/setup');
      setSetupData(data);
      toast.info('Add the secret key to Google Authenticator or Authy, then verify the 6-digit code.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to start 2FA setup');
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    try {
      const { data } = await API.post('/auth/2fa/verify', { totpCode });
      setRecoveryCodes(data.recoveryCodes || []);
      setSetupData(null);
      setTotpCode('');
      refreshUser();
      toast.success('Two-Factor Authentication enabled!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid verification code');
    }
  };

  const handleDisable2FA = async (e) => {
    e.preventDefault();
    try {
      await API.post('/auth/2fa/disable', disableForm);
      setDisableForm({ password: '', totpCode: '' });
      refreshUser();
      toast.info('Two-Factor Authentication disabled.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to disable 2FA');
    }
  };

  const handleRevokeAllSessions = async () => {
    try {
      await API.post('/auth/logout-all');
      toast.info('All sessions revoked! Signing out...');
      logout();
    } catch {
      toast.error('Failed to revoke sessions');
    }
  };

  const handleCreateTenant = async (e) => {
    e.preventDefault();
    try {
      await API.post('/tenants', tenantForm);
      setTenantForm({ name: '', slug: '', tagline: 'Delicious Food, Delivered Fresh!' });
      toast.success('New restaurant tenant provisioned with isolated settings!');
      loadTenants();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create tenant');
    }
  };

  return (
    <div className="space-y-8 max-w-5xl">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <ShieldAlert className="w-6 h-6 text-[#DC2626]" /> Security, 2FA & Multi-Tenant Management
        </h1>
        <p className="text-xs text-slate-500">TOTP Two-Factor Authentication, Session Revocation & Restaurant Tenant Isolation</p>
      </div>

      {/* 2FA & Session Control */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-lg flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#F59E0B]" /> Admin 2FA (TOTP)
            </h2>
            <span className={`text-xs font-black px-2.5 py-0.5 rounded-full ${user?.twoFactorEnabled ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
              {user?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </span>
          </div>

          {!user?.twoFactorEnabled && !setupData && (
            <button onClick={handleStart2FA} className="bg-[#DC2626] text-white px-5 py-2.5 rounded-xl text-xs font-bold">
              Enroll TOTP Authenticator
            </button>
          )}

          {setupData && (
            <form onSubmit={handleVerify2FA} className="space-y-3 text-xs">
              <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 space-y-1">
                <p className="font-bold text-[#DC2626]">Secret Key (Base32):</p>
                <p className="font-mono break-all select-all">{setupData.secret}</p>
              </div>
              <input
                type="text"
                required
                placeholder="Enter 6-digit code from Authenticator"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5"
              />
              <button type="submit" className="bg-emerald-600 text-white px-5 py-2.5 rounded-xl font-bold">
                Verify & Enable 2FA
              </button>
            </form>
          )}

          {recoveryCodes.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-xs space-y-2">
              <p className="font-black text-[#D97706] flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Save these one-time Recovery Codes securely:
              </p>
              <div className="grid grid-cols-2 gap-1 font-mono font-bold">
                {recoveryCodes.map((c) => <span key={c}>{c}</span>)}
              </div>
            </div>
          )}

          {user?.twoFactorEnabled && (
            <form onSubmit={handleDisable2FA} className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <p className="font-bold text-slate-500">Disable 2FA (Requires Password Re-Authentication)</p>
              <input type="password" required placeholder="Current Password" value={disableForm.password} onChange={(e) => setDisableForm({ ...disableForm, password: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2" />
              <input type="text" required placeholder="6-digit TOTP or Recovery Code" value={disableForm.totpCode} onChange={(e) => setDisableForm({ ...disableForm, totpCode: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2" />
              <button type="submit" className="bg-red-100 text-[#DC2626] px-4 py-2 rounded-xl font-bold">
                Disable 2FA
              </button>
            </form>
          )}
        </div>

        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
          <h2 className="font-heading font-bold text-lg flex items-center gap-2">
            <LogOut className="w-5 h-5 text-[#DC2626]" /> Session Control
          </h2>
          <p className="text-xs text-slate-500">
            Revoking sessions increments your cryptographic token version on the server, invalidating every existing Bearer JWT and HttpOnly cookie across all devices immediately.
          </p>
          <button onClick={handleRevokeAllSessions} className="bg-[#0F172A] dark:bg-[#DC2626] text-white px-5 py-3 rounded-xl text-xs font-black">
            Revoke All Active Sessions
          </button>
        </div>
      </div>

      {/* Super Admin Tenant Management */}
      {['super_admin', 'admin'].includes(user?.role) && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-4">
          <h2 className="font-heading font-bold text-lg flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#F59E0B]" /> Multi-Restaurant Tenants ({tenants.length})
          </h2>
          <form onSubmit={handleCreateTenant} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input type="text" required placeholder="Restaurant Name" value={tenantForm.name} onChange={(e) => setTenantForm({ ...tenantForm, name: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
            <input type="text" required placeholder="unique-slug" value={tenantForm.slug} onChange={(e) => setTenantForm({ ...tenantForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-mono" />
            <input type="text" placeholder="Tagline" value={tenantForm.tagline} onChange={(e) => setTenantForm({ ...tenantForm, tagline: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
            <button type="submit" className="bg-[#DC2626] text-white rounded-xl font-bold px-4 py-2.5 inline-flex items-center justify-center gap-1.5">
              <Plus className="w-4 h-4" /> Provision Tenant
            </button>
          </form>

          {tenants.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {tenants.map((t) => (
                <div key={t._id} className="py-3 flex justify-between items-center">
                  <div>
                    <p className="font-bold text-sm">{t.name} <span className="font-mono text-xs text-slate-500">({t.slug})</span></p>
                    <p className="text-slate-500">{t.currency} • Tax {t.taxPercentage}%</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold ${t.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-[#DC2626]'}`}>
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminSecurity;
