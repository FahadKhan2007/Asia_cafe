import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, LogIn, Flame, AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ADMIN_ROLES = ['admin', 'super_admin', 'restaurant_admin', 'manager'];

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectPath = location.state?.from?.pathname;

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const user = await login(email, password, totpCode);
      toast.success(`Welcome back, ${user.name}!`);
      if (redirectPath) {
        navigate(redirectPath);
      } else if (ADMIN_ROLES.includes(user.role)) {
        navigate('/admin');
      } else if (user.role === 'kitchen_staff') {
        navigate('/kitchen');
      } else if (user.role === 'delivery_staff') {
        navigate('/delivery');
      } else {
        navigate('/my-account');
      }
    } catch (err) {
      if (err.response?.data?.requires2FA) {
        setRequires2FA(true);
      }
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0F172A] py-14 flex items-center justify-center px-4">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#DC2626] to-[#F59E0B] text-white flex items-center justify-center mx-auto shadow-lg">
            <Flame className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-black text-[#0F172A] dark:text-white font-heading">Welcome to ASIA CAFE</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sign in to order fresh meals, track live delivery & earn loyalty rewards
          </p>
        </div>

        <div className="bg-white dark:bg-[#1E293B] p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-lg space-y-5">
          {error && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-[#DC2626] p-3.5 rounded-2xl text-xs flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 text-sm pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-white"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">Password</label>
                <Link to="/forgot-password" className="text-xs font-bold text-[#DC2626] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 text-sm pl-10 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-white"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            {requires2FA && (
              <div>
                <label className="block text-xs font-bold text-[#DC2626] mb-1.5">
                  2FA Authenticator or Recovery Code *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="123456 or XXXX-XXXX"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 text-sm pl-10 pr-4 py-3 rounded-xl border border-[#DC2626] text-[#0F172A] dark:text-white font-mono"
                  />
                  <KeyRound className="w-4 h-4 text-[#DC2626] absolute left-3.5 top-3.5" />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{ boxSizing: 'border-box', width: '100%' }}
              className="w-full max-w-full box-border bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 text-white px-4 py-3.5 rounded-xl font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#DC2626]/25 overflow-hidden"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{loading ? 'Signing in...' : requires2FA ? 'Verify & Sign In' : 'Sign In'}</span>
            </button>
          </form>

          <p className="text-center text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-700">
            New to ASIA CAFE?{' '}
            <Link to="/register" className="text-[#DC2626] font-bold hover:underline">
              Create an Account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
