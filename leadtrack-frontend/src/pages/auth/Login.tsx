import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, AlertCircle, LogIn, Database } from 'lucide-react';
import { AuthLayout } from '../../layouts/AuthLayout';
import { useAuth } from '../../context/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { DEMO_ACCOUNTS } from '../../lib/demoStore';
import { getHomeRouteForRole } from '../../utils/roles';

export const Login: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }
    setLoading(true);
    try {
      const ctx = await login(email, password);
      navigate(getHomeRouteForRole(ctx.profile.role), { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  };

  return (
    <AuthLayout>
      {/* Mobile Brand Header */}
      <div className="lg:hidden flex items-center gap-2.5 mb-8">
        <div className="w-10 h-10 rounded-xl bg-brand-navy flex items-center justify-center shadow-sm">
          <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none" aria-hidden="true">
            <path d="M8 26V10h4.5v12.5H20V26H8z" fill="#FFFFFF" />
            <path d="M21 26l4-10 3 6 3-8" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="30" cy="11" r="2.6" fill="#18865A" />
          </svg>
        </div>
        <div>
          <p className="text-xl font-bold text-ink-main tracking-tight leading-none">LeadTrack</p>
          <p className="text-xs text-ink-secondary mt-0.5">Enterprise Lead &amp; Team CRM</p>
        </div>
      </div>

      <div className="lt-card p-6 sm:p-8 shadow-elevated">
        <div className="mb-6">
          <h2 className="text-xl font-semibold text-ink-main tracking-tight">Sign in to LeadTrack</h2>
          <p className="text-sm text-ink-secondary mt-1">
            Enter your authorized account credentials to access your dashboard.
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-status-danger-bg border border-red-200 text-sm text-status-danger">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
          <div>
            <label htmlFor="login-email" className="lt-label">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="lt-input pl-9"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="lt-label">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="lt-input pl-9 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink-main"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="lt-btn-primary w-full py-2.5">
            <LogIn className="w-4 h-4" />
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-xs text-center text-ink-muted">
          No public registration. Accounts are provisioned by your Master Admin or Development Officer.
        </p>
      </div>

      {/* Shown ONLY when Supabase env vars are not configured (Local Demo Mode) */}
      {!isSupabaseConfigured && (
        <div className="mt-5 lt-card p-4 border-brand-border bg-brand-soft/40">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand-navy mb-2">
            <Database className="w-3.5 h-3.5 text-brand-primary" />
            <span>Local Demo Mode – Quick Sample Accounts</span>
          </div>
          <p className="text-[11px] text-ink-secondary mb-3">
            Supabase environment variables are not set yet. Select a sample account to evaluate all roles locally (password: <code className="font-mono text-ink-main">Password@123</code>).
          </p>
          <div className="space-y-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemoAccount(acc.email, acc.password)}
                className="w-full text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-brand-primary transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-ink-main truncate">{acc.roleLabel}</p>
                  <p className="text-[11px] text-ink-muted truncate">{acc.email}</p>
                </div>
                <span className="text-[11px] font-medium text-brand-primary shrink-0">Use</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  );
};
