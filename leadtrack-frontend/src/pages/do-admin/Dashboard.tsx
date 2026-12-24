import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCheck,
  Briefcase,
  ShieldCheck,
  Handshake,
  IndianRupee,
  AlertTriangle,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAgents, type AgentWithStats } from '../../services/agentService';
import { getLeads } from '../../services/leadService';
import { getMeetings } from '../../services/meetingService';
import { getStages } from '../../services/configService';
import { getTargetsVsActual } from '../../services/targetService';
import {
  buildAgentPerformance,
  buildStageDistribution,
  getRecentActivities,
} from '../../services/reportService';
import type { EnrichedLead, LeadActivity, LeadStage, Meeting, TargetVsActualRow } from '../../types';
import { StatCard } from '../../components/common/StatCard';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { ChartCard, PerformanceBarChart, StageDonutChart } from '../../components/dashboard/PerformanceChart';
import { TargetCard } from '../../components/dashboard/TargetCard';
import { ActivityFeed } from '../../components/dashboard/ActivityFeed';
import { formatINR, formatINRCompact } from '../../utils/formatters';
import { formatISTDate, formatMonthLabel, getISTMonthKey } from '../../utils/dateIST';

export const DODashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const curMonth = getISTMonthKey();

  const [agents, setAgents] = useState<AgentWithStats[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [targets, setTargets] = useState<TargetVsActualRow[]>([]);
  const [activities, setActivities] = useState<Array<LeadActivity & { customer_name?: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [a, l, s, m, t, act] = await Promise.all([
        getAgents(user),
        getLeads(user),
        getStages(),
        getMeetings(user),
        getTargetsVsActual(user, curMonth),
        getRecentActivities(user, 6),
      ]);
      setAgents(a);
      setLeads(l);
      setStages(s);
      setMeetings(m);
      setTargets(t);
      setActivities(act);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user, curMonth]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const wonLeads = leads.filter((l) => l.stage_type === 'won');
  const staleLeads = leads.filter((l) => l.is_stale);
  const pendingMeetings = meetings.filter((m) => m.status === 'pending');
  const meetingsHeldTotal = targets.reduce((s, t) => s + t.meetings_actual, 0);
  const actualPremium = wonLeads.reduce((s, l) => s + (l.actual_annual_premium ?? 0), 0);

  const stageDist = buildStageDistribution(leads, stages);
  const agentPerf = buildAgentPerformance(leads);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user?.profile.full_name ?? 'DO'}`}
        subtitle={`Team summary for ${user?.doRecord?.branch_area || 'your assigned zone'} · ${formatMonthLabel(curMonth)} (IST)`}
        actions={
          <>
            <button type="button" onClick={() => navigate('/do/agents')} className="lt-btn-secondary">
              <Plus className="w-4 h-4" /> Add Agent
            </button>
            <button type="button" onClick={() => navigate('/do/targets')} className="lt-btn-primary">
              Set Targets
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          label="Total Agents"
          value={agents.length}
          subtitle={`${agents.filter((a) => a.is_active).length} active`}
          icon={UserCheck}
          tone="navy"
          onClick={() => navigate('/do/agents')}
        />
        <StatCard
          label="Total Team Leads"
          value={leads.length}
          subtitle={`${staleLeads.length} stale (14+ days)`}
          icon={Briefcase}
          tone="primary"
          onClick={() => navigate('/do/leads')}
        />
        <StatCard
          label="Policies Issued"
          value={wonLeads.length}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          label="Meetings Held (This Month)"
          value={meetingsHeldTotal}
          subtitle="Agent visits + completed DO meetings"
          icon={Handshake}
          tone="primary"
          onClick={() => navigate('/do/meetings')}
        />
        <StatCard
          label="Actual Premium"
          value={formatINRCompact(actualPremium)}
          subtitle={formatINR(actualPremium)}
          icon={IndianRupee}
          tone="success"
        />
        <StatCard
          label="Pending Meeting Requests"
          value={pendingMeetings.length}
          icon={AlertTriangle}
          tone="warning"
          onClick={() => navigate('/do/meetings')}
        />
      </div>

      {/* Team Target vs Actual */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <TargetCard
          title="Team Leads Added"
          actual={targets.reduce((s, t) => s + t.leads_actual, 0)}
          target={targets.reduce((s, t) => s + t.leads_target, 0)}
        />
        <TargetCard
          title="Team Meetings Held"
          actual={meetingsHeldTotal}
          target={targets.reduce((s, t) => s + t.meetings_target, 0)}
        />
        <TargetCard
          title="Team Policies Issued"
          actual={targets.reduce((s, t) => s + t.policies_actual, 0)}
          target={targets.reduce((s, t) => s + t.policies_target, 0)}
        />
        <TargetCard
          title="Team Actual Premium"
          actual={targets.reduce((s, t) => s + t.premium_actual, 0)}
          target={targets.reduce((s, t) => s + t.premium_target, 0)}
          formatValue={formatINR}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Team Lead Pipeline" subtitle="Leads by stage (your team only)">
          <StageDonutChart data={stageDist} />
        </ChartCard>
        <ChartCard title="Agent Performance" subtitle="Actual annual premium per agent">
          <PerformanceBarChart data={agentPerf} metric="premium" />
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lt-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">Stale Leads Alert</h3>
            <button type="button" onClick={() => navigate('/do/stale-leads')} className="text-xs font-medium text-brand-primary hover:underline inline-flex items-center gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {staleLeads.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No stale leads in your team.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {staleLeads.slice(0, 5).map((l) => (
                <li key={l.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-ink-main truncate">{l.customer_name}</p>
                    <p className="text-ink-muted truncate">{l.agent_name} · {l.stage_name}</p>
                  </div>
                  <span className="lt-badge bg-status-warning-bg text-status-warning shrink-0">{l.days_since_activity}d idle</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lt-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">Pending Meeting Requests</h3>
            <button type="button" onClick={() => navigate('/do/meetings')} className="text-xs font-medium text-brand-primary hover:underline inline-flex items-center gap-1">
              Review <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {pendingMeetings.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">All caught up on meeting requests.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingMeetings.slice(0, 5).map((m) => (
                <li key={m.id} className="py-2.5 text-xs">
                  <p className="font-medium text-ink-main truncate">{m.reason}</p>
                  <p className="text-ink-secondary">{m.agent_name} · {formatISTDate(m.meeting_date)} {m.meeting_time}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lt-card p-5">
          <h3 className="text-sm font-semibold text-ink-main mb-2">Recent Team Activity</h3>
          <ActivityFeed activities={activities} />
        </div>
      </div>
    </div>
  );
};
