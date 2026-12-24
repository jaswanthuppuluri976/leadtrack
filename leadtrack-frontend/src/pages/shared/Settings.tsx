import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, RotateCcw, Download, Database } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { updateOwnPassword } from '../../services/authService';
import { isSupabaseConfigured } from '../../lib/supabase';
import { resetDemoDb } from '../../lib/demoStore';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { PageHeader } from '../../components/common/StateViews';

export const Settings: React.FC = () => {
  const { user, logout, offlineLeads } = useAuth();
  const { showToast } = useToast();
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();
  const navigate = useNavigate();

  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [saving, setSaving] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  if (!user) return null;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPwd !== confirmPwd) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateOwnPassword(curPwd, newPwd, user.profile.email);
      setCurPwd('');
      setNewPwd('');
      setConfirmPwd('');
      showToast('Password updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to change password.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout(true);
    navigate('/login', { replace: true });
  };

  const handleResetDemo = () => {
    resetDemoDb();
    setResetOpen(false);
    showToast('Demo sample data reset to defaults.', 'success');
    window.location.reload();
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="Settings" subtitle="Security, password management, PWA installation, and session controls." />

      {/* Password Management */}
      <form onSubmit={(e) => void handlePasswordChange(e)} className="lt-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-brand-primary" />
          <h3 className="text-sm font-semibold text-ink-main">Change Password</h3>
        </div>
        {!isSupabaseConfigured && (
          <div>
            <label className="lt-label">Current Password</label>
            <input type="password" required value={curPwd} onChange={(e) => setCurPwd(e.target.value)} className="lt-input" />
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="lt-label">New Password (min 8 chars)</label>
            <input type="password" required minLength={8} value={newPwd} onChange={(e) => setNewPwd(e.target.value)} className="lt-input" />
          </div>
          <div>
            <label className="lt-label">Confirm New Password</label>
            <input type="password" required minLength={8} value={confirmPwd} onChange={(e) => setConfirmPwd(e.target.value)} className="lt-input" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="lt-btn-primary">
            {saving ? 'Updating…' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* PWA Install Card */}
      <div className="lt-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink-main">Install LeadTrack App (PWA)</h3>
          <p className="text-xs text-ink-secondary mt-0.5">
            {isInstalled
              ? 'LeadTrack is installed in standalone mode on this device.'
              : 'Install LeadTrack to your home screen for quick one-hand mobile access and offline lead capture.'}
          </p>
        </div>
        {canInstall && (
          <button type="button" onClick={() => void promptInstall()} className="lt-btn-secondary shrink-0">
            <Download className="w-4 h-4" /> Install App
          </button>
        )}
      </div>

      {/* Environment Info & Demo Reset */}
      <div className="lt-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-brand-navy" />
          <h3 className="text-sm font-semibold text-ink-main">Data Backend Mode</h3>
        </div>
        <p className="text-xs text-ink-secondary">
          {isSupabaseConfigured
            ? 'Connected to live Supabase PostgreSQL with Row Level Security (RLS) enforcement.'
            : 'Running in Local Demo Mode with persistent browser storage. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to connect live Supabase.'}
        </p>
        {!isSupabaseConfigured && (
          <button type="button" onClick={() => setResetOpen(true)} className="lt-btn-secondary text-xs">
            <RotateCcw className="w-3.5 h-3.5" /> Reset Sample Data
          </button>
        )}
      </div>

      {/* Session Sign Out */}
      <div className="lt-card p-5 flex items-center justify-between gap-3 border-red-200">
        <div>
          <h3 className="text-sm font-semibold text-ink-main">Sign Out</h3>
          <p className="text-xs text-ink-secondary mt-0.5">
            Ends your session and clears cached private lead data from this device.
          </p>
        </div>
        <button type="button" onClick={() => setLogoutOpen(true)} className="lt-btn-danger shrink-0">
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
        title="Sign out of LeadTrack?"
        message={
          offlineLeads.length > 0
            ? `You have ${offlineLeads.length} unsynchronized offline lead(s). Signing out will clear pending drafts and cached private data.`
            : 'Confirm sign out from this device.'
        }
        confirmLabel="Sign Out"
      />

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Local Demo Data?"
        message="This will restore all sample DOs, agents, leads, meetings, and targets back to their initial state."
        confirmLabel="Reset Data"
      />
    </div>
  );
};
