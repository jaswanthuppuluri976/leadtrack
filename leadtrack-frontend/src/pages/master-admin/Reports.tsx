import React, { useCallback, useEffect, useState } from 'react';
import { Award, Download } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getLeads } from '../../services/leadService';
import { getStages } from '../../services/configService';
import { getTargetsVsActual } from '../../services/targetService';
import {
  buildAgentPerformance,
  buildConversionFunnel,
  buildDOPerformance,
  buildMonthlyTrend,
  buildStageDistribution,
} from '../../services/reportService';
import type { EnrichedLead, LeadStage, TargetVsActualRow } from '../../types';
import {
  ChartCard,
  MonthlyLeadsPoliciesChart,
  PerformanceBarChart,
  PremiumTrendChart,
  StageDonutChart,
} from '../../components/dashboard/PerformanceChart';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { calculateAchievementPct, exportToCSV, formatINR, formatINRCompact } from '../../utils/formatters';
import { formatMonthLabel, getISTMonthKey } from '../../utils/dateIST';

export const ReportsPage: React.FC<{ roleScope?: 'master_admin' | 'do_admin' }> = ({
  roleScope = 'master_admin',
}) => {
  const { user } = useAuth();
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [targets, setTargets] = useState<TargetVsActualRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const curMonth = getISTMonthKey();

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [l, s, t] = await Promise.all([
        getLeads(user),
        getStages(),
        getTargetsVsActual(user, curMonth),
      ]);
      setLeads(l);
      setStages(s);
      setTargets(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [user, curMonth]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const stageDist = buildStageDistribution(leads, stages);
  const monthlyTrend = buildMonthlyTrend(leads, 6);
  const doPerf = buildDOPerformance(leads);
  const agentPerf = buildAgentPerformance(leads);
  const funnel = buildConversionFunnel(leads, stages);

  const wonCount = leads.filter((l) => l.stage_type === 'won').length;
  const lostCount = leads.filter((l) => l.stage_type === 'lost').length;
  const totalPremium = leads
    .filter((l) => l.stage_type === 'won')
    .reduce((s, l) => s + (l.actual_annual_premium ?? 0), 0);
  const convRate = calculateAchievementPct(wonCount, leads.length);

  const handleExportRanking = () => {
    exportToCSV(
      `leadtrack-performance-report-${curMonth}.csv`,
      ['Rank', 'Agent', 'DO', 'Total Leads', 'Policies Issued', 'Conversion %', 'Actual Premium'],
      agentPerf.map((a, idx) => [idx + 1, a.name, a.do_name, a.leads, a.policies, a.conversion_rate, a.premium])
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={roleScope === 'master_admin' ? 'Reports & Analytics' : 'Team Reports & Analytics'}
        subtitle={`Live performance analytics, conversion funnel, and rankings (${formatMonthLabel(curMonth)} IST).`}
        actions={
          <button type="button" onClick={handleExportRanking} className="lt-btn-secondary">
            <Download className="w-4 h-4" /> Export Ranking CSV
          </button>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="lt-card p-4">
          <p className="text-xs text-ink-secondary">Total Leads</p>
          <p className="text-2xl font-semibold text-ink-main mt-1">{leads.length}</p>
        </div>
        <div className="lt-card p-4">
          <p className="text-xs text-ink-secondary">Policies Issued</p>
          <p className="text-2xl font-semibold text-status-success mt-1">{wonCount}</p>
          <p className="text-[11px] text-ink-muted">{lostCount} lost</p>
        </div>
        <div className="lt-card p-4">
          <p className="text-xs text-ink-secondary">Conversion Rate</p>
          <p className="text-2xl font-semibold text-brand-primary mt-1">{convRate}%</p>
        </div>
        <div className="lt-card p-4">
          <p className="text-xs text-ink-secondary">Actual Premium</p>
          <p className="text-2xl font-semibold text-ink-main mt-1">{formatINRCompact(totalPremium)}</p>
          <p className="text-[11px] text-ink-muted">{formatINR(totalPremium)}</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="Monthly Performance" subtitle="Leads created vs policies issued (IST)">
          <MonthlyLeadsPoliciesChart data={monthlyTrend} />
        </ChartCard>
        <ChartCard title="Actual Premium Trend" subtitle="Issued policy annual premium by month">
          <PremiumTrendChart data={monthlyTrend} />
        </ChartCard>
        <ChartCard title="Lead Distribution by Stage" subtitle="Active pipeline breakdown">
          <StageDonutChart data={stageDist} />
        </ChartCard>
        {roleScope === 'master_admin' ? (
          <ChartCard title="DO-wise Performance" subtitle="Actual annual premium per DO team">
            <PerformanceBarChart data={doPerf} metric="premium" />
          </ChartCard>
        ) : (
          <ChartCard title="Agent-wise Policies Issued" subtitle="Issued policies across your team">
            <PerformanceBarChart data={agentPerf} metric="policies" />
          </ChartCard>
        )}
      </div>

      {/* Bonus: Conversion Funnel */}
      <div className="lt-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-ink-main">Conversion Funnel</h3>
          <p className="text-xs text-ink-secondary mt-0.5">Cumulative progression across active pipeline stages (excludes Lost)</p>
        </div>
        <div className="space-y-3">
          {funnel.map((step) => (
            <div key={step.stage} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink-main">{step.stage}</span>
                <span className="text-ink-secondary">
                  {step.count} leads ({step.pct}%)
                </span>
              </div>
              <div className="h-6 bg-slate-100 rounded-md overflow-hidden">
                <div
                  className="h-full rounded-md transition-all duration-300 flex items-center justify-end pr-2"
                  style={{
                    width: `${Math.max(step.count > 0 ? 4 : 0, step.pct)}%`,
                    backgroundColor: step.color || '#2457A6',
                  }}
                >
                  {step.pct >= 18 && <span className="text-[10px] font-semibold text-white">{step.pct}%</span>}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bonus: Agent Ranking Leaderboard */}
      <div className="lt-card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Award className="w-4 h-4 text-status-warning" />
          <h3 className="text-sm font-semibold text-ink-main">Agent Ranking Leaderboard</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-ink-secondary uppercase tracking-wider">
                <th className="py-2.5 pr-3 font-semibold">Rank</th>
                <th className="py-2.5 px-2 font-semibold">Agent</th>
                {roleScope === 'master_admin' && <th className="py-2.5 px-2 font-semibold">DO Team</th>}
                <th className="py-2.5 px-2 font-semibold text-right">Leads</th>
                <th className="py-2.5 px-2 font-semibold text-right">Policies</th>
                <th className="py-2.5 px-2 font-semibold text-right">Conv. %</th>
                <th className="py-2.5 px-2 font-semibold text-right">Actual Prem.</th>
                <th className="py-2.5 pl-2 font-semibold text-right">Target Ach.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {agentPerf.map((ag, idx) => {
                const tgt = targets.find((t) => t.agent_id === ag.agent_id);
                return (
                  <tr key={ag.agent_id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 pr-3 font-semibold text-ink-main">#{idx + 1}</td>
                    <td className="py-2.5 px-2 font-medium text-ink-main">{ag.name}</td>
                    {roleScope === 'master_admin' && <td className="py-2.5 px-2 text-ink-secondary">{ag.do_name}</td>}
                    <td className="py-2.5 px-2 text-right">{ag.leads}</td>
                    <td className="py-2.5 px-2 text-right text-status-success font-medium">{ag.policies}</td>
                    <td className="py-2.5 px-2 text-right">{ag.conversion_rate}%</td>
                    <td className="py-2.5 px-2 text-right font-semibold">{formatINR(ag.premium)}</td>
                    <td className="py-2.5 pl-2 text-right">
                      <span className="lt-badge bg-brand-soft text-brand-primary">{tgt?.overall_pct ?? 0}%</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
