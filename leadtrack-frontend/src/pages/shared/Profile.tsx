import React, { useState } from 'react';
import { Save, ShieldCheck, Building2, Mail, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { updateOwnProfile } from '../../services/authService';
import { PageHeader } from '../../components/common/StateViews';
import { getInitials, getRoleLabel } from '../../utils/roles';
import { isValidMobile } from '../../utils/formatters';

export const Profile: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.profile.full_name ?? '');
  const [mobile, setMobile] = useState(user?.profile.mobile ?? '');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      showToast('Enter a valid full name.', 'error');
      return;
    }
    if (!isValidMobile(mobile)) {
      showToast('Enter a valid 10-digit mobile number.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateOwnProfile(user.profile.id, { full_name: fullName, mobile });
      await refreshUser();
      showToast('Profile updated successfully.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <PageHeader title="My Profile" subtitle="View your account role, assignment, and contact details." />

      <div className="lt-card p-5 flex items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-brand-navy text-white text-lg font-bold flex items-center justify-center shrink-0">
          {getInitials(user.profile.full_name)}
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-ink-main truncate">{user.profile.full_name}</h2>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className="lt-badge bg-brand-soft text-brand-primary">{getRoleLabel(user.profile.role)}</span>
            <span className="lt-badge bg-status-success-bg text-status-success">
              <ShieldCheck className="w-3 h-3" /> Active
            </span>
          </div>
        </div>
      </div>

      <div className="lt-card p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="flex items-start gap-2.5">
          <Mail className="w-4 h-4 text-ink-muted mt-0.5" />
          <div><p className="text-ink-muted">Email</p><p className="font-medium text-ink-main mt-0.5">{user.profile.email}</p></div>
        </div>
        <div className="flex items-start gap-2.5">
          <Phone className="w-4 h-4 text-ink-muted mt-0.5" />
          <div><p className="text-ink-muted">Mobile</p><p className="font-medium text-ink-main mt-0.5">{user.profile.mobile}</p></div>
        </div>
        {user.doRecord && (
          <div className="flex items-start gap-2.5">
            <Building2 className="w-4 h-4 text-ink-muted mt-0.5" />
            <div><p className="text-ink-muted">Branch / Zone</p><p className="font-medium text-ink-main mt-0.5">{user.doRecord.branch_area || '—'} ({user.doRecord.do_code})</p></div>
          </div>
        )}
        {user.agentRecord && (
          <div className="flex items-start gap-2.5">
            <Building2 className="w-4 h-4 text-ink-muted mt-0.5" />
            <div>
              <p className="text-ink-muted">Assigned Development Officer</p>
              <p className="font-medium text-ink-main mt-0.5">
                {user.assignedDoProfile ? user.assignedDoProfile.full_name : 'Direct (Master Admin)'} ({user.agentRecord.agent_code})
              </p>
            </div>
          </div>
        )}
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="lt-card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-ink-main">Update Personal Details</h3>
        <div>
          <label className="lt-label">Full Name</label>
          <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="lt-input" />
        </div>
        <div>
          <label className="lt-label">Mobile Number</label>
          <input type="tel" required value={mobile} onChange={(e) => setMobile(e.target.value)} className="lt-input" />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="lt-btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
};
