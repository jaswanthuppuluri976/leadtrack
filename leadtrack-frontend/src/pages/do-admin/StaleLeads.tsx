import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Eye } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getLeads, getLeadTimeline } from '../../services/leadService';
import type { EnrichedLead, LeadActivity, LeadStageHistory } from '../../types';
import { DataTable, type ColumnDef } from '../../components/common/DataTable';
import { LeadHistory } from '../../components/leads/LeadHistory';
import { Modal } from '../../components/common/Modal';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatISTDate, formatISTDateTime } from '../../utils/dateIST';

export const StaleLeads: React.FC = () => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<EnrichedLead | null>(null);
  const [timeline, setTimeline] = useState<{ history: LeadStageHistory[]; activities: LeadActivity[] }>({ history: [], activities: [] });

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const list = await getLeads(user, { staleOnly: true });
      setLeads(list.sort((a, b) => b.days_since_activity - a.days_since_activity));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stale leads.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const openLead = async (l: EnrichedLead) => {
    if (!user) return;
    setSelected(l);
    setTimeline(await getLeadTimeline(user, l.id));
  };

  const columns: ColumnDef<EnrichedLead>[] = [
    { key: 'customer', header: 'Customer Name', render: (l) => <span className="font-medium text-ink-main">{l.customer_name}</span> },
    { key: 'agent', header: 'Assigned Agent', render: (l) => <span className="text-xs">{l.agent_name}</span> },
    { key: 'stage', header: 'Current Stage', render: (l) => <span className="lt-badge text-white" style={{ backgroundColor: l.stage_color }}>{l.stage_name}</span> },
    { key: 'last', header: 'Last Activity', render: (l) => <span className="text-xs">{formatISTDateTime(l.last_activity_at)}</span> },
    {
      key: 'days',
      header: 'Days Since Activity',
      align: 'right',
      render: (l) => (
        <span className="lt-badge bg-status-warning-bg text-status-warning border border-amber-200">
          <AlertTriangle className="w-3 h-3" /> {l.days_since_activity} days
        </span>
      ),
    },
    { key: 'follow', header: 'Next Follow-up', render: (l) => <span className="text-xs">{formatISTDate(l.next_follow_up_date)}</span> },
    {
      key: 'actions',
      header: 'View',
      align: 'right',
      render: (l) => (
        <button type="button" onClick={() => void openLead(l)} className="p-1.5 rounded-lg hover:bg-slate-100 text-ink-secondary">
          <Eye className="w-4 h-4" />
        </button>
      ),
    },
  ];

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Stale Leads"
        subtitle="Open leads with no stage change, note, visit, or follow-up update for 14+ days. Issued and Lost leads are never stale."
        breadcrumb={[{ label: 'DO Portal', to: '/do/dashboard' }, { label: 'Stale Leads' }]}
      />

      {leads.length === 0 ? (
        <EmptyState title="No stale leads!" description="Every open lead in your team has had recent activity within the last 14 days." />
      ) : (
        <DataTable
          data={leads}
          columns={columns}
          keyExtractor={(l) => l.id}
          renderMobileCard={(l) => (
            <div className="space-y-2">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="text-sm font-semibold">{l.customer_name}</p>
                  <p className="text-xs text-ink-secondary">{l.agent_name} · {l.stage_name}</p>
                </div>
                <span className="lt-badge bg-status-warning-bg text-status-warning">{l.days_since_activity}d</span>
              </div>
              <p className="text-xs text-ink-muted">Last activity: {formatISTDateTime(l.last_activity_at)}</p>
              <button type="button" onClick={() => void openLead(l)} className="lt-btn-secondary w-full py-1.5 text-xs">View Timeline</button>
            </div>
          )}
        />
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.customer_name ?? ''} maxWidthClass="max-w-2xl">
        <LeadHistory history={timeline.history} activities={timeline.activities} />
      </Modal>
    </div>
  );
};
