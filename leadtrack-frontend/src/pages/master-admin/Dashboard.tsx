import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users2,
  UserCheck,
  Briefcase,
  ShieldCheck,
  IndianRupee,
  Handshake,
  Plus,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAgents, getDevelopmentOfficers, type AgentWithStats, type DOWithStats } from '../../services/agentService';
import { getLeads } from '../../services/leadService';
import { getMeetings } from '../../services/meetingService';
import { getStages } from '../../services/configService';
import {
  buildAgentPerformance,
  buildDOPerformance,
  buildMonthlyTrend,
  buildStageDistribution,
  getRecentActivities,
} from '../../services/reportService';
import type { EnrichedLead, LeadActivity, LeadStage, Meeting } from '../../types';
import { StatCard } from '../../components/common/StatCard';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import {
  ChartCard,
  MonthlyLeadsPoliciesChart,
  PerformanceBarChart,
  PremiumTrendChart,
  StageDonutChart,
} from '../../components/dashboard/PerformanceChart';
import { ActivityFeed } from '../../components/dashboard/ActivityFeed';
import { formatINR, formatINRCompact } from '../../utils/formatters';
import { formatISTDate } from '../../utils/dateIST';

export const MasterAdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dos, setDos] = useState<DOWithStats[]>([]);
  const [agents, setAgents] = useState<AgentWithStats[]>([]);
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [activities, setActivities] = useState<Array<LeadActivity & { customer_name?: string }>>([]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [dList, aList, lList, sList, mList, actList] = await Promise.all([
        getDevelopmentOfficers(user),
        getAgents(user),
        getLeads(user),
        getStages(),
        getMeetings(user),
        getRecentActivities(user, 8),
      ]);
      setDos(dList);
      setAgents(aList);
      setLeads(lList);
      setStages(sList);
      setMeetings(mList);
      setActivities(actList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const wonLeads = leads.filter((l) => l.stage_type === 'won');
  const totalActualPremium = wonLeads.reduce((s, l) => s + (l.actual_annual_premium ?? 0), 0);
  const pendingMeetings = meetings.filter((m) => m.status === 'pending');

  const stageDist = buildStageDistribution(leads, stages);
  const monthlyTrend = buildMonthlyTrend(leads, 6);
  const doPerf = buildDOPerformance(leads);
  const agentPerf = buildAgentPerformance(leads);
  const topAgents = agentPerf.slice(0, 5);
  const latestLeads = leads.slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Owner Dashboard"
        subtitle="Organization-wide overview of Development Officers, agents, leads, and business targets."
        actions={
          <>
            <button type="button" onClick={() => navigate('/master-admin/do-management')} className="lt-btn-secondary">
              <Plus className="w-4 h-4" /> Add DO
            </button>
            <button type="button" onClick={() => navigate('/master-admin/agents')} className="lt-btn-secondary">
              <Plus className="w-4 h-4" /> Add Agent
            </button>
            <button type="button" onClick={() => navigate('/master-admin/leads')} className="lt-btn-primary">
              View All Leads
            </button>
          </>
        }
      />

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          label="Total Development Officers"
          value={dos.length}
          subtitle={`${dos.filter((d) => d.is_active).length} active`}
          icon={Users2}
          tone="navy"
          onClick={() => navigate('/master-admin/do-management')}
        />
        <StatCard
          label="Total Agents"
          value={agents.length}
          subtitle={`${agents.filter((a) => a.is_active).length} active · ${agents.filter((a) => !a.do_id).length} direct`}
          icon={UserCheck}
          tone="primary"
          onClick={() => navigate('/master-admin/agents')}
        />
        <StatCard
          label="Total Leads"
          value={leads.length}
          subtitle={`${leads.filter((l) => l.is_stale).length} stale (14+ days)`}
          icon={Briefcase}
          tone="primary"
          onClick={() => navigate('/master-admin/leads')}
        />
        <StatCard
          label="Policies Issued"
          value={wonLeads.length}
          subtitle={leads.length > 0 ? `${Math.round((wonLeads.length / leads.length) * 1000) / 10}% overall conversion` : 'No leads yet'}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          label="Total Actual Premium"
          value={formatINRCompact(totalActualPremium)}
          subtitle={formatINR(totalActualPremium)}
          icon={IndianRupee}
          tone="success"
        />
        <StatCard
          label="Pending Meeting Requests"
          value={pendingMeetings.length}
          subtitle={`${meetings.filter((m) => m.status === 'completed').length} completed meetings`}
          icon={Handshake}
          tone="warning"
          onClick={() => navigate('/master-admin/meetings')}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Leads by Stage" subtitle="Current distribution across pipeline stages">
          <StageDonutChart data={stageDist} />
        </ChartCard>
        <ChartCard title="Monthly Leads & Policies Issued" subtitle="Last 6 months (IST reporting boundaries)">
          <MonthlyLeadsPoliciesChart data={monthlyTrend} />
        </ChartCard>
        <ChartCard title="Actual Premium Trend" subtitle="Issued policy premium over the last 6 months (IST)">
          <PremiumTrendChart data={monthlyTrend} />
        </ChartCard>
        <ChartCard title="DO-wise Performance" subtitle="Actual annual premium by Development Officer">
          <PerformanceBarChart data={doPerf} metric="premium" />
        </ChartCard>
      </div>

      <ChartCard title="Agent-wise Performance" subtitle="Top agents by actual issued premium" height={Math.max(240, Math.min(400, agentPerf.length * 46))}>
        <PerformanceBarChart data={agentPerf.slice(0, 8)} metric="premium" />
      </ChartCard>

      {/* Bottom Operational Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top Performing Agents */}
        <div className="lt-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">Top-Performing Agents</h3>
            <button
              type="button"
              onClick={() => navigate('/master-admin/targets')}
              className="text-xs font-medium text-brand-primary hover:underline inline-flex items-center gap-1"
            >
              Targets <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {topAgents.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">No agent records yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {topAgents.map((ag, idx) => (
                <li key={ag.agent_id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-brand-soft text-brand-primary font-semibold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-ink-main truncate">{ag.name}</p>
                      <p className="text-ink-muted truncate">{ag.do_name}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-semibold text-ink-main">{formatINRCompact(ag.premium)}</p>
                    <p className="text-ink-muted">{ag.policies} issued</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Pending Meetings */}
        <div className="lt-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">Pending Meeting Requests</h3>
            <button
              type="button"
              onClick={() => navigate('/master-admin/meetings')}
              className="text-xs font-medium text-brand-primary hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {pendingMeetings.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">No pending meeting requests.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingMeetings.slice(0, 5).map((m) => (
                <li key={m.id} className="py-2.5 text-xs">
                  <p className="font-medium text-ink-main truncate">{m.reason}</p>
                  <p className="text-ink-secondary mt-0.5">
                    {m.agent_name} → {m.recipient_name}
                  </p>
                  <p className="text-ink-muted mt-0.5">
                    {formatISTDate(m.meeting_date)} · {m.meeting_time}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Activities */}
        <div className="lt-card p-4 sm:p-5">
          <h3 className="text-sm font-semibold text-ink-main mb-2">Recent Activities</h3>
          <ActivityFeed activities={activities.slice(0, 5)} />
        </div>
      </div>

      {/* Latest Leads & DO Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="lt-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">DO Performance Comparison</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 text-ink-secondary">
                  <th className="py-2 pr-3 font-semibold">DO Name</th>
                  <th className="py-2 px-2 font-semibold text-right">Agents</th>
                  <th className="py-2 px-2 font-semibold text-right">Leads</th>
                  <th className="py-2 px-2 font-semibold text-right">Issued</th>
                  <th className="py-2 pl-2 font-semibold text-right">Actual Prem.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dos.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-3 font-medium text-ink-main">{d.profile.full_name}</td>
                    <td className="py-2.5 px-2 text-right">{d.active_agent_count}</td>
                    <td className="py-2.5 px-2 text-right">{d.lead_count}</td>
                    <td className="py-2.5 px-2 text-right text-status-success font-medium">{d.policies_issued}</td>
                    <td className="py-2.5 pl-2 text-right font-semibold">{formatINRCompact(d.actual_premium)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lt-card p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-ink-main">Latest Lead Updates</h3>
            <button
              type="button"
              onClick={() => navigate('/master-admin/leads')}
              className="text-xs font-medium text-brand-primary hover:underline"
            >
              View All
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {latestLeads.map((l) => (
              <li key={l.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-ink-main truncate">{l.customer_name}</p>
                  <p className="text-ink-muted truncate">{l.agent_name} · {l.area}</p>
                </div>
                <span className="lt-badge text-white shrink-0" style={{ backgroundColor: l.stage_color }}>
                  {l.stage_name}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
