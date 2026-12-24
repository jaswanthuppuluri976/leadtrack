import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Power, Eye } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createAgent,
  getAgents,
  getDevelopmentOfficers,
  setAgentActiveStatus,
  updateAgent,
  type AgentWithStats,
  type DOWithStats,
} from '../../services/agentService';
import { getLeads } from '../../services/leadService';
import type { EnrichedLead } from '../../types';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { SearchBar } from '../../components/common/SearchBar';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatINR } from '../../utils/formatters';

export const AgentManagement: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [agents, setAgents] = useState<AgentWithStats[]>([]);
  const [dos, setDos] = useState<DOWithStats[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [doFilter, setDoFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AgentWithStats | null>(null);
  const [viewing, setViewing] = useState<AgentWithStats | null>(null);
  const [toggleTarget, setToggleTarget] = useState<AgentWithStats | null>(null);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [territory, setTerritory] = useState('');
  const [doId, setDoId] = useState<string>('direct');
  const [password, setPassword] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [a, d, l] = await Promise.all([
        getAgents(user),
        getDevelopmentOfficers(user),
        getLeads(user),
      ]);
      setAgents(a);
      setDos(d);
      setLeads(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load agents.');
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
    setDoId(dos.find((d) => d.is_active)?.id ?? 'direct');
    setPassword('');
    setFormOpen(true);
  };

  const openEdit = (a: AgentWithStats) => {
    setEditing(a);
    setFullName(a.profile.full_name);
    setEmail(a.profile.email);
    setMobile(a.profile.mobile);
    setTerritory(a.territory);
    setDoId(a.do_id ?? 'direct');
    setPassword('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      const resolvedDo = doId === 'direct' ? null : doId;
      if (editing) {
        await updateAgent(user, editing.id, {
          full_name: fullName,
          mobile,
          territory,
          do_id: resolvedDo,
        });
        showToast('Agent updated successfully.', 'success');
      } else {
        await createAgent(user, {
          full_name: fullName,
          email,
          mobile,
          password,
          territory,
          do_id: resolvedDo,
        });
        showToast('Agent created successfully.', 'success');
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save agent.', 'error');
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
        `${toggleTarget.profile.full_name} ${toggleTarget.is_active ? 'deactivated (leads preserved)' : 'reactivated'}.`,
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

  const filtered = agents.filter((a) => {
    if (doFilter === 'direct' && a.do_id !== null) return false;
    if (doFilter !== 'all' && doFilter !== 'direct' && a.do_id !== doFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${a.profile.full_name} ${a.profile.email} ${a.agent_code} ${a.do_name} ${a.territory}`.toLowerCase().includes(q);
  });

  const columns: ColumnDef<AgentWithStats>[] = [
    {
      key: 'agent',
      header: 'Agent',
      render: (a) => (
        <div>
          <p className="font-medium text-ink-main">{a.profile.full_name}</p>
          <p className="text-xs text-ink-muted">{a.agent_code} · {a.territory || 'General'}</p>
        </div>
      ),
    },
    { key: 'do', header: 'Assigned DO', render: (a) => <span className="text-xs">{a.do_name}</span> },
    { key: 'contact', header: 'Contact', render: (a) => <div className="text-xs"><p>{a.profile.email}</p><p className="text-ink-muted">{a.profile.mobile}</p></div> },
    { key: 'leads', header: 'Leads', align: 'right', render: (a) => a.lead_count },
    { key: 'issued', header: 'Issued', align: 'right', render: (a) => <span className="text-status-success font-medium">{a.policies_issued}</span> },
    { key: 'premium', header: 'Actual Prem.', align: 'right', render: (a) => <span className="font-medium">{formatINR(a.actual_premium)}</span> },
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
        <div className="flex items-center justify-end gap-1">
          <button type="button" onClick={() => setViewing(a)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="View Details"><Eye className="w-4 h-4" /></button>
          <button type="button" onClick={() => openEdit(a)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="Edit / Reassign DO"><Pencil className="w-4 h-4" /></button>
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
        title="Agent Management"
        subtitle="Manage all agents across Development Officers and direct Master Admin agents."
        breadcrumb={[{ label: 'Master Admin', to: '/master-admin/dashboard' }, { label: 'Agents' }]}
        actions={
          <button type="button" onClick={openAdd} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Add Agent
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <SearchBar value={search} onChange={setSearch} placeholder="Search agents by name, code, territory…" className="flex-1 max-w-md" />
        <select value={doFilter} onChange={(e) => setDoFilter(e.target.value)} className="lt-select sm:w-64">
          <option value="all">All Development Officers</option>
          <option value="direct">Direct (Master Admin)</option>
          {dos.map((d) => (
            <option key={d.id} value={d.id}>{d.profile.full_name}</option>
          ))}
        </select>
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(a) => a.id}
        emptyMessage="No agents match your search."
        renderMobileCard={(a) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-semibold text-ink-main">{a.profile.full_name}</p>
                <p className="text-xs text-ink-secondary">{a.do_name} · {a.agent_code}</p>
              </div>
              <span className={`lt-badge ${a.is_active ? 'bg-status-success-bg text-status-success' : 'bg-status-danger-bg text-status-danger'}`}>
                {a.is_active ? 'Active' : 'Inactive'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg">
              <div><span className="text-ink-muted block">Leads</span><strong>{a.lead_count}</strong></div>
              <div><span className="text-ink-muted block">Issued</span><strong className="text-status-success">{a.policies_issued}</strong></div>
              <div><span className="text-ink-muted block">Premium</span><strong>{formatINR(a.actual_premium)}</strong></div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setViewing(a)} className="lt-btn-secondary flex-1 py-1.5 text-xs">View</button>
              <button type="button" onClick={() => openEdit(a)} className="lt-btn-secondary flex-1 py-1.5 text-xs">Edit</button>
              <button type="button" onClick={() => setToggleTarget(a)} className="lt-btn-secondary flex-1 py-1.5 text-xs">{a.is_active ? 'Deactivate' : 'Activate'}</button>
            </div>
          </div>
        )}
      />

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Agent' : 'Create Agent'}>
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
            <input type="tel" required value={mobile} onChange={(e) => setMobile(e.target.value)} className="lt-input" />
          </div>
          <div>
            <label className="lt-label">Territory / Area</label>
            <input type="text" value={territory} onChange={(e) => setTerritory(e.target.value)} className="lt-input" />
          </div>
          <div>
            <label className="lt-label">Assigned Development Officer</label>
            <select value={doId} onChange={(e) => setDoId(e.target.value)} className="lt-select">
              <option value="direct">Direct (Master Admin)</option>
              {dos.filter((d) => d.is_active || d.id === editing?.do_id).map((d) => (
                <option key={d.id} value={d.id}>{d.profile.full_name} ({d.branch_area})</option>
              ))}
            </select>
            {editing && (
              <p className="mt-1 text-[11px] text-ink-muted">Moving an agent to another DO transfers their assigned leads to the new team.</p>
            )}
          </div>
          {!editing && (
            <div>
              <label className="lt-label">Temporary Password *</label>
              <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="lt-input" placeholder="Minimum 8 characters" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Agent'}</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing?.profile.full_name ?? 'Agent Details'}
        subtitle={viewing ? `${viewing.agent_code} · ${viewing.do_name}` : undefined}
        maxWidthClass="max-w-xl"
      >
        {viewing && (() => {
          const agLeads = leads.filter((l) => l.agent_id === viewing.id);
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Leads</p><p className="text-lg font-semibold">{viewing.lead_count}</p></div>
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Issued</p><p className="text-lg font-semibold text-status-success">{viewing.policies_issued}</p></div>
                <div className="p-3 rounded-lg bg-slate-50"><p className="text-[11px] text-ink-muted">Premium</p><p className="text-sm font-semibold mt-1">{formatINR(viewing.actual_premium)}</p></div>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-2">Assigned Leads ({agLeads.length})</h4>
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-60 overflow-y-auto">
                  {agLeads.length === 0 ? (
                    <li className="p-3 text-xs text-ink-muted text-center">No leads assigned.</li>
                  ) : (
                    agLeads.map((l) => (
                      <li key={l.id} className="p-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-ink-main">{l.customer_name}</p>
                          <p className="text-ink-muted">{l.area} · {l.product_name}</p>
                        </div>
                        <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>
          );
        })()}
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
            ? `${toggleTarget.profile.full_name} will immediately lose login access. All existing leads will be preserved and can be reassigned.`
            : `Restore login access for ${toggleTarget?.profile.full_name}?`
        }
        confirmLabel={toggleTarget?.is_active ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
};
