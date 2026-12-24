import { loadDemoDb, saveDemoDb } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AuthUserContext, MonthlyTarget, TargetVsActualRow } from '../types';
import { getISTMonthKey, isInISTMonth } from '../utils/dateIST';
import { calculateAchievementPct, generateId, safeAvg } from '../utils/formatters';

export async function getTargetsVsActual(
  ctx: AuthUserContext,
  monthYear: string = getISTMonthKey()
): Promise<TargetVsActualRow[]> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const wonStageIds = new Set(db.lead_stages.filter((s) => s.stage_type === 'won').map((s) => s.id));

    const scopedAgents = db.agents.filter((a) => {
      if (ctx.profile.role === 'master_admin') return true;
      if (ctx.profile.role === 'do_admin') return a.do_id === ctx.doRecord?.id;
      return a.id === ctx.agentRecord?.id;
    });

    return scopedAgents.map((ag) => {
      const agProf = db.profiles.find((p) => p.id === ag.profile_id);
      const doRec = ag.do_id ? db.development_officers.find((d) => d.id === ag.do_id) : undefined;
      const doProf = doRec ? db.profiles.find((p) => p.id === doRec.profile_id) : undefined;

      const tgt = db.monthly_targets.find((t) => t.agent_id === ag.id && t.month_year === monthYear);

      const leadsAdded = db.leads.filter(
        (l) => l.agent_id === ag.id && isInISTMonth(l.created_at, monthYear)
      ).length;

      // Meetings Held = Logged Agent visits + Completed DO/Admin meetings
      const visitsCount = db.visits.filter(
        (v) => v.agent_id === ag.id && isInISTMonth(v.visit_date, monthYear)
      ).length;
      const completedMeetingsCount = db.meetings.filter(
        (m) =>
          m.requested_by_agent_id === ag.id &&
          m.status === 'completed' &&
          isInISTMonth(m.completed_at ?? m.meeting_date, monthYear)
      ).length;
      const meetingsHeld = visitsCount + completedMeetingsCount;

      const issuedLeads = db.leads.filter(
        (l) =>
          l.agent_id === ag.id &&
          wonStageIds.has(l.stage_id) &&
          isInISTMonth(l.policy_issued_at ?? l.updated_at, monthYear)
      );
      const policiesIssued = issuedLeads.length;
      const actualPremium = issuedLeads.reduce((s, l) => s + (l.actual_annual_premium ?? 0), 0);

      const leadsTarget = tgt?.leads_target ?? 0;
      const meetingsTarget = tgt?.meetings_target ?? 0;
      const policiesTarget = tgt?.policies_target ?? 0;
      const premiumTarget = tgt?.premium_target ?? 0;

      const leadsPct = calculateAchievementPct(leadsAdded, leadsTarget);
      const meetingsPct = calculateAchievementPct(meetingsHeld, meetingsTarget);
      const policiesPct = calculateAchievementPct(policiesIssued, policiesTarget);
      const premiumPct = calculateAchievementPct(actualPremium, premiumTarget);

      const activeTargets = [
        leadsTarget > 0 ? leadsPct : null,
        meetingsTarget > 0 ? meetingsPct : null,
        policiesTarget > 0 ? policiesPct : null,
        premiumTarget > 0 ? premiumPct : null,
      ].filter((v): v is number => v !== null);

      return {
        agent_id: ag.id,
        agent_name: agProf?.full_name ?? 'Agent',
        agent_code: ag.agent_code,
        do_id: ag.do_id,
        do_name: doProf?.full_name ?? 'Direct (Master Admin)',
        month_year: monthYear,
        leads_target: leadsTarget,
        leads_actual: leadsAdded,
        leads_pct: leadsPct,
        meetings_target: meetingsTarget,
        meetings_actual: meetingsHeld,
        meetings_pct: meetingsPct,
        policies_target: policiesTarget,
        policies_actual: policiesIssued,
        policies_pct: policiesPct,
        premium_target: premiumTarget,
        premium_actual: actualPremium,
        premium_pct: premiumPct,
        overall_pct: safeAvg(activeTargets),
      };
    });
  }

  let agQuery = supabase.from('agents').select('id, agent_code, do_id, profile:profiles(full_name)');
  if (ctx.profile.role === 'do_admin' && ctx.doRecord) agQuery = agQuery.eq('do_id', ctx.doRecord.id);
  if (ctx.profile.role === 'agent' && ctx.agentRecord) agQuery = agQuery.eq('id', ctx.agentRecord.id);

  const [
    { data: agents },
    { data: dos },
    { data: targets },
    { data: leads },
    { data: stages },
    { data: visits },
    { data: meetings },
  ] = await Promise.all([
    agQuery,
    supabase.from('development_officers').select('id, profile:profiles(full_name)'),
    supabase.from('monthly_targets').select('*').eq('month_year', monthYear),
    supabase.from('leads').select('id, agent_id, stage_id, actual_annual_premium, created_at, policy_issued_at, updated_at'),
    supabase.from('lead_stages').select('id, stage_type'),
    supabase.from('visits').select('id, agent_id, visit_date'),
    supabase.from('meetings').select('id, requested_by_agent_id, status, completed_at, meeting_date'),
  ]);

  const wonSet = new Set((stages ?? []).filter((s) => s.stage_type === 'won').map((s) => s.id));
  const doNameMap = new Map(
    ((dos ?? []) as Array<{ id: string; profile?: { full_name?: string } }>).map((d) => [
      d.id,
      d.profile?.full_name ?? 'DO',
    ])
  );
  const targetMap = new Map(((targets ?? []) as MonthlyTarget[]).map((t) => [t.agent_id, t]));

  return ((agents ?? []) as Array<{ id: string; agent_code: string; do_id: string | null; profile?: { full_name?: string } }>).map((ag) => {
    const tgt = targetMap.get(ag.id);
    const leadsAdded = (leads ?? []).filter((l) => l.agent_id === ag.id && isInISTMonth(l.created_at, monthYear)).length;
    const visitsCount = (visits ?? []).filter((v) => v.agent_id === ag.id && isInISTMonth(v.visit_date, monthYear)).length;
    const completedMeetingsCount = (meetings ?? []).filter(
      (m) =>
        m.requested_by_agent_id === ag.id &&
        m.status === 'completed' &&
        isInISTMonth(m.completed_at ?? m.meeting_date, monthYear)
    ).length;
    const meetingsHeld = visitsCount + completedMeetingsCount;
    const issuedLeads = (leads ?? []).filter(
      (l) =>
        l.agent_id === ag.id &&
        wonSet.has(l.stage_id) &&
        isInISTMonth(l.policy_issued_at ?? l.updated_at, monthYear)
    );
    const policiesIssued = issuedLeads.length;
    const actualPremium = issuedLeads.reduce((s, l) => s + Number(l.actual_annual_premium ?? 0), 0);

    const leadsTarget = tgt?.leads_target ?? 0;
    const meetingsTarget = tgt?.meetings_target ?? 0;
    const policiesTarget = tgt?.policies_target ?? 0;
    const premiumTarget = Number(tgt?.premium_target ?? 0);

    const leadsPct = calculateAchievementPct(leadsAdded, leadsTarget);
    const meetingsPct = calculateAchievementPct(meetingsHeld, meetingsTarget);
    const policiesPct = calculateAchievementPct(policiesIssued, policiesTarget);
    const premiumPct = calculateAchievementPct(actualPremium, premiumTarget);

    const active = [
      leadsTarget > 0 ? leadsPct : null,
      meetingsTarget > 0 ? meetingsPct : null,
      policiesTarget > 0 ? policiesPct : null,
      premiumTarget > 0 ? premiumPct : null,
    ].filter((x): x is number => x !== null);

    return {
      agent_id: ag.id,
      agent_name: ag.profile?.full_name ?? 'Agent',
      agent_code: ag.agent_code,
      do_id: ag.do_id,
      do_name: ag.do_id ? doNameMap.get(ag.do_id) ?? 'DO' : 'Direct (Master Admin)',
      month_year: monthYear,
      leads_target: leadsTarget,
      leads_actual: leadsAdded,
      leads_pct: leadsPct,
      meetings_target: meetingsTarget,
      meetings_actual: meetingsHeld,
      meetings_pct: meetingsPct,
      policies_target: policiesTarget,
      policies_actual: policiesIssued,
      policies_pct: policiesPct,
      premium_target: premiumTarget,
      premium_actual: actualPremium,
      premium_pct: premiumPct,
      overall_pct: safeAvg(active),
    };
  });
}

