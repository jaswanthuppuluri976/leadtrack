import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Power, Eye, ArrowRightLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createAgent,
  getAgents,
  setAgentActiveStatus,
  updateAgent,
  type AgentWithStats,
} from '../../services/agentService';
import { getLeads, reassignLeads } from '../../services/leadService';
import type { EnrichedLead } from '../../types';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { SearchBar } from '../../components/common/SearchBar';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatINR } from '../../utils/formatters';

export const MyAgents: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [agents, setAgents] = useState<AgentWithStats[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AgentWithStats | null>(null);
  const [viewing, setViewing] = useState<AgentWithStats | null>(null);
  const [toggleTarget, setToggleTarget] = useState<AgentWithStats | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [fromAgentId, setFromAgentId] = useState('');
  const [toAgentId, setToAgentId] = useState('');
  const [bulkConfirm, setBulkConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [territory, setTerritory] = useState('');
  const [password, setPassword] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [a, l] = await Promise.all([getAgents(user), getLeads(user)]);
      setAgents(a);
      setLeads(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team agents.');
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
    setTerritory('');
    setPassword('');
    setFormOpen(true);
  };

  const openEdit = (a: AgentWithStats) => {
    setEditing(a);
    setFullName(a.profile.full_name);
    setEmail(a.profile.email);
    setMobile(a.profile.mobile);
    setTerritory(a.territory);
    setPassword('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      if (editing) {
        await updateAgent(user, editing.id, { full_name: fullName, mobile, territory });
        showToast('Agent updated.', 'success');
      } else {
        // Automatically belongs to authenticated DO
        await createAgent(user, {
          full_name: fullName,
          email,
          mobile,
          password,
          territory,
          do_id: user.doRecord?.id ?? null,
        });
        showToast('Agent added to your team.', 'success');
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save agent.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async () => {
    if (!user || !toggleTarget) return;
    setSaving(true);
    try {
      await setAgentActiveStatus(user, toggleTarget.id, !toggleTarget.is_active);
      showToast(
        `${toggleTarget.profile.full_name} ${toggleTarget.is_active ? 'deactivated. Leads preserved for reassignment.' : 'reactivated.'}`,
        'success'
      );
      setToggleTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const fromAgentLeads = leads.filter((l) => l.agent_id === fromAgentId);

  const handleBulkReassign = async () => {
    if (!user || !fromAgentId || !toAgentId) return;
    setSaving(true);
    try {
      const count = await reassignLeads(
        user,
        fromAgentLeads.map((l) => l.id),
        toAgentId,
        'Bulk team lead reassignment by Development Officer'
      );
      showToast(`Reassigned ${count} lead(s) with full history preserved.`, 'success');
      setBulkConfirm(false);
      setBulkOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk reassignment failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filtered = agents.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${a.profile.full_name} ${a.profile.email} ${a.agent_code} ${a.territory}`.toLowerCase().includes(q);
  });

  const columns: ColumnDef<AgentWithStats>[] = [
    {
      key: 'name',
      header: 'Agent',
      render: (a) => (
        <div>
          <p className="font-medium text-ink-main">{a.profile.full_name}</p>
          <p className="text-xs text-ink-muted">{a.agent_code} · {a.territory || 'General'}</p>
        </div>
      ),
    },
    { key: 'contact', header: 'Contact', render: (a) => <div className="text-xs"><p>{a.profile.email}</p><p className="text-ink-muted">{a.profile.mobile}</p></div> },
    { key: 'leads', header: 'Leads', align: 'right', render: (a) => a.lead_count },
    { key: 'issued', header: 'Issued', align: 'right', render: (a) => <span className="font-medium text-status-success">{a.policies_issued}</span> },
    { key: 'premium', header: 'Actual Prem.', align: 'right', render: (a) => formatINR(a.actual_premium) },
    {
      key: 'status',
      header: 'Status',
      render: (a) => (
        <span className={`lt-badge ${a.is_active ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger'}`}>
          {a.is_active ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="flex justify-end gap-1">
          <button type="button" onClick={() => setViewing(a)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="View Profile & Leads"><Eye className="w-4 h-4" /></button>
          <button type="button" onClick={() => openEdit(a)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="Edit"><Pencil className="w-4 h-4" /></button>
          <button type="button" onClick={() => setToggleTarget(a)} className={`p-1.5 rounded-lg hover:bg-slate-100 ${a.is_active ? 'text-status-danger' : 'text-status-success'}`} title={a.is_active ? 'Deactivate' : 'Activate'}>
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
        title="My Agents"
        subtitle="Manage agents assigned strictly to your Development Officer team."
        breadcrumb={[{ label: 'DO Portal', to: '/do/dashboard' }, { label: 'My Agents' }]}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setFromAgentId(agents[0]?.id ?? '');
                setToAgentId(agents.find((a) => a.is_active && a.id !== agents[0]?.id)?.id ?? '');
                setBulkOpen(true);
              }}
              className="lt-btn-secondary"
            >
              <ArrowRightLeft className="w-4 h-4" /> Reassign Leads
            </button>
            <button type="button" onClick={openAdd} className="lt-btn-primary">
              <Plus className="w-4 h-4" /> Add Agent
            </button>
          </>
        }
      />

      <SearchBar value={search} onChange={setSearch} placeholder="Search team agents…" className="max-w-md" />

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(a) => a.id}
        emptyMessage="No agents in your team yet. Click 'Add Agent' to create one."
        renderMobileCard={(a) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold">{a.profile.full_name}</p>
                <p className="text-xs text-ink-secondary">{a.agent_code} · {a.profile.mobile}</p>
              </div>
              <span className={`lt-badge ${a.is_active ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger'}`}>
                {a.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2 rounded-lg">
              <div>Leads: <strong>{a.lead_count}</strong></div>
              <div>Issued: <strong className="text-status-success">{a.policies_issued}</strong></div>
              <div>{formatINR(a.actual_premium)}</div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setViewing(a)} className="lt-btn-secondary flex-1 py-1.5 text-xs">View</button>
              <button type="button" onClick={() => openEdit(a)} className="lt-btn-secondary flex-1 py-1.5 text-xs">Edit</button>
              <button type="button" onClick={() => setToggleTarget(a)} className="lt-btn-secondary flex-1 py-1.5 text-xs">{a.is_active ? 'Deactivate' : 'Activate'}</button>
            </div>
          </div>
        )}
      />

      {/* Add/Edit Agent Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Agent' : 'Add Team Agent'}
        subtitle="New agents are automatically assigned to your Development Officer team."
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div><label className="lt-label">Full Name *</label><input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="lt-input" /></div>
          {!editing && <div><label className="lt-label">Email Address *</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="lt-input" /></div>}
          <div><label className="lt-label">Mobile Number *</label><input type="tel" required value={mobile} onChange={(e) => setMobile(e.target.value)} className="lt-input" /></div>
          <div><label className="lt-label">Territory</label><input type="text" value={territory} onChange={(e) => setTerritory(e.target.value)} className="lt-input" /></div>
          {!editing && <div><label className="lt-label">Temporary Password *</label><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="lt-input" placeholder="Minimum 8 characters" /></div>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Agent'}</button>
          </div>
        </form>
      </Modal>

      {/* Bulk Lead Reassignment Modal */}
      <Modal open={bulkOpen} onClose={() => setBulkOpen(false)} title="Reassign Leads Between Agents" subtitle="All lead stage history and activities are preserved." maxWidthClass="max-w-md">
        <div className="space-y-4">
          <div>
            <label className="lt-label">Existing Source Agent *</label>
            <select value={fromAgentId} onChange={(e) => setFromAgentId(e.target.value)} className="lt-select">
              {agents.map((a) => (
                <option key={a.id} value={a.id}>{a.profile.full_name} ({a.lead_count} leads){!a.is_active ? ' [Inactive]' : ''}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="lt-label">Destination Active Agent *</label>
            <select value={toAgentId} onChange={(e) => setToAgentId(e.target.value)} className="lt-select">
              <option value="">Select active agent</option>
              {agents.filter((a) => a.is_active && a.id !== fromAgentId).map((a) => (
                <option key={a.id} value={a.id}>{a.profile.full_name}</option>
              ))}
            </select>
          </div>
          <div className="p-3 rounded-lg bg-brand-soft border border-brand-border text-xs text-brand-navy">
            Leads to transfer: <strong>{fromAgentLeads.length}</strong>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setBulkOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button
              type="button"
              disabled={!fromAgentId || !toAgentId || fromAgentLeads.length === 0}
              onClick={() => setBulkConfirm(true)}
              className="lt-btn-primary"
            >
              Continue
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={bulkConfirm}
        onClose={() => setBulkConfirm(false)}
        onConfirm={handleBulkReassign}
        loading={saving}
        variant="primary"
        title="Confirm Bulk Lead Transfer"
        message={`Transfer ${fromAgentLeads.length} lead(s) to the selected active agent? Historical stage changes and activity notes will remain intact.`}
        confirmLabel="Confirm Transfer"
      />

      {/* Agent Profile & Leads */}
      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing?.profile.full_name ?? ''} subtitle={viewing?.agent_code} maxWidthClass="max-w-xl">
        {viewing && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-[11px] text-ink-muted">Leads</p><p className="text-lg font-semibold">{viewing.lead_count}</p></div>
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-[11px] text-ink-muted">Issued</p><p className="text-lg font-semibold text-status-success">{viewing.policies_issued}</p></div>
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-[11px] text-ink-muted">Actual Prem.</p><p className="text-sm font-semibold mt-1">{formatINR(viewing.actual_premium)}</p></div>
            </div>
            <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-60 overflow-y-auto">
              {leads.filter((l) => l.agent_id === viewing.id).map((l) => (
                <li key={l.id} className="p-2.5 flex items-center justify-between text-xs">
                  <div><p className="font-medium">{l.customer_name}</p><p className="text-ink-muted">{l.area} · {l.mobile}</p></div>
                  <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!toggleTarget}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggle}
        loading={saving}
        variant={toggleTarget?.is_active ? 'danger' : 'primary'}
        title={toggleTarget?.is_active ? 'Deactivate Agent?' : 'Activate Agent?'}
        message={
          toggleTarget?.is_active
            ? `${toggleTarget.profile.full_name} will lose access immediately. All their leads remain preserved and can be reassigned to an active team agent.`
            : `Restore access for ${toggleTarget?.profile.full_name}?`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
};
