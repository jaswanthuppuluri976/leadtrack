import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  PhoneCall,
  CalendarClock,
  ShieldCheck,
  PlusCircle,
  MapPin,
  Handshake,
  ArrowRight,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getFollowUps, getLeads } from '../../services/leadService';
import { getTargetsVsActual } from '../../services/targetService';
import { getStages } from '../../services/configService';
import { getRecentActivities } from '../../services/reportService';
import type { EnrichedLead, FollowUp, LeadActivity, LeadStage, TargetVsActualRow } from '../../types';
import { StatCard } from '../../components/common/StatCard';
import { TargetCard } from '../../components/dashboard/TargetCard';
import { ActivityFeed } from '../../components/dashboard/ActivityFeed';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatISTDate, formatMonthLabel, getISTDateKey, getISTMonthKey } from '../../utils/dateIST';
import { formatINR } from '../../utils/formatters';

export const AgentDashboard: React.FC = () => {
  const { user, offlineLeads, isOnline, syncOfflineLeads, syncingOffline } = useAuth();
  const navigate = useNavigate();
  const curMonth = getISTMonthKey();
  const todayKey = getISTDateKey();

  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [targetRow, setTargetRow] = useState<TargetVsActualRow | null>(null);
  const [activities, setActivities] = useState<Array<LeadActivity & { customer_name?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [l, f, s, t, act] = await Promise.all([
        getLeads(user),
        getFollowUps(user),
        getStages(),
        getTargetsVsActual(user, curMonth),
        getRecentActivities(user, 5),
      ]);
      setLeads(l);
      setFollowUps(f);
      setStages(s);
      setTargetRow(t[0] ?? null);
      setActivities(act);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user, curMonth]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const contactedCount = leads.filter((l) => l.stage_name !== 'New' && l.stage_type !== 'lost').length;
  const pendingFollowUps = followUps.filter((f) => f.status === 'pending');
  const upcomingFollowUps = pendingFollowUps.filter((f) => f.scheduled_date >= todayKey).slice(0, 5);
  const issuedCount = leads.filter((l) => l.stage_type === 'won').length;

  const activeStages = [...stages].filter((s) => s.is_active && s.stage_type !== 'lost').sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Hello, ${user?.profile.full_name.split(' ')[0] ?? 'Agent'}`}
        subtitle={`${formatMonthLabel(curMonth)} (IST)${user?.assignedDoProfile ? ` · Team: ${user.assignedDoProfile.full_name}` : ''}`}
      />

      {/* Offline Queue Banner */}
      {offlineLeads.length > 0 && (
        <div className="lt-card p-3.5 border-amber-200 bg-status-warning-bg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <WifiOff className="w-4 h-4 text-status-warning shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{offlineLeads.length} lead(s) queued on this device</p>
              <p className="text-amber-800">
                {offlineLeads.some((o) => o.sync_status === 'conflict')
                  ? 'Some offline leads have duplicate mobile conflicts. Open My Leads to review.'
                  : isOnline
                  ? 'Connection restored. Tap Sync to upload now.'
                  : 'Will sync automatically when you come back online.'}
              </p>
            </div>
          </div>
          {isOnline && (
            <button
              type="button"
              onClick={() => void syncOfflineLeads().then(() => void load())}
              disabled={syncingOffline}
              className="lt-btn-primary py-2 text-xs shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
              {syncingOffline ? 'Syncing…' : 'Sync Now'}
            </button>
          )}
        </div>
      )}

      {/* Quick Actions (Mobile-First Touch Targets) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button type="button" onClick={() => navigate('/agent/leads/new')} className="lt-btn-primary py-3 flex-col gap-1.5 text-xs">
          <PlusCircle className="w-5 h-5" />
          <span>Add New Lead</span>
        </button>
        <button type="button" onClick={() => navigate('/agent/visits')} className="lt-btn-secondary py-3 flex-col gap-1.5 text-xs">
          <MapPin className="w-5 h-5 text-brand-primary" />
          <span>Log a Visit</span>
        </button>
        <button type="button" onClick={() => navigate('/agent/follow-ups')} className="lt-btn-secondary py-3 flex-col gap-1.5 text-xs">
          <CalendarClock className="w-5 h-5 text-status-warning" />
          <span>Follow-ups</span>
        </button>
        <button type="button" onClick={() => navigate('/agent/meetings')} className="lt-btn-secondary py-3 flex-col gap-1.5 text-xs">
          <Handshake className="w-5 h-5 text-brand-navy" />
          <span>DO Meeting</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="My Total Leads" value={leads.length} icon={Users} tone="primary" onClick={() => navigate('/agent/leads')} />
        <StatCard label="Contacted Leads" value={contactedCount} icon={PhoneCall} tone="navy" />
        <StatCard label="Pending Follow-ups" value={pendingFollowUps.length} icon={CalendarClock} tone="warning" onClick={() => navigate('/agent/follow-ups')} />
        <StatCard label="Policies Issued" value={issuedCount} icon={ShieldCheck} tone="success" />
      </div>

      {/* Monthly Target Progress */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-ink-main">Monthly Target Progress</h2>
          <button type="button" onClick={() => navigate('/agent/performance')} className="text-xs font-medium text-brand-primary hover:underline inline-flex items-center gap-1">
            Full Stats <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <TargetCard title="Leads Added" actual={targetRow?.leads_actual ?? 0} target={targetRow?.leads_target ?? 0} />
          <TargetCard title="Meetings Held" actual={targetRow?.meetings_actual ?? 0} target={targetRow?.meetings_target ?? 0} subtitle="Visits + completed DO meetings" />
          <TargetCard title="Policies Issued" actual={targetRow?.policies_actual ?? 0} target={targetRow?.policies_target ?? 0} />
          <TargetCard title="Actual Premium" actual={targetRow?.premium_actual ?? 0} target={targetRow?.premium_target ?? 0} formatValue={formatINR} />
        </div>
      </div>

      {/* Lead Pipeline Summary */}
      <div className="lt-card p-4 sm:p-5">
        <h3 className="text-sm font-semibold text-ink-main mb-3">My Lead Pipeline</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {activeStages.map((s) => {
            const count = leads.filter((l) => l.stage_id === s.id).length;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => navigate(`/agent/leads?stage=${s.id}`)}
                className="p-3 rounded-lg bg-slate-50 hover:bg-brand-soft border border-slate-200/80 text-left transition-colors"
              >
                <span className="w-2.5 h-2.5 rounded-full inline-block mb-1.5" style={{ backgroundColor: s.color }} />
                <p className="text-lg font-semibold text-ink-main leading-none">{count}</p>
                <p className="text-[11px] text-ink-secondary mt-1 truncate">{s.name}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upcoming Follow-ups & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="lt-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">Upcoming Follow-ups</h3>
            <button type="button" onClick={() => navigate('/agent/follow-ups')} className="text-xs font-medium text-brand-primary hover:underline">
              View All
            </button>
          </div>
          {upcomingFollowUps.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No upcoming follow-ups scheduled.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcomingFollowUps.map((f) => (
                <li
                  key={f.id}
                  onClick={() => navigate(`/agent/leads/${f.lead_id}`)}
                  className="py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-50 px-1 rounded"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-main truncate">{f.customer_name}</p>
                    <p className="text-[11px] text-ink-secondary truncate">{f.notes || 'Scheduled follow-up'}</p>
                  </div>
                  <span className={`lt-badge shrink-0 ${f.scheduled_date === todayKey ? 'bg-status-warning-bg text-status-warning' : 'bg-slate-100 text-ink-secondary'}`}>
                    {f.scheduled_date === todayKey ? 'Today' : formatISTDate(f.scheduled_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lt-card p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-ink-main mb-2">Recent Activity</h3>
          <ActivityFeed activities={activities} />
        </div>
      </div>
    </div>
  );
};
