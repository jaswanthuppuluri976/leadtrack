import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, AlertCircle, Trash2, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getLeads } from '../../services/leadService';
import { getStages } from '../../services/configService';
import type { EnrichedLead, LeadStage } from '../../types';
import { SearchBar } from '../../components/common/SearchBar';
import { LeadCard } from '../../components/leads/LeadCard';
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';

export const MyLeads: React.FC = () => {
  const { user, offlineLeads, isOnline, syncOfflineLeads, syncingOffline, dismissOfflineLead } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState(searchParams.get('stage') ?? 'all');
  const [sortBy, setSortBy] = useState<'newest' | 'followup'>('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [l, s] = await Promise.all([
        getLeads(user, { search, stageId: stageFilter }),
        getStages(),
      ]);
      setLeads(l);
      setStages(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load your leads.');
    } finally {
      setLoading(false);
    }
  }, [user, search, stageFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const sorted = [...leads].sort((a, b) => {
    if (sortBy === 'followup') {
      if (!a.next_follow_up_date && !b.next_follow_up_date) return 0;
      if (!a.next_follow_up_date) return 1;
      if (!b.next_follow_up_date) return -1;
      return a.next_follow_up_date.localeCompare(b.next_follow_up_date);
    }
    return b.created_at.localeCompare(a.created_at);
  });

  const handleSyncNow = async () => {
    const res = await syncOfflineLeads();
    showToast(
      `Synced ${res.synced}, Conflicts ${res.conflicts}, Failed ${res.failed}.`,
      res.conflicts > 0 || res.failed > 0 ? 'warning' : 'success'
    );
    await load();
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="My Leads"
        subtitle="Manage your personal customer leads, stages, and follow-up schedule."
        actions={
          <button type="button" onClick={() => navigate('/agent/leads/new')} className="lt-btn-primary">
            <Plus className="w-4 h-4" /> Add Lead
          </button>
        }
      />

      {/* Offline Queue / Duplicate Conflict Resolution */}
      {offlineLeads.length > 0 && (
        <div className="lt-card p-4 border-amber-200 bg-status-warning-bg/70 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-xs font-semibold text-amber-900 uppercase tracking-wider">
              Offline Queue ({offlineLeads.length})
            </h3>
            {isOnline && (
              <button type="button" disabled={syncingOffline} onClick={() => void handleSyncNow()} className="lt-btn-primary py-1.5 px-3 text-xs">
                <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
                Sync Pending
              </button>
            )}
          </div>
          <div className="space-y-2">
            {offlineLeads.map((item) => (
              <div key={item.client_temp_id} className="bg-white border border-amber-200 rounded-lg p-3 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-ink-main">{item.customer_name} · {item.mobile}</p>
                  <p className="text-ink-secondary">{item.area}</p>
                  {item.sync_status === 'conflict' && (
                    <p className="mt-1 flex items-center gap-1 text-status-danger font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {item.sync_error || 'Duplicate mobile conflict in your team.'}
                    </p>
                  )}
                  {item.sync_status === 'error' && (
                    <p className="mt-1 text-status-danger">{item.sync_error}</p>
                  )}
                  {item.sync_status === 'pending' && (
                    <p className="mt-1 text-amber-700 font-medium">Pending synchronization</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissOfflineLead(item.client_temp_id)}
                  className="p-1.5 text-ink-muted hover:text-status-danger rounded"
                  title="Remove draft"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search, Stage Filter & Follow-up Sort */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <SearchBar value={search} onChange={setSearch} placeholder="Search name, mobile, area…" className="flex-1" />
        <select value={stageFilter} onChange={(e) => setStageFilter(e.target.value)} className="lt-select sm:w-44">
          <option value="all">All Stages</option>
          {stages.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as 'newest' | 'followup')} className="lt-select sm:w-44">
          <option value="newest">Sort: Newest First</option>
          <option value="followup">Sort: Next Follow-up</option>
        </select>
      </div>

      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : sorted.length === 0 ? (
        <EmptyState
          title="No leads found"
          description="Try adjusting your search or add a new customer lead to get started."
          action={
            <button type="button" onClick={() => navigate('/agent/leads/new')} className="lt-btn-primary">
              <Plus className="w-4 h-4" /> Add New Lead
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {sorted.map((lead) => (
            <LeadCard key={lead.id} lead={lead} onClick={() => navigate(`/agent/leads/${lead.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
};
