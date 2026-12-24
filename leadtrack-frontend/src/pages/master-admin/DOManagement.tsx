import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Eye, Pencil, Power, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createDevelopmentOfficer,
  getAgents,
  getDevelopmentOfficers,
  setDOActiveStatus,
  updateDevelopmentOfficer,
  type AgentWithStats,
  type DOWithStats,
} from '../../services/agentService';
import { getLeads } from '../../services/leadService';
import { getTargetsVsActual } from '../../services/targetService';
import type { EnrichedLead, TargetVsActualRow } from '../../types';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { SearchBar } from '../../components/common/SearchBar';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatINR } from '../../utils/formatters';

export const DOManagement: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [dos, setDos] = useState<DOWithStats[]>([]);
  const [agents, setAgents] = useState<AgentWithStats[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [targets, setTargets] = useState<TargetVsActualRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DOWithStats | null>(null);
  const [viewing, setViewing] = useState<DOWithStats | null>(null);
  const [toggleTarget, setToggleTarget] = useState<DOWithStats | null>(null);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [branchArea, setBranchArea] = useState('');
  const [password, setPassword] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [d, a, l, t] = await Promise.all([
        getDevelopmentOfficers(user),
        getAgents(user),
        getLeads(user),
        getTargetsVsActual(user),
      ]);
      setDos(d);
      setAgents(a);
      setLeads(l);
      setTargets(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Development Officers.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditing(null);
    setFullName('');
    setEmail('');
    setMobile('');
    setBranchArea('');
    setPassword('');
    setFormOpen(true);
  };

  const openEdit = (d: DOWithStats) => {
    setEditing(d);
    setFullName(d.profile.full_name);
    setEmail(d.profile.email);
    setMobile(d.profile.mobile);
    setBranchArea(d.branch_area);
    setPassword('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      if (editing) {
        await updateDevelopmentOfficer(user, editing.id, {
          full_name: fullName,
          mobile,
          branch_area: branchArea,
        });
        showToast('Development Officer updated.', 'success');
      } else {
        await createDevelopmentOfficer(user, {
          full_name: fullName,
          email,
          mobile,
          password,
          branch_area: branchArea,
          is_active: true,
        });
        showToast('Development Officer created successfully.', 'success');
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Operation failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!user || !toggleTarget) return;
    setSaving(true);
    try {
      await setDOActiveStatus(user, toggleTarget.id, !toggleTarget.is_active);
      showToast(
        `${toggleTarget.profile.full_name} has been ${toggleTarget.is_active ? 'deactivated' : 'activated'}.`,
        'success'
      );
      setToggleTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cannot update DO status.', 'error');
      setToggleTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const filtered = dos.filter((d) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${d.profile.full_name} ${d.profile.email} ${d.branch_area} ${d.do_code}`.toLowerCase().includes(q);
  });

  const columns: ColumnDef<DOWithStats>[] = [
    {
      key: 'name',
      header: 'DO Name',
      render: (d) => (
        <div>
          <p className="font-medium text-ink-main">{d.profile.full_name}</p>
          <p className="text-xs text-ink-muted">{d.do_code} · {d.branch_area || 'General'}</p>
        </div>
      ),
    },
    { key: 'email', header: 'Email', render: (d) => <span className="text-xs">{d.profile.email}</span> },
    { key: 'mobile', header: 'Mobile', render: (d) => <span className="text-xs">{d.profile.mobile}</span> },
    { key: 'agents', header: 'Assigned Agents', align: 'right', render: (d) => `${d.active_agent_count} / ${d.agent_count}` },
    { key: 'leads', header: 'Total Leads', align: 'right', render: (d) => d.lead_count },
    { key: 'issued', header: 'Policies Issued', align: 'right', render: (d) => <span className="font-medium text-status-success">{d.policies_issued}</span> },
    {
      key: 'status',
      header: 'Status',
      render: (d) => (
        <span className={`lt-badge ${d.is_active ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger'}`}>
          {d.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (d) => (
        <div className="flex items-center justify-end gap-1">
          <button type="button" onClick={() => setViewing(d)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="View Details">
            <Eye className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => openEdit(d)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="Edit DO">
            <Pencil className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setToggleTarget(d)}
            className={`p-1.5 rounded-lg hover:bg-slate-100 ${d.is_active ? 'text-status-danger' : 'text-status-success'}`}
            title={d.is_active ? 'Deactivate' : 'Activate'}
          >
            <Power className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="DO Management"
        subtitle="Create, monitor, and manage Development Officers and their assigned teams."
        breadcrumb={[{ label: 'Master Admin', to: '/master-admin/dashboard' }, { label: 'DO Management' }]}
        actions={
          <button type="button" onClick={openAdd} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Add DO
          </button>
        }
      />

      <SearchBar value={search} onChange={setSearch} placeholder="Search by name, email, code, or branch…" className="max-w-md" />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(d) => d.id}
        emptyMessage="No Development Officers found."
        renderMobileCard={(d) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-ink-main">{d.profile.full_name}</p>
                <p className="text-xs text-ink-secondary">{d.profile.email} · {d.branch_area}</p>
              </div>
              <span className={`lt-badge ${d.is_active ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger'}`}>
                {d.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
              <div><span className="text-ink-muted block">Agents</span><strong>{d.active_agent_count}</strong></div>
              <div><span className="text-ink-muted block">Leads</span><strong>{d.lead_count}</strong></div>
              <div><span className="text-ink-muted block">Issued</span><strong className="text-status-success">{d.policies_issued}</strong></div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setViewing(d)} className="lt-btn-secondary flex-1 py-1.5 text-xs">View</button>
              <button type="button" onClick={() => openEdit(d)} className="lt-btn-secondary flex-1 py-1.5 text-xs">Edit</button>
              <button type="button" onClick={() => setToggleTarget(d)} className="lt-btn-secondary flex-1 py-1.5 text-xs">
                {d.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        )}
      />

      {/* Add / Edit DO Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Development Officer' : 'Add Development Officer'}
        subtitle="A DO can only be deactivated after all active agents are moved to another DO."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div>
            <label className="lt-label">Full Name *</label>
            <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="lt-input" />
          </div>
          {!editing && (
            <div>
              <label className="lt-label">Email Address *</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="lt-input" />
            </div>
          )}
          <div>
            <label className="lt-label">Mobile Number *</label>
            <input type="tel" required value={mobile} onChange={(e) => setMobile(e.target.value)} className="lt-input" placeholder="10-digit mobile" />
          </div>
          <div>
            <label className="lt-label">Branch / Zone</label>
            <input type="text" value={branchArea} onChange={(e) => setBranchArea(e.target.value)} className="lt-input" placeholder="e.g., North Zone – Bengaluru" />
          </div>
          {!editing && (
            <div>
              <label className="lt-label">Temporary Account Password *</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="lt-input" placeholder="Minimum 8 characters" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create DO'}</button>
          </div>
        </form>
      </Modal>

      {/* View DO Details Modal */}
      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.profile.full_name ?? 'DO Details'}
        subtitle={viewing ? `${viewing.do_code} · ${viewing.branch_area}` : undefined}
        maxWidthClass="max-w-2xl"
      >
        {viewing && (() => {
          const teamAgents = agents.filter((a) => a.do_id === viewing.id);
          const teamLeads = leads.filter((l) => l.do_id === viewing.id);
          const teamTargets = targets.filter((t) => t.do_id === viewing.id);
          const totalPremTarget = teamTargets.reduce((s, t) => s + t.premium_target, 0);
          return (
            <div className="space-y-5 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Agents</p><p className="font-semibold mt-0.5">{teamAgents.length}</p></div>
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Team Leads</p><p className="font-semibold mt-0.5">{teamLeads.length}</p></div>
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Issued</p><p className="font-semibold text-status-success mt-0.5">{viewing.policies_issued}</p></div>
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Actual Prem.</p><p className="font-semibold mt-0.5">{formatINR(viewing.actual_premium)}</p></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs border border-slate-200 rounded-lg p-3">
                <div><span className="text-ink-muted">Email: </span><span className="font-medium">{viewing.profile.email}</span></div>
                <div><span className="text-ink-muted">Mobile: </span><span className="font-medium">{viewing.profile.mobile}</span></div>
                <div><span className="text-ink-muted">Monthly Premium Target: </span><span className="font-medium">{formatINR(totalPremTarget)}</span></div>
                <div className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-status-success" /><span>Status: {viewing.is_active ? 'Active' : 'Inactive'}</span></div>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-2">Assigned Agents ({teamAgents.length})</h4>
                {teamAgents.length === 0 ? (
                  <p className="text-xs text-ink-muted">No agents assigned.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {teamAgents.map((a) => (
                      <li key={a.id} className="p-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-ink-main">{a.profile.full_name} ({a.agent_code})</p>
                          <p className="text-ink-muted">{a.territory || 'General'} · {a.lead_count} leads</p>
                        </div>
                        <span className={`lt-badge ${a.is_active ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger'}`}>
                          {a.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleStatus}
        loading={saving}
        variant={toggleTarget?.is_active ? 'danger' : 'primary'}
        title={toggleTarget?.is_active ? 'Deactivate Development Officer?' : 'Activate Development Officer?'}
        message={
          toggleTarget?.is_active
            ? `Are you sure you want to deactivate ${toggleTarget.profile.full_name}? All active agents assigned to this DO must be reassigned first.`
            : `Restore access for ${toggleTarget?.profile.full_name}?`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
};
