import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, ArrowRightLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getAgents, type AgentWithStats } from '../../services/agentService';
import { getLeadSources, getProducts, getStages } from '../../services/configService';
import { getLeads, getLeadTimeline, reassignLeads } from '../../services/leadService';
import type { EnrichedLead, LeadActivity, LeadFilterParams, LeadSource, LeadStage, LeadStageHistory, Product } from '../../types';
import { SearchBar } from '../../components/common/SearchBar';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { LeadFilters } from '../../components/leads/LeadFilters';
import { LeadHistory } from '../../components/leads/LeadHistory';
import { LeadPipeline } from '../../components/leads/LeadPipeline';
import { Modal } from '../../components/common/Modal';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { exportToCSV, formatINR } from '../../utils/formatters';
import { formatISTDate } from '../../utils/dateIST';

export const TeamLeads: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [agents, setAgents] = useState<AgentWithStats[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sources, setSources] = useState<LeadSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState<LeadFilterParams>({
    search: '',
    dateFrom: '',
    dateTo: '',
    agentId: 'all',
    stageId: 'all',
    productId: 'all',
    sourceId: 'all',
    area: 'all',
  });

  const [selectedLead, setSelectedLead] = useState<EnrichedLead | null>(null);
  const [timeline, setTimeline] = useState<{ history: LeadStageHistory[]; activities: LeadActivity[] }>({ history: [], activities: [] });
  const [reassignTarget, setReassignTarget] = useState<EnrichedLead | null>(null);
  const [destAgentId, setDestAgentId] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [l, a, st, pr, sr] = await Promise.all([
        getLeads(user, filters),
        getAgents(user),
        getStages(),
        getProducts(),
        getLeadSources(),
      ]);
      setLeads(l);
      setAgents(a);
      setStages(st);
      setProducts(pr);
      setSources(sr);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team leads.');
    } finally {
      setLoading(false);
    }
  }, [user, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const areas = useMemo(() => Array.from(new Set(leads.map((l) => l.area).filter(Boolean))).sort(), [leads]);

  const openDetails = async (l: EnrichedLead) => {
    if (!user) return;
    setSelectedLead(l);
    setTimeline(await getLeadTimeline(user, l.id));
  };

  const handleReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reassignTarget || !destAgentId) return;
    setSaving(true);
    try {
      await reassignLeads(user, [reassignTarget.id], destAgentId, reason || 'Team lead reassignment');
      showToast('Lead reassigned within team. History preserved.', 'success');
      setReassignTarget(null);
      setReason('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reassignment failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportToCSV(
      `leadtrack-team-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Customer Name', 'Mobile', 'Area', 'Agent', 'Product', 'Source', 'Expected Premium', 'Actual Premium', 'Stage', 'Follow-up Date'],
      leads.map((l) => [
        l.customer_name,
        l.mobile,
        l.area,
        l.agent_name,
        l.product_name,
        l.source_name,
        l.expected_annual_premium,
        l.actual_annual_premium ?? '',
        l.stage_name,
        l.next_follow_up_date ?? '',
      ])
    );
    showToast(`Exported ${leads.length} team lead(s).`, 'success');
  };

  const columns: ColumnDef<EnrichedLead>[] = [
    { key: 'name', header: 'Customer', render: (l) => <span className="font-medium text-ink-main">{l.customer_name}</span> },
    { key: 'mobile', header: 'Mobile', render: (l) => <span className="text-xs">{l.mobile}</span> },
    { key: 'area', header: 'Area', render: (l) => <span className="text-xs">{l.area}</span> },
    { key: 'agent', header: 'Agent', render: (l) => <span className="text-xs">{l.agent_name}</span> },
    { key: 'product', header: 'Product', render: (l) => <span className="text-xs">{l.product_name}</span> },
    { key: 'exp', header: 'Expected Prem.', align: 'right', render: (l) => <span className="text-xs font-medium">{formatINR(l.expected_annual_premium)}</span> },
    { key: 'stage', header: 'Stage', render: (l) => <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span> },
    { key: 'follow', header: 'Follow-up', render: (l) => <span className="text-xs">{formatISTDate(l.next_follow_up_date)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (l) => (
        <div className="flex justify-end gap-1">
          <button type="button" onClick={() => void openDetails(l)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="View & History"><Eye className="w-4 h-4" /></button>
          <button
            type="button"
            onClick={() => {
              setReassignTarget(l);
              setDestAgentId(agents.find((a) => a.is_active && a.id !== l.agent_id)?.id ?? '');
            }}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-brand-primary"
            title="Reassign within team"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team Leads"
        subtitle="Leads strictly belonging to agents in your Development Officer team."
        breadcrumb={[{ label: 'DO Portal', to: '/do/dashboard' }, { label: 'Team Leads' }]}
        actions={
          <button type="button" onClick={handleExport} disabled={leads.length === 0} className="lt-btn-secondary">
            <Download className="w-4 h-4" /> Export CSV ({leads.length})
          </button>
        }
      />

      <SearchBar value={filters.search ?? ''} onChange={(search) => setFilters((f) => ({ ...f, search }))} placeholder="Search team leads…" className="max-w-md" />

      <LeadFilters filters={filters} onChange={setFilters} stages={stages} products={products} sources={sources} areas={areas} agents={agents} showAgentFilter />

      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <DataTable
          data={leads}
          columns={columns}
          keyExtractor={(l) => l.id}
          page={page}
          pageSize={10}
          onPageChange={setPage}
          emptyMessage="No team leads match your filters."
          renderMobileCard={(l) => (
            <div className="space-y-2">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="text-sm font-semibold">{l.customer_name}</p>
                  <p className="text-xs text-ink-secondary">{l.agent_name} · {l.area}</p>
                </div>
                <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => void openDetails(l)} className="lt-btn-secondary flex-1 py-1.5 text-xs">View History</button>
                <button type="button" onClick={() => { setReassignTarget(l); setDestAgentId(agents.find((a) => a.is_active && a.id !== l.agent_id)?.id ?? ''); }} className="lt-btn-secondary flex-1 py-1.5 text-xs">Reassign</button>
              </div>
            </div>
          )}
        />
      )}

      <Modal open={!!selectedLead} onClose={() => setSelectedLead(null)} title={selectedLead?.customer_name ?? ''} subtitle={selectedLead ? `${selectedLead.mobile} · ${selectedLead.agent_name}` : undefined} maxWidthClass="max-w-3xl">
        {selectedLead && (
          <div className="space-y-5">
            <LeadPipeline stages={stages} currentStageId={selectedLead.stage_id} disabled />
            <LeadHistory history={timeline.history} activities={timeline.activities} />
          </div>
        )}
      </Modal>

      <Modal open={!!reassignTarget} onClose={() => setReassignTarget(null)} title="Reassign Lead Within Team" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleReassign(e)} className="space-y-4">
          <p className="text-xs text-ink-secondary">Transfer <strong>{reassignTarget?.customer_name}</strong> to another active agent in your team.</p>
          <div>
            <label className="lt-label">Destination Active Agent *</label>
            <select required value={destAgentId} onChange={(e) => setDestAgentId(e.target.value)} className="lt-select">
              <option value="">Select active agent</option>
              {agents.filter((a) => a.is_active && a.id !== reassignTarget?.agent_id).map((a) => (
                <option key={a.id} value={a.id}>{a.profile.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="lt-label">Reason</label>
            <input type="text" value={reason} onChange={(e) => setReason(e.target.value)} className="lt-input" placeholder="e.g., Agent on leave" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReassignTarget(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Saving…' : 'Confirm'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
