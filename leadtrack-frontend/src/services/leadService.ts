import { loadDemoDb, saveDemoDb, type DemoDatabase } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  AuthUserContext,
  CreateLeadPayload,
  EnrichedLead,
  FollowUp,
  Lead,
  LeadActivity,
  LeadFilterParams,
  LeadStageHistory,
  Visit,
} from '../types';
import { getISTDateKey } from '../utils/dateIST';
import { generateId, isLeadStale, isValidMobile, normalizeMobile } from '../utils/formatters';

function enrichDemoLead(db: DemoDatabase, lead: Lead): EnrichedLead {
  const stage = db.lead_stages.find((s) => s.id === lead.stage_id);
  const product = db.products.find((p) => p.id === lead.product_id);
  const source = db.lead_sources.find((s) => s.id === lead.source_id);
  const agent = db.agents.find((a) => a.id === lead.agent_id);
  const agentProf = agent ? db.profiles.find((p) => p.id === agent.profile_id) : undefined;
  const doRec = lead.do_id ? db.development_officers.find((d) => d.id === lead.do_id) : undefined;
  const doProf = doRec ? db.profiles.find((p) => p.id === doRec.profile_id) : undefined;
  const staleInfo = isLeadStale(lead.last_activity_at, stage?.stage_type ?? 'open');

  return {
    ...lead,
    stage_name: stage?.name ?? 'Unknown',
    stage_type: stage?.stage_type ?? 'open',
    stage_color: stage?.color ?? '#64748B',
    product_name: product?.name ?? 'General',
    source_name: source?.name ?? 'Other',
    agent_name: agentProf?.full_name ?? 'Unassigned',
    agent_code: agent?.agent_code ?? '',
    do_name: doProf?.full_name ?? 'Direct (Master Admin)',
    days_since_activity: staleInfo.days,
    is_stale: staleInfo.isStale,
  };
}