export async function upsertMonthlyTarget(
  ctx: AuthUserContext,
  payload: {
    agent_id: string;
    month_year: string;
    leads_target: number;
    meetings_target: number;
    policies_target: number;
    premium_target: number;
  }
): Promise<void> {
  if (ctx.profile.role === 'agent') {
    throw new Error('Forbidden: Agents cannot modify targets.');
  }
  if (
    payload.leads_target < 0 ||
    payload.meetings_target < 0 ||
    payload.policies_target < 0 ||
    payload.premium_target < 0
  ) {
    throw new Error('Target values cannot be negative.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const ag = db.agents.find((a) => a.id === payload.agent_id);
    if (!ag) throw new Error('Agent not found.');
    if (ctx.profile.role === 'do_admin' && ag.do_id !== ctx.doRecord?.id) {
      throw new Error('Forbidden: Cannot set targets for another DO team.');
    }
    const now = new Date().toISOString();
    const existing = db.monthly_targets.find(
      (t) => t.agent_id === payload.agent_id && t.month_year === payload.month_year
    );
    if (existing) {
      existing.leads_target = Math.round(payload.leads_target);
      existing.meetings_target = Math.round(payload.meetings_target);
      existing.policies_target = Math.round(payload.policies_target);
      existing.premium_target = Number(payload.premium_target);
      existing.set_by = ctx.profile.id;
      existing.updated_at = now;
    } else {
      db.monthly_targets.push({
        id: `tgt-${generateId('t')}`,
        agent_id: payload.agent_id,
        do_id: ag.do_id,
        month_year: payload.month_year,
        leads_target: Math.round(payload.leads_target),
        meetings_target: Math.round(payload.meetings_target),
        policies_target: Math.round(payload.policies_target),
        premium_target: Number(payload.premium_target),
        set_by: ctx.profile.id,
        created_at: now,
        updated_at: now,
      });
    }
    saveDemoDb(db);
    return;
  }

  const { data: ag } = await supabase.from('agents').select('do_id').eq('id', payload.agent_id).single();
  if (!ag) throw new Error('Agent not found.');
  if (ctx.profile.role === 'do_admin' && ag.do_id !== ctx.doRecord?.id) {
    throw new Error('Forbidden: Cannot set targets for another DO team.');
  }

  const { error } = await supabase.from('monthly_targets').upsert(
    {
      agent_id: payload.agent_id,
      do_id: ag.do_id,
      month_year: payload.month_year,
      leads_target: Math.round(payload.leads_target),
      meetings_target: Math.round(payload.meetings_target),
      policies_target: Math.round(payload.policies_target),
      premium_target: Number(payload.premium_target),
      set_by: ctx.profile.id,
    },
    { onConflict: 'agent_id,month_year' }
  );
  if (error) throw new Error(error.message);
}
