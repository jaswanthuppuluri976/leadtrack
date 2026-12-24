import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, ArrowRightLeft, History } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getAgents, getDevelopmentOfficers, type AgentWithStats, type DOWithStats } from '../../services/agentService';
import { getLeadSources, getProducts, getStages } from '../../services/configService';
import { changeLeadStage, getLeads, getLeadTimeline, reassignLeads } from '../../services/leadService';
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

export const AllLeads: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [dos, setDos] = useState<DOWithStats[]>([]);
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
    doId: 'all',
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
  const [reassignReason, setReassignReason] = useState('');
  const [pendingWonStage, setPendingWonStage] = useState<LeadStage | null>(null);
  const [actualPremiumInput, setActualPremiumInput] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [l, d, a, st, pr, sr] = await Promise.all([
        getLeads(user, filters),
        getDevelopmentOfficers(user),
        getAgents(user),
        getStages(),
        getProducts(),
        getLeadSources(),
      ]);
      setLeads(l);
      setDos(d);
      setAgents(a);
      setStages(st);
      setProducts(pr);
      setSources(sr);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leads.');
    } finally {
      setLoading(false);
    }
  }, [user, filters]);

  useEffect(() => {
    void load();
  }, [load]);

  const areas = useMemo(
    () => Array.from(new Set(leads.map((l) => l.area).filter(Boolean))).sort(),
    [leads]
  );

  const openDetails = async (lead: EnrichedLead) => {
    if (!user) return;
    setSelectedLead(lead);
    const tl = await getLeadTimeline(user, lead.id);
    setTimeline(tl);
  };

  const handleStageClick = async (stage: LeadStage) => {
    if (!user || !selectedLead) return;
    if (stage.stage_type === 'won') {
      setActualPremiumInput(String(selectedLead.expected_annual_premium));
      setPendingWonStage(stage);
      return;
    }
    try {
      const updated = await changeLeadStage(user, selectedLead.id, stage.id);
      setSelectedLead(updated);
      const tl = await getLeadTimeline(user, updated.id);
      setTimeline(tl);
      showToast(`Stage updated to ${stage.name}.`, 'success');
      void load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to change stage.', 'error');
    }
  };

  const confirmWonStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedLead || !pendingWonStage) return;
    try {
      const updated = await changeLeadStage(user, selectedLead.id, pendingWonStage.id, {
        actualPremium: Number(actualPremiumInput),
      });
      setSelectedLead(updated);
      setPendingWonStage(null);
      const tl = await getLeadTimeline(user, updated.id);
      setTimeline(tl);
      showToast('Policy issued and actual premium recorded.', 'success');
      void load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid premium.', 'error');
    }
  };

  const handleReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !reassignTarget || !destAgentId) return;
    setSaving(true);
    try {
      await reassignLeads(user, [reassignTarget.id], destAgentId, reassignReason || 'Master Admin reassignment');
      showToast('Lead reassigned with full history preserved.', 'success');
      setReassignTarget(null);
      setReassignReason('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reassignment failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    exportToCSV(
      `leadtrack-all-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Customer Name', 'Mobile', 'Area', 'DO', 'Agent', 'Product', 'Source', 'Expected Premium', 'Actual Premium', 'Stage', 'Follow-up Date'],
      leads.map((l) => [
        l.customer_name,
        l.mobile,
        l.area,
        l.do_name,
        l.agent_name,
        l.product_name,
        l.source_name,
        l.expected_annual_premium,
        l.actual_annual_premium ?? '',
        l.stage_name,
        l.next_follow_up_date ?? '',
      ])
    );
    showToast(`Exported ${leads.length} lead(s) to CSV.`, 'success');
  };

  const columns: ColumnDef<EnrichedLead>[] = [
    { key: 'customer', header: 'Customer Name', render: (l) => <span className="font-medium text-ink-main">{l.customer_name}</span> },
    { key: 'mobile', header: 'Mobile', render: (l) => <span className="text-xs">{l.mobile}</span> },
    { key: 'area', header: 'Area', render: (l) => <span className="text-xs">{l.area}</span> },
    { key: 'do', header: 'DO', render: (l) => <span className="text-xs">{l.do_name}</span> },
    { key: 'agent', header: 'Agent', render: (l) => <span className="text-xs">{l.agent_name}</span> },
    { key: 'product', header: 'Product', render: (l) => <span className="text-xs">{l.product_name}</span> },
    { key: 'expected', header: 'Expected Prem.', align: 'right', render: (l) => <span className="text-xs font-medium">{formatINR(l.expected_annual_premium)}</span> },
    {
      key: 'stage',
      header: 'Stage',
      render: (l) => (
        <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span>
      ),
    },
    { key: 'followup', header: 'Follow-up', render: (l) => <span className="text-xs">{formatISTDate(l.next_follow_up_date)}</span> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (l) => (
        <div className="flex items-center justify-end gap-1">
          <button type="button" onClick={() => void openDetails(l)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary" title="View & History">
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setReassignTarget(l);
              setDestAgentId(agents.find((a) => a.is_active && a.id !== l.agent_id)?.id ?? '');
            }}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-brand-primary"
            title="Reassign Lead"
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
        title="All Leads"
        subtitle="Global lead repository with combined filtering, history audit, reassignment, and CSV export."
        breadcrumb={[{ label: 'Master Admin', to: '/master-admin/dashboard' }, { label: 'All Leads' }]}
        actions={
          <button type="button" onClick={handleExport} disabled={leads.length === 0} className="lt-btn-secondary">
            <Download className="w-4 h-4" /> Export CSV ({leads.length})
          </button>
        }
      />

      <SearchBar
        value={filters.search ?? ''}
        onChange={(search) => setFilters((f) => ({ ...f, search }))}
        placeholder="Search by customer, mobile, area, agent, or DO…"
        className="max-w-md"
      />

      <LeadFilters
        filters={filters}
        onChange={setFilters}
        stages={stages}
        products={products}
        sources={sources}
        areas={areas}
        dos={dos}
        agents={agents}
        showDOFilter
        showAgentFilter
      />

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
          emptyMessage="No leads match the selected filters."
          renderMobileCard={(l) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink-main">{l.customer_name}</p>
                  <p className="text-xs text-ink-secondary">{l.mobile} · {l.area}</p>
                </div>
                <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span>
              </div>
              <p className="text-xs text-ink-muted">{l.agent_name} ({l.do_name}) · {formatINR(l.expected_annual_premium)}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => void openDetails(l)} className="lt-btn-secondary flex-1 py-1.5 text-xs"><History className="w-3.5 h-3.5" /> View</button>
                <button type="button" onClick={() => { setReassignTarget(l); setDestAgentId(agents.find((a) => a.is_active && a.id !== l.agent_id)?.id ?? ''); }} className="lt-btn-secondary flex-1 py-1.5 text-xs"><ArrowRightLeft className="w-3.5 h-3.5" /> Reassign</button>
              </div>
            </div>
          )}
        />
      )}

      {/* Lead Details & History Modal */}
      <Modal
        open={!!selectedLead}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.customer_name ?? 'Lead Details'}
        subtitle={selectedLead ? `${selectedLead.mobile} · ${selectedLead.area} · ${selectedLead.agent_name}` : undefined}
        maxWidthClass="max-w-3xl"
      >
        {selectedLead && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-ink-muted">Product</p><p className="font-medium mt-0.5">{selectedLead.product_name}</p></div>
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-ink-muted">Source</p><p className="font-medium mt-0.5">{selectedLead.source_name}</p></div>
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-ink-muted">Expected Prem.</p><p className="font-semibold mt-0.5">{formatINR(selectedLead.expected_annual_premium)}</p></div>
              <div className="p-3 bg-slate-50 rounded-lg"><p className="text-ink-muted">Actual Prem.</p><p className="font-semibold text-status-success mt-0.5">{selectedLead.actual_annual_premium !== null ? formatINR(selectedLead.actual_annual_premium) : '—'}</p></div>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-ink-secondary uppercase tracking-wider mb-2">Pipeline Stage</h4>
              <LeadPipeline stages={stages} currentStageId={selectedLead.stage_id} onSelectStage={handleStageClick} />
            </div>
            <LeadHistory history={timeline.history} activities={timeline.activities} />
          </div>
        )}
      </Modal>

      {/* Policy Issued Actual Premium Modal */}
      <Modal open={!!pendingWonStage} onClose={() => setPendingWonStage(null)} title="Record Actual Annual Premium" maxWidthClass="max-w-md">
        <form onSubmit={(e) => void confirmWonStage(e)} className="space-y-4">
          <p className="text-xs text-ink-secondary">
            Enter the actual issued annual premium for <strong>{selectedLead?.customer_name}</strong>. Target achievement uses actual premium.
          </p>
          <div>
            <label className="lt-label">Actual Annual Premium (₹) *</label>
            <input type="number" min="1" required value={actualPremiumInput} onChange={(e) => setActualPremiumInput(e.target.value)} className="lt-input" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPendingWonStage(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" className="lt-btn-primary">Confirm Policy Issued</button>
          </div>
        </form>
      </Modal>

      {/* Reassign Lead Modal */}
      <Modal open={!!reassignTarget} onClose={() => setReassignTarget(null)} title="Reassign Lead" subtitle={reassignTarget ? `${reassignTarget.customer_name} (currently ${reassignTarget.agent_name})` : undefined} maxWidthClass="max-w-md">
        <form onSubmit={(e) => void handleReassign(e)} className="space-y-4">
          <div>
            <label className="lt-label">Destination Active Agent *</label>
            <select required value={destAgentId} onChange={(e) => setDestAgentId(e.target.value)} className="lt-select">
              <option value="">Select active agent</option>
              {agents.filter((a) => a.is_active && a.id !== reassignTarget?.agent_id).map((a) => (
                <option key={a.id} value={a.id}>{a.profile.full_name} ({a.do_name})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="lt-label">Reason for Reassignment</label>
            <input type="text" value={reassignReason} onChange={(e) => setReassignReason(e.target.value)} className="lt-input" placeholder="e.g., Workload balancing" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReassignTarget(null)} className="lt-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="lt-btn-primary">{saving ? 'Reassigning…' : 'Confirm Reassignment'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