function applyLeadFilters(leads: EnrichedLead[], filters?: LeadFilterParams): EnrichedLead[] {
  if (!filters) return leads;
  const search = (filters.search ?? '').trim().toLowerCase();

  return leads.filter((l) => {
    if (search) {
      const hay = `${l.customer_name} ${l.mobile} ${l.area} ${l.occupation} ${l.product_name} ${l.agent_name} ${l.do_name}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (filters.doId && filters.doId !== 'all') {
      if (filters.doId === 'direct' ? l.do_id !== null : l.do_id !== filters.doId) return false;
    }
    if (filters.agentId && filters.agentId !== 'all' && l.agent_id !== filters.agentId) return false;
    if (filters.stageId && filters.stageId !== 'all' && l.stage_id !== filters.stageId) return false;
    if (filters.productId && filters.productId !== 'all' && l.product_id !== filters.productId) return false;
    if (filters.sourceId && filters.sourceId !== 'all' && l.source_id !== filters.sourceId) return false;
    if (filters.area && filters.area !== 'all' && l.area.toLowerCase() !== filters.area.toLowerCase()) return false;
    if (filters.dateFrom) {
      const leadDate = getISTDateKey(l.created_at);
      if (leadDate < filters.dateFrom) return false;
    }
    if (filters.dateTo) {
      const leadDate = getISTDateKey(l.created_at);
      if (leadDate > filters.dateTo) return false;
    }
    if (filters.staleOnly && !l.is_stale) return false;
    return true;
  });
}

function canAccessLead(ctx: AuthUserContext, lead: Lead): boolean {
  if (ctx.profile.role === 'master_admin') return true;
  if (ctx.profile.role === 'do_admin') {
    return !!ctx.doRecord && lead.do_id === ctx.doRecord.id;
  }
  return !!ctx.agentRecord && lead.agent_id === ctx.agentRecord.id;
}

export async function getLeads(ctx: AuthUserContext, filters?: LeadFilterParams): Promise<EnrichedLead[]> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const scoped = db.leads.filter((l) => canAccessLead(ctx, l));
    const enriched = scoped
      .map((l) => enrichDemoLead(db, l))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    return applyLeadFilters(enriched, filters);
  }

  let query = supabase.from('leads').select('*').order('created_at', { ascending: false });
  if (ctx.profile.role === 'agent' && ctx.agentRecord) {
    query = query.eq('agent_id', ctx.agentRecord.id);
  } else if (ctx.profile.role === 'do_admin' && ctx.doRecord) {
    query = query.eq('do_id', ctx.doRecord.id);
  }

  const [
    { data: leads, error },
    { data: stages },
    { data: products },
    { data: sources },
    { data: agents },
    { data: dos },
  ] = await Promise.all([
    query,
    supabase.from('lead_stages').select('*'),
    supabase.from('products').select('id, name'),
    supabase.from('lead_sources').select('id, name'),
    supabase.from('agents').select('id, agent_code, profile:profiles(full_name)'),
    supabase.from('development_officers').select('id, profile:profiles(full_name)'),
  ]);

  if (error) throw new Error(error.message);

  const stageMap = new Map((stages ?? []).map((s) => [s.id, s]));
  const productMap = new Map((products ?? []).map((p) => [p.id, p.name]));
  const sourceMap = new Map((sources ?? []).map((s) => [s.id, s.name]));
  const agentMap = new Map(
    ((agents ?? []) as Array<{ id: string; agent_code: string; profile?: { full_name?: string } }>).map((a) => [
      a.id,
      { name: a.profile?.full_name ?? 'Agent', code: a.agent_code },
    ])
  );
  const doMap = new Map(
    ((dos ?? []) as Array<{ id: string; profile?: { full_name?: string } }>).map((d) => [
      d.id,
      d.profile?.full_name ?? 'DO',
    ])
  );

  const enriched: EnrichedLead[] = ((leads ?? []) as Lead[]).map((l) => {
    const stg = stageMap.get(l.stage_id);
    const ag = agentMap.get(l.agent_id);
    const staleInfo = isLeadStale(l.last_activity_at, (stg?.stage_type as EnrichedLead['stage_type']) ?? 'open');
    return {
      ...l,
      expected_annual_premium: Number(l.expected_annual_premium ?? 0),
      actual_annual_premium: l.actual_annual_premium !== null ? Number(l.actual_annual_premium) : null,
      stage_name: stg?.name ?? 'Unknown',
      stage_type: (stg?.stage_type as EnrichedLead['stage_type']) ?? 'open',
      stage_color: stg?.color ?? '#64748B',
      product_name: productMap.get(l.product_id) ?? 'General',
      source_name: sourceMap.get(l.source_id) ?? 'Other',
      agent_name: ag?.name ?? 'Unassigned',
      agent_code: ag?.code ?? '',
      do_name: l.do_id ? doMap.get(l.do_id) ?? 'Development Officer' : 'Direct (Master Admin)',
      days_since_activity: staleInfo.days,
      is_stale: staleInfo.isStale,
    };
  });

  return applyLeadFilters(enriched, filters);
}

export async function getLeadById(ctx: AuthUserContext, leadId: string): Promise<EnrichedLead> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead || !canAccessLead(ctx, lead)) {
      throw new Error('Lead not found or you do not have permission to view it.');
    }
    return enrichDemoLead(db, lead);
  }

  const all = await getLeads(ctx);
  const found = all.find((l) => l.id === leadId);
  if (!found) {
    throw new Error('Lead not found or you do not have permission to view it.');
  }
  return found;
}

export class DuplicateLeadError extends Error {
  constructor(message = 'A lead with this mobile number already exists in your team.') {
    super(message);
    this.name = 'DuplicateLeadError';
  }
}

export async function createLead(ctx: AuthUserContext, payload: CreateLeadPayload): Promise<EnrichedLead> {
  if (ctx.profile.role !== 'agent' || !ctx.agentRecord) {
    throw new Error('Only authenticated Agents can create new customer leads.');
  }
  if (payload.customer_name.trim().length < 2) throw new Error('Customer name is required.');
  if (!isValidMobile(payload.mobile)) throw new Error('Enter a valid 10-digit mobile number.');
  if (payload.area.trim().length < 2) throw new Error('Area / location is required.');
  if (!payload.source_id) throw new Error('Lead source is required.');
  if (!payload.product_id) throw new Error('Product interest is required.');
  if (!Number.isFinite(payload.expected_annual_premium) || payload.expected_annual_premium <= 0) {
    throw new Error('Expected annual premium must be greater than zero.');
  }

  const normMobile = normalizeMobile(payload.mobile);
  const agentId = ctx.agentRecord.id;
  const doId = ctx.agentRecord.do_id;

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();

    // Idempotency check for offline sync retries
    if (payload.client_temp_id) {
      const existingSync = db.leads.find((l) => l.client_temp_id === payload.client_temp_id);
      if (existingSync) return enrichDemoLead(db, existingSync);
    }

    // Duplicate mobile check within same DO team (NO leakage of other agent details)
    const duplicate = db.leads.some(
      (l) => (l.do_id ?? null) === (doId ?? null) && normalizeMobile(l.mobile) === normMobile
    );
    if (duplicate) {
      throw new DuplicateLeadError(
        'A lead with this mobile number already exists within your team. Duplicate leads are not allowed.'
      );
    }

    const firstActiveStage = [...db.lead_stages]
      .filter((s) => s.is_active && s.stage_type === 'open')
      .sort((a, b) => a.sort_order - b.sort_order)[0];
    if (!firstActiveStage) {
      throw new Error('No active initial lead stage is configured.');
    }

    const now = new Date().toISOString();
    const leadId = `lead-${generateId('l')}`;
    const newLead: Lead = {
      id: leadId,
      client_temp_id: payload.client_temp_id ?? null,
      customer_name: payload.customer_name.trim(),
      mobile: normMobile,
      area: payload.area.trim(),
      occupation: payload.occupation.trim(),
      source_id: payload.source_id,
      product_id: payload.product_id,
      expected_annual_premium: Number(payload.expected_annual_premium),
      actual_annual_premium: null,
      stage_id: firstActiveStage.id,
      agent_id: agentId,
      do_id: doId,
      notes: payload.notes.trim(),
      next_follow_up_date: payload.next_follow_up_date || null,
      last_activity_at: now,
      policy_issued_at: null,
      created_by: ctx.profile.id,
      created_at: now,
      updated_at: now,
    };

    db.leads.unshift(newLead);
    db.lead_stage_history.unshift({
      id: `hist-${generateId('h')}`,
      lead_id: leadId,
      old_stage_id: null,
      new_stage_id: firstActiveStage.id,
      changed_by: ctx.profile.id,
      note: 'Lead created',
      created_at: now,
    });
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: leadId,
      activity_type: 'created',
      title: 'Lead created',
      description: `Added in stage "${firstActiveStage.name}".`,
      metadata: {},
      created_by: ctx.profile.id,
      created_at: now,
    });

    if (newLead.next_follow_up_date) {
      db.follow_ups.unshift({
        id: `fu-${generateId('f')}`,
        lead_id: leadId,
        agent_id: agentId,
        do_id: doId,
        scheduled_date: newLead.next_follow_up_date,
        scheduled_time: null,
        notes: 'Initial scheduled follow-up',
        status: 'pending',
        completed_at: null,
        outcome: null,
        created_by: ctx.profile.id,
        created_at: now,
        updated_at: now,
      });
    }

    saveDemoDb(db);
    return enrichDemoLead(db, newLead);
  }

  // Server-side idempotent check
  if (payload.client_temp_id) {
    const { data: existing } = await supabase
      .from('leads')
      .select('id')
      .eq('client_temp_id', payload.client_temp_id)
      .maybeSingle();
    if (existing?.id) return getLeadById(ctx, existing.id);
  }

  // Server-side duplicate check RPC (no confidential info leaked)
  const { data: isDup } = await supabase.rpc('check_duplicate_lead_mobile', {
    p_mobile: normMobile,
    p_exclude_lead_id: null,
  });
  if (isDup) {
    throw new DuplicateLeadError(
      'A lead with this mobile number already exists within your team. Duplicate leads are not allowed.'
    );
  }

  const { data: stages } = await supabase
    .from('lead_stages')
    .select('id, name')
    .eq('is_active', true)
    .eq('stage_type', 'open')
    .order('sort_order', { ascending: true })
    .limit(1);

  const firstStage = stages?.[0];
  if (!firstStage) throw new Error('No active initial lead stage configured.');

  const { data: inserted, error } = await supabase
    .from('leads')
    .insert({
      client_temp_id: payload.client_temp_id ?? null,
      customer_name: payload.customer_name.trim(),
      mobile: normMobile,
      area: payload.area.trim(),
      occupation: payload.occupation.trim(),
      source_id: payload.source_id,
      product_id: payload.product_id,
      expected_annual_premium: Number(payload.expected_annual_premium),
      stage_id: firstStage.id,
      agent_id: agentId,
      do_id: doId,
      notes: payload.notes.trim(),
      next_follow_up_date: payload.next_follow_up_date || null,
      created_by: ctx.profile.id,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new DuplicateLeadError(
        'A lead with this mobile number already exists within your team. Duplicate leads are not allowed.'
      );
    }
    throw new Error(error.message);
  }

  const { error: histErr } = await supabase.from('lead_stage_history').insert({
    lead_id: inserted.id,
    old_stage_id: null,
    new_stage_id: firstStage.id,
    changed_by: ctx.profile.id,
    note: 'Lead created',
  });
  if (histErr) throw new Error(histErr.message);

  const { error: actErr } = await supabase.from('lead_activities').insert({
    lead_id: inserted.id,
    activity_type: 'created',
    title: 'Lead created',
    description: `Added in stage "${firstStage.name}".`,
    created_by: ctx.profile.id,
  });
  if (actErr) throw new Error(actErr.message);

  if (payload.next_follow_up_date) {
    const { error: fuErr } = await supabase.from('follow_ups').insert({
      lead_id: inserted.id,
      agent_id: agentId,
      do_id: doId,
      scheduled_date: payload.next_follow_up_date,
      notes: 'Initial scheduled follow-up',
      status: 'pending',
      created_by: ctx.profile.id,
    });
    if (fuErr) throw new Error(fuErr.message);
  }

  return getLeadById(ctx, inserted.id);
}

export async function updateLeadInfo(
  ctx: AuthUserContext,
  leadId: string,
  updates: Partial<{
    customer_name: string;
    mobile: string;
    area: string;
    occupation: string;
    source_id: string;
    product_id: string;
    expected_annual_premium: number;
    notes: string;
    next_follow_up_date: string | null;
  }>
): Promise<EnrichedLead> {
  if (updates.mobile && !isValidMobile(updates.mobile)) {
    throw new Error('Enter a valid 10-digit mobile number.');
  }
  const normMobile = updates.mobile ? normalizeMobile(updates.mobile) : undefined;

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const idx = db.leads.findIndex((l) => l.id === leadId);
    if (idx === -1 || !canAccessLead(ctx, db.leads[idx])) {
      throw new Error('Lead not found or access denied.');
    }
    const lead = db.leads[idx];
    if (normMobile && normMobile !== normalizeMobile(lead.mobile)) {
      const dup = db.leads.some(
        (l) =>
          l.id !== leadId &&
          (l.do_id ?? null) === (lead.do_id ?? null) &&
          normalizeMobile(l.mobile) === normMobile
      );
      if (dup) throw new DuplicateLeadError();
    }
    const now = new Date().toISOString();
    db.leads[idx] = {
      ...lead,
      ...updates,
      mobile: normMobile ?? lead.mobile,
      last_activity_at: now,
      updated_at: now,
    };
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: leadId,
      activity_type: 'updated',
      title: 'Lead details updated',
      description: 'Customer information or expected value updated.',
      metadata: {},
      created_by: ctx.profile.id,
      created_at: now,
    });
    saveDemoDb(db);
    return enrichDemoLead(db, db.leads[idx]);
  }

  if (normMobile) {
    const { data: isDup } = await supabase.rpc('check_duplicate_lead_mobile', {
      p_mobile: normMobile,
      p_exclude_lead_id: leadId,
    });
    if (isDup) throw new DuplicateLeadError();
  }

  const { error } = await supabase
    .from('leads')
    .update({
      ...updates,
      ...(normMobile ? { mobile: normMobile } : {}),
      last_activity_at: new Date().toISOString(),
    })
    .eq('id', leadId);
  if (error) throw new Error(error.message);

  const { error: actErr } = await supabase.from('lead_activities').insert({
    lead_id: leadId,
    activity_type: 'updated',
    title: 'Lead details updated',
    description: 'Customer information updated.',
    created_by: ctx.profile.id,
  });
  if (actErr) throw new Error(actErr.message);

  return getLeadById(ctx, leadId);
}

export async function changeLeadStage(
  ctx: AuthUserContext,
  leadId: string,
  newStageId: string,
  options?: { actualPremium?: number | null; note?: string }
): Promise<EnrichedLead> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead || !canAccessLead(ctx, lead)) {
      throw new Error('Lead not found or access denied.');
    }
    const oldStage = db.lead_stages.find((s) => s.id === lead.stage_id);
    const newStage = db.lead_stages.find((s) => s.id === newStageId);
    if (!newStage || !newStage.is_active) {
      throw new Error('Selected stage is inactive or invalid.');
    }
    if (newStage.id === lead.stage_id) {
      throw new Error('Lead is already in that stage.');
    }
    if (newStage.stage_type === 'won') {
      const prem = Number(options?.actualPremium ?? 0);
      if (!Number.isFinite(prem) || prem <= 0) {
        throw new Error('Please enter a valid Actual Annual Premium when issuing a policy.');
      }
      lead.actual_annual_premium = prem;
      lead.policy_issued_at = lead.policy_issued_at ?? new Date().toISOString();
    } else if (oldStage?.stage_type === 'won') {
      // Moving an issued policy back clears issued status & excludes from issued counts/totals
      lead.actual_annual_premium = null;
      lead.policy_issued_at = null;
    }

    const now = new Date().toISOString();
    lead.stage_id = newStage.id;
    lead.last_activity_at = now;
    lead.updated_at = now;

    db.lead_stage_history.unshift({
      id: `hist-${generateId('h')}`,
      lead_id: leadId,
      old_stage_id: oldStage?.id ?? null,
      new_stage_id: newStage.id,
      changed_by: ctx.profile.id,
      note: options?.note?.trim() || null,
      created_at: now,
    });
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: leadId,
      activity_type: 'stage_change',
      title: `Stage changed: ${oldStage?.name ?? 'Unknown'} → ${newStage.name}`,
      description:
        options?.note?.trim() ||
        (newStage.stage_type === 'won'
          ? `Policy issued with actual annual premium ₹${Number(lead.actual_annual_premium ?? 0).toLocaleString('en-IN')}.`
          : `Moved to ${newStage.name}.`),
      metadata: { old_stage: oldStage?.name, new_stage: newStage.name, actual_premium: lead.actual_annual_premium },
      created_by: ctx.profile.id,
      created_at: now,
    });

    saveDemoDb(db);
    return enrichDemoLead(db, lead);
  }

  const { error } = await supabase.rpc('change_lead_stage', {
    p_lead_id: leadId,
    p_new_stage_id: newStageId,
    p_actual_premium: options?.actualPremium ?? null,
    p_note: options?.note?.trim() ?? null,
  });
  if (error) throw new Error(error.message);
  return getLeadById(ctx, leadId);
}

export async function addLeadNote(ctx: AuthUserContext, leadId: string, note: string): Promise<void> {
  const clean = note.trim();
  if (!clean) throw new Error('Note text cannot be empty.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead || !canAccessLead(ctx, lead)) throw new Error('Lead not found or access denied.');
    const now = new Date().toISOString();
    lead.last_activity_at = now;
    lead.updated_at = now;
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: leadId,
      activity_type: 'note',
      title: 'Interaction note added',
      description: clean,
      metadata: {},
      created_by: ctx.profile.id,
      created_at: now,
    });
    saveDemoDb(db);
    return;
  }

  const { error: noteErr } = await supabase.from('lead_activities').insert({
    lead_id: leadId,
    activity_type: 'note',
    title: 'Interaction note added',
    description: clean,
    created_by: ctx.profile.id,
  });
  if (noteErr) throw new Error(noteErr.message);
  const { error: touchErr } = await supabase
    .from('leads')
    .update({ last_activity_at: new Date().toISOString() })
    .eq('id', leadId);
  if (touchErr) throw new Error(touchErr.message);
}

export async function reassignLeads(
  ctx: AuthUserContext,
  leadIds: string[],
  toAgentId: string,
  reason = 'Lead reassignment'
): Promise<number> {
  if (ctx.profile.role === 'agent') {
    throw new Error('Forbidden: Agents cannot reassign leads.');
  }
  if (leadIds.length === 0) throw new Error('Select at least one lead to reassign.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const targetAgent = db.agents.find((a) => a.id === toAgentId);
    if (!targetAgent || !targetAgent.is_active) {
      throw new Error('Cannot reassign leads to an inactive or invalid agent.');
    }
    if (ctx.profile.role === 'do_admin' && targetAgent.do_id !== ctx.doRecord?.id) {
      throw new Error('Forbidden: Destination agent belongs to another DO team.');
    }
    const targetProf = db.profiles.find((p) => p.id === targetAgent.profile_id);
    const now = new Date().toISOString();
    let count = 0;

    for (const lid of leadIds) {
      const lead = db.leads.find((l) => l.id === lid);
      if (!lead) continue;
      if (ctx.profile.role === 'do_admin' && lead.do_id !== ctx.doRecord?.id) {
        throw new Error('Forbidden: Cannot reassign leads from another DO team.');
      }
      if (lead.agent_id !== toAgentId) {
        const prevAgent = db.agents.find((a) => a.id === lead.agent_id);
        const prevProf = prevAgent ? db.profiles.find((p) => p.id === prevAgent.profile_id) : undefined;
        lead.agent_id = toAgentId;
        lead.do_id = targetAgent.do_id;
        lead.last_activity_at = now;
        lead.updated_at = now;

        db.lead_activities.unshift({
          id: `act-${generateId('a')}`,
          lead_id: lid,
          activity_type: 'reassignment',
          title: 'Lead reassigned',
          description: `Transferred from ${prevProf?.full_name ?? 'Previous Agent'} to ${targetProf?.full_name ?? 'Agent'}. Reason: ${reason.trim() || 'Team rebalancing'}`,
          metadata: { from_agent_id: prevAgent?.id, to_agent_id: toAgentId },
          created_by: ctx.profile.id,
          created_at: now,
        });
        count++;
      }
    }
    saveDemoDb(db);
    return count;
  }

  const { data, error } = await supabase.rpc('reassign_leads', {
    p_lead_ids: leadIds,
    p_to_agent_id: toAgentId,
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
  return Number(data ?? 0);
}

export async function getLeadTimeline(
  ctx: AuthUserContext,
  leadId: string
): Promise<{ history: LeadStageHistory[]; activities: LeadActivity[] }> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const lead = db.leads.find((l) => l.id === leadId);
    if (!lead || !canAccessLead(ctx, lead)) throw new Error('Access denied.');

    const stageName = (id: string | null) =>
      id ? db.lead_stages.find((s) => s.id === id)?.name ?? 'Unknown' : '—';
    const userName = (id: string) =>
      db.profiles.find((p) => p.id === id)?.full_name ?? 'System';

    const history = db.lead_stage_history
      .filter((h) => h.lead_id === leadId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((h) => ({
        ...h,
        old_stage_name: stageName(h.old_stage_id),
        new_stage_name: stageName(h.new_stage_id),
        changed_by_name: userName(h.changed_by),
      }));

    const activities = db.lead_activities
      .filter((a) => a.lead_id === leadId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((a) => ({
        ...a,
        created_by_name: userName(a.created_by),
      }));

    return { history, activities };
  }

  const [{ data: hist }, { data: acts }, { data: stages }, { data: profiles }] = await Promise.all([
    supabase.from('lead_stage_history').select('*').eq('lead_id', leadId).order('created_at', { ascending: false }),
    supabase.from('lead_activities').select('*').eq('lead_id', leadId).order('created_at', { ascending: false }),
    supabase.from('lead_stages').select('id, name'),
    supabase.from('profiles').select('id, full_name'),
  ]);

  const stageMap = new Map((stages ?? []).map((s) => [s.id, s.name]));
  const profMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return {
    history: ((hist ?? []) as LeadStageHistory[]).map((h) => ({
      ...h,
      old_stage_name: h.old_stage_id ? stageMap.get(h.old_stage_id) ?? 'Unknown' : '—',
      new_stage_name: stageMap.get(h.new_stage_id) ?? 'Unknown',
      changed_by_name: profMap.get(h.changed_by) ?? 'User',
    })),
    activities: ((acts ?? []) as LeadActivity[]).map((a) => ({
      ...a,
      created_by_name: profMap.get(a.created_by) ?? 'User',
    })),
  };
}

/* ---------- VISITS ---------- */
export async function getVisits(ctx: AuthUserContext): Promise<Visit[]> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const list = db.visits.filter((v) => {
      if (ctx.profile.role === 'master_admin') return true;
      if (ctx.profile.role === 'do_admin') return v.do_id === ctx.doRecord?.id;
      return v.agent_id === ctx.agentRecord?.id;
    });
    return list
      .sort((a, b) => b.visit_date.localeCompare(a.visit_date))
      .map((v) => {
        const lead = db.leads.find((l) => l.id === v.lead_id);
        const ag = db.agents.find((a) => a.id === v.agent_id);
        const agProf = ag ? db.profiles.find((p) => p.id === ag.profile_id) : undefined;
        return { ...v, customer_name: lead?.customer_name ?? 'Customer', agent_name: agProf?.full_name ?? 'Agent' };
      });
  }

  let query = supabase.from('visits').select('*').order('visit_date', { ascending: false });
  if (ctx.profile.role === 'agent' && ctx.agentRecord) query = query.eq('agent_id', ctx.agentRecord.id);
  if (ctx.profile.role === 'do_admin' && ctx.doRecord) query = query.eq('do_id', ctx.doRecord.id);
  const [{ data: visits }, { data: leads }] = await Promise.all([
    query,
    supabase.from('leads').select('id, customer_name'),
  ]);
  const leadMap = new Map((leads ?? []).map((l) => [l.id, l.customer_name]));
  return ((visits ?? []) as Visit[]).map((v) => ({
    ...v,
    customer_name: leadMap.get(v.lead_id) ?? 'Customer',
  }));
}

export async function logVisit(
  ctx: AuthUserContext,
  payload: {
    lead_id: string;
    visit_date: string;
    outcome: string;
    notes: string;
    next_follow_up_date: string | null;
  }
): Promise<void> {
  if (!payload.lead_id || !payload.visit_date || !payload.outcome.trim()) {
    throw new Error('Customer, visit date, and outcome are required.');
  }
  const now = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const lead = db.leads.find((l) => l.id === payload.lead_id);
    if (!lead || !canAccessLead(ctx, lead)) throw new Error('Lead not found or access denied.');
    const agentId = ctx.agentRecord?.id ?? lead.agent_id;
    const visit: Visit = {
      id: `vis-${generateId('v')}`,
      lead_id: lead.id,
      agent_id: agentId,
      do_id: lead.do_id,
      visit_date: payload.visit_date,
      notes: payload.notes.trim(),
      outcome: payload.outcome.trim(),
      next_follow_up_date: payload.next_follow_up_date || null,
      created_by: ctx.profile.id,
      created_at: now,
    };
    db.visits.unshift(visit);
    lead.last_activity_at = now;
    lead.updated_at = now;
    if (payload.next_follow_up_date) {
      lead.next_follow_up_date = payload.next_follow_up_date;
      db.follow_ups.unshift({
        id: `fu-${generateId('f')}`,
        lead_id: lead.id,
        agent_id: agentId,
        do_id: lead.do_id,
        scheduled_date: payload.next_follow_up_date,
        scheduled_time: null,
        notes: `Follow-up after visit (${payload.outcome.trim()})`,
        status: 'pending',
        completed_at: null,
        outcome: null,
        created_by: ctx.profile.id,
        created_at: now,
        updated_at: now,
      });
    }
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: lead.id,
      activity_type: 'visit',
      title: `Visit logged: ${payload.outcome.trim()}`,
      description: payload.notes.trim() || `Customer visited on ${payload.visit_date}.`,
      metadata: { visit_date: payload.visit_date },
      created_by: ctx.profile.id,
      created_at: now,
    });
    saveDemoDb(db);
    return;
  }

  const { data: lead } = await supabase.from('leads').select('agent_id, do_id').eq('id', payload.lead_id).single();
  if (!lead) throw new Error('Lead not found.');

  await supabase.from('visits').insert({
    lead_id: payload.lead_id,
    agent_id: ctx.agentRecord?.id ?? lead.agent_id,
    do_id: lead.do_id,
    visit_date: payload.visit_date,
    notes: payload.notes.trim(),
    outcome: payload.outcome.trim(),
    next_follow_up_date: payload.next_follow_up_date || null,
    created_by: ctx.profile.id,
  });
  await supabase.from('leads').update({
    last_activity_at: now,
    ...(payload.next_follow_up_date ? { next_follow_up_date: payload.next_follow_up_date } : {}),
  }).eq('id', payload.lead_id);
  await supabase.from('lead_activities').insert({
    lead_id: payload.lead_id,
    activity_type: 'visit',
    title: `Visit logged: ${payload.outcome.trim()}`,
    description: payload.notes.trim() || `Visited on ${payload.visit_date}.`,
    created_by: ctx.profile.id,
  });
}

/* ---------- FOLLOW-UPS ---------- */
export async function getFollowUps(ctx: AuthUserContext): Promise<FollowUp[]> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const list = db.follow_ups.filter((f) => {
      if (ctx.profile.role === 'master_admin') return true;
      if (ctx.profile.role === 'do_admin') return f.do_id === ctx.doRecord?.id;
      return f.agent_id === ctx.agentRecord?.id;
    });
    return list
      .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))
      .map((f) => {
        const lead = db.leads.find((l) => l.id === f.lead_id);
        return {
          ...f,
          customer_name: lead?.customer_name ?? 'Customer',
          customer_mobile: lead?.mobile ?? '',
        };
      });
  }

  let query = supabase.from('follow_ups').select('*').order('scheduled_date', { ascending: true });
  if (ctx.profile.role === 'agent' && ctx.agentRecord) query = query.eq('agent_id', ctx.agentRecord.id);
  if (ctx.profile.role === 'do_admin' && ctx.doRecord) query = query.eq('do_id', ctx.doRecord.id);
  const [{ data: items }, { data: leads }] = await Promise.all([
    query,
    supabase.from('leads').select('id, customer_name, mobile'),
  ]);
  const leadMap = new Map((leads ?? []).map((l) => [l.id, l]));
  return ((items ?? []) as FollowUp[]).map((f) => {
    const l = leadMap.get(f.lead_id);
    return { ...f, customer_name: l?.customer_name ?? 'Customer', customer_mobile: l?.mobile ?? '' };
  });
}

export async function createFollowUp(
  ctx: AuthUserContext,
  payload: { lead_id: string; scheduled_date: string; scheduled_time: string; notes: string }
): Promise<void> {
  if (!payload.lead_id || !payload.scheduled_date) {
    throw new Error('Customer and follow-up date are required.');
  }
  const now = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const lead = db.leads.find((l) => l.id === payload.lead_id);
    if (!lead || !canAccessLead(ctx, lead)) throw new Error('Lead not found or access denied.');
    db.follow_ups.unshift({
      id: `fu-${generateId('f')}`,
      lead_id: lead.id,
      agent_id: ctx.agentRecord?.id ?? lead.agent_id,
      do_id: lead.do_id,
      scheduled_date: payload.scheduled_date,
      scheduled_time: payload.scheduled_time || null,
      notes: payload.notes.trim(),
      status: 'pending',
      completed_at: null,
      outcome: null,
      created_by: ctx.profile.id,
      created_at: now,
      updated_at: now,
    });
    lead.next_follow_up_date = payload.scheduled_date;
    lead.last_activity_at = now;
    lead.updated_at = now;
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: lead.id,
      activity_type: 'follow_up',
      title: 'Follow-up scheduled',
      description: `Scheduled for ${payload.scheduled_date}${payload.scheduled_time ? ` at ${payload.scheduled_time}` : ''}. ${payload.notes.trim()}`,
      metadata: {},
      created_by: ctx.profile.id,
      created_at: now,
    });
    saveDemoDb(db);
    return;
  }

  const { data: lead } = await supabase.from('leads').select('agent_id, do_id').eq('id', payload.lead_id).single();
  if (!lead) throw new Error('Lead not found.');

  await supabase.from('follow_ups').insert({
    lead_id: payload.lead_id,
    agent_id: ctx.agentRecord?.id ?? lead.agent_id,
    do_id: lead.do_id,
    scheduled_date: payload.scheduled_date,
    scheduled_time: payload.scheduled_time || null,
    notes: payload.notes.trim(),
    status: 'pending',
    created_by: ctx.profile.id,
  });
  await supabase.from('leads').update({ next_follow_up_date: payload.scheduled_date, last_activity_at: now }).eq('id', payload.lead_id);
  await supabase.from('lead_activities').insert({
    lead_id: payload.lead_id,
    activity_type: 'follow_up',
    title: 'Follow-up scheduled',
    description: `Scheduled for ${payload.scheduled_date}.`,
    created_by: ctx.profile.id,
  });
}

export async function updateFollowUpStatus(
  ctx: AuthUserContext,
  followUpId: string,
  status: FollowUp['status'],
  outcome?: string
): Promise<void> {
  const now = new Date().toISOString();
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const fu = db.follow_ups.find((f) => f.id === followUpId);
    if (!fu) throw new Error('Follow-up not found.');
    const lead = db.leads.find((l) => l.id === fu.lead_id);
    if (!lead || !canAccessLead(ctx, lead)) throw new Error('Access denied.');
    fu.status = status;
    fu.outcome = outcome?.trim() || fu.outcome;
    fu.completed_at = status === 'completed' ? now : null;
    fu.updated_at = now;
    lead.last_activity_at = now;
    lead.updated_at = now;
    db.lead_activities.unshift({
      id: `act-${generateId('a')}`,
      lead_id: lead.id,
      activity_type: 'follow_up',
      title: `Follow-up marked ${status}`,
      description: outcome?.trim() || fu.notes || `Status updated to ${status}.`,
      metadata: {},
      created_by: ctx.profile.id,
      created_at: now,
    });
    saveDemoDb(db);
    return;
  }

  const { data: fu } = await supabase.from('follow_ups').select('lead_id').eq('id', followUpId).single();
  await supabase
    .from('follow_ups')
    .update({
      status,
      outcome: outcome?.trim() || null,
      completed_at: status === 'completed' ? now : null,
    })
    .eq('id', followUpId);
  if (fu?.lead_id) {
    await supabase.from('leads').update({ last_activity_at: now }).eq('id', fu.lead_id);
  }
}
