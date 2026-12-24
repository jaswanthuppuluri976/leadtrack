import type { EnrichedLead, LeadActivity, LeadStage } from '../types';
import { getISTMonthKey, getRecentISTMonths, isInISTMonth } from '../utils/dateIST';
import { loadDemoDb } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AuthUserContext } from '../types';

export interface MonthlyTrendPoint {
  month: string;
  monthKey: string;
  leads: number;
  policies: number;
  premium: number;
}

export interface StageDistributionPoint {
  stage_id: string;
  name: string;
  count: number;
  color: string;
  stage_type: LeadStage['stage_type'];
}

export interface DOPerformancePoint {
  name: string;
  leads: number;
  policies: number;
  premium: number;
}

export interface AgentPerformancePoint {
  agent_id: string;
  name: string;
  do_name: string;
  leads: number;
  policies: number;
  premium: number;
  conversion_rate: number;
}

export interface ConversionFunnelPoint {
  stage: string;
  count: number;
  pct: number;
  color: string;
}

export function buildStageDistribution(leads: EnrichedLead[], stages: LeadStage[]): StageDistributionPoint[] {
  return [...stages]
    .filter((s) => s.is_active || leads.some((l) => l.stage_id === s.id))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => ({
      stage_id: s.id,
      name: s.name,
      count: leads.filter((l) => l.stage_id === s.id).length,
      color: s.color,
      stage_type: s.stage_type,
    }));
}

export function buildMonthlyTrend(leads: EnrichedLead[], monthsCount = 6): MonthlyTrendPoint[] {
  const keys = getRecentISTMonths(monthsCount);
  return keys.map((key) => {
    const [y, m] = key.split('-').map(Number);
    const label = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit' }).format(
      new Date(Date.UTC(y, m - 1, 15))
    );
    const leadsInMonth = leads.filter((l) => getISTMonthKey(l.created_at) === key);
    const issuedInMonth = leads.filter(
      (l) => l.stage_type === 'won' && isInISTMonth(l.policy_issued_at ?? l.updated_at, key)
    );
    return {
      month: label,
      monthKey: key,
      leads: leadsInMonth.length,
      policies: issuedInMonth.length,
      premium: issuedInMonth.reduce((sum, l) => sum + (l.actual_annual_premium ?? 0), 0),
    };
  });
}

export function buildDOPerformance(leads: EnrichedLead[]): DOPerformancePoint[] {
  const map = new Map<string, DOPerformancePoint>();
  for (const l of leads) {
    const key = l.do_name || 'Direct (Master Admin)';
    const cur = map.get(key) ?? { name: key, leads: 0, policies: 0, premium: 0 };
    cur.leads += 1;
    if (l.stage_type === 'won') {
      cur.policies += 1;
      cur.premium += l.actual_annual_premium ?? 0;
    }
    map.set(key, cur);
  }
  return Array.from(map.values()).sort((a, b) => b.premium - a.premium || b.leads - a.leads);
}

export function buildAgentPerformance(leads: EnrichedLead[]): AgentPerformancePoint[] {
  const map = new Map<string, AgentPerformancePoint>();
  for (const l of leads) {
    const cur = map.get(l.agent_id) ?? {
      agent_id: l.agent_id,
      name: l.agent_name,
      do_name: l.do_name,
      leads: 0,
      policies: 0,
      premium: 0,
      conversion_rate: 0,
    };
    cur.leads += 1;
    if (l.stage_type === 'won') {
      cur.policies += 1;
      cur.premium += l.actual_annual_premium ?? 0;
    }
    map.set(l.agent_id, cur);
  }
  return Array.from(map.values())
    .map((p) => ({
      ...p,
      conversion_rate: p.leads > 0 ? Math.round((p.policies / p.leads) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.premium - a.premium || b.policies - a.policies || b.leads - a.leads);
}

/** Bonus: Conversion Funnel showing cumulative progression across non-lost ordered stages */
export function buildConversionFunnel(leads: EnrichedLead[], stages: LeadStage[]): ConversionFunnelPoint[] {
  const ordered = [...stages]
    .filter((s) => s.is_active && s.stage_type !== 'lost')
    .sort((a, b) => a.sort_order - b.sort_order);
  const rankMap = new Map(ordered.map((s, idx) => [s.id, idx]));
  const totalNonLost = leads.filter((l) => l.stage_type !== 'lost').length;

  return ordered.map((stage, idx) => {
    const reachedCount = leads.filter((l) => {
      const r = rankMap.get(l.stage_id);
      return r !== undefined && r >= idx;
    }).length;
    return {
      stage: stage.name,
      count: reachedCount,
      pct: totalNonLost > 0 ? Math.round((reachedCount / totalNonLost) * 100) : 0,
      color: stage.color,
    };
  });
}

export async function getRecentActivities(
  ctx: AuthUserContext,
  limit = 10
): Promise<Array<LeadActivity & { customer_name?: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const visibleLeadIds = new Set(
      db.leads
        .filter((l) => {
          if (ctx.profile.role === 'master_admin') return true;
          if (ctx.profile.role === 'do_admin') return l.do_id === ctx.doRecord?.id;
          return l.agent_id === ctx.agentRecord?.id;
        })
        .map((l) => l.id)
    );
    return db.lead_activities
      .filter((a) => visibleLeadIds.has(a.lead_id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit)
      .map((a) => ({
        ...a,
        created_by_name: db.profiles.find((p) => p.id === a.created_by)?.full_name ?? 'System',
        customer_name: db.leads.find((l) => l.id === a.lead_id)?.customer_name ?? 'Customer',
      }));
  }

  const [{ data: acts }, { data: leads }, { data: profiles }] = await Promise.all([
    supabase.from('lead_activities').select('*').order('created_at', { ascending: false }).limit(limit),
    supabase.from('leads').select('id, customer_name'),
    supabase.from('profiles').select('id, full_name'),
  ]);
  const leadMap = new Map((leads ?? []).map((l) => [l.id, l.customer_name]));
  const profMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return ((acts ?? []) as LeadActivity[]).map((a) => ({
    ...a,
    created_by_name: profMap.get(a.created_by) ?? 'User',
    customer_name: leadMap.get(a.lead_id) ?? 'Customer',
  }));
}
