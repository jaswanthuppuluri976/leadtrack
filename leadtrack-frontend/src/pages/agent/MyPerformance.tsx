import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getLeads } from '../../services/leadService';
import { getStages } from '../../services/configService';
import { getTargetsVsActual } from '../../services/targetService';
import { buildMonthlyTrend, buildStageDistribution } from '../../services/reportService';
import type { EnrichedLead, LeadStage, TargetVsActualRow } from '../../types';
import { TargetCard } from '../../components/dashboard/TargetCard';
import { ChartCard, MonthlyLeadsPoliciesChart, StageDonutChart } from '../../components/dashboard/PerformanceChart';
import { ErrorState, LoadingSkeleton, PageHeader } from '../../components/common/StateViews';
import { formatMonthLabel, getISTMonthKey, getRecentISTMonths } from '../../utils/dateIST';
import { formatINR } from '../../utils/formatters';

export const MyPerformance: React.FC = () => {
  const { user } = useAuth();
  const months = getRecentISTMonths(6);
  const [monthYear, setMonthYear] = useState(getISTMonthKey());
  const [leads, setLeads] = useState<EnrichedLead[]>([]);
  const [stages, setStages] = useState<LeadStage[]>([]);
  const [target, setTarget] = useState<TargetVsActualRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const [l, s, t] = await Promise.all([
        getLeads(user),
        getStages(),
        getTargetsVsActual(user, monthYear),
      ]);
      setLeads(l);
      setStages(s);
      setTarget(t[0] ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load performance.');
    } finally {
      setLoading(false);
    }
  }, [user, monthYear]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const stageDist = buildStageDistribution(leads, stages);
  const monthlyTrend = buildMonthlyTrend(leads, 6);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Performance"
        subtitle={`Personal monthly targets and lead distribution for ${formatMonthLabel(monthYear)} (IST).`}
        actions={
          <select value={monthYear} onChange={(e) => setMonthYear(e.target.value)} className="lt-select sm:w-48">
            {months.map((m) => (
              <option key={m} value={m}>{formatMonthLabel(m)}</option>
            ))}
          </select>
        }
      />

      <div className="lt-card p-4 flex items-center justify-between bg-brand-soft/60 border-brand-border">
        <div>
          <p className="text-xs font-medium text-brand-navy">Overall Target Achievement</p>
          <p className="text-[11px] text-ink-secondary">Average completion across active monthly targets</p>
        </div>
        <span className="text-2xl font-bold text-brand-primary">{target?.overall_pct ?? 0}%</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <TargetCard title="Leads Added" actual={target?.leads_actual ?? 0} target={target?.leads_target ?? 0} />
        <TargetCard title="Meetings Held" actual={target?.meetings_actual ?? 0} target={target?.meetings_target ?? 0} subtitle="Logged visits + completed DO meetings" />
        <TargetCard title="Policies Issued" actual={target?.policies_actual ?? 0} target={target?.policies_target ?? 0} />
        <TargetCard title="Actual Annual Premium" actual={target?.premium_actual ?? 0} target={target?.premium_target ?? 0} formatValue={formatINR} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard title="My Lead Distribution by Stage" subtitle="All personal leads">
          <StageDonutChart data={stageDist} />
        </ChartCard>
        <ChartCard title="Monthly Leads & Policies" subtitle="Last 6 months (IST)">
          <MonthlyLeadsPoliciesChart data={monthlyTrend} />
        </ChartCard>
      </div>
    </div>
  );
};
