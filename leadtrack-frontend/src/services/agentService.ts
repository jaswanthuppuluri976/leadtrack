import { loadDemoDb, saveDemoDb } from '../lib/demoStore';
import { ADMIN_FUNCTION_URL, isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Agent, AuthUserContext, DevelopmentOfficer, Profile } from '../types';
import { generateId, isValidEmail, isValidMobile } from '../utils/formatters';

export interface DOWithStats extends DevelopmentOfficer {
  profile: Profile;
  agent_count: number;
  active_agent_count: number;
  lead_count: number;
  policies_issued: number;
  actual_premium: number;
}

export interface AgentWithStats extends Agent {
  profile: Profile;
  do_name: string;
  lead_count: number;
  policies_issued: number;
  actual_premium: number;
}

async function callAdminEdgeFunction(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!supabase || !ADMIN_FUNCTION_URL) {
    throw new Error('Admin Edge Function is not configured.');
  }
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const apikey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
    '';
  const res = await fetch(ADMIN_FUNCTION_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(apikey ? { apikey } : {}),
      Authorization: token ? `Bearer ${token}` : '',
    },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof json.error === 'string' ? json.error : 'Administrative operation failed.');
  }
  return json;
}

export async function getDevelopmentOfficers(ctx: AuthUserContext): Promise<DOWithStats[]> {
  if (ctx.profile.role === 'agent') {
    throw new Error('Forbidden: Agents cannot list Development Officers.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const wonStageIds = new Set(db.lead_stages.filter((s) => s.stage_type === 'won').map((s) => s.id));
    const list =
      ctx.profile.role === 'master_admin'
        ? db.development_officers
        : db.development_officers.filter((d) => d.id === ctx.doRecord?.id);

    return list.map((d) => {
      const profile = db.profiles.find((p) => p.id === d.profile_id)!;
      const myAgents = db.agents.filter((a) => a.do_id === d.id);
      const myLeads = db.leads.filter((l) => l.do_id === d.id);
      const wonLeads = myLeads.filter((l) => wonStageIds.has(l.stage_id));
      return {
        ...d,
        profile,
        agent_count: myAgents.length,
        active_agent_count: myAgents.filter((a) => a.is_active).length,
        lead_count: myLeads.length,
        policies_issued: wonLeads.length,
        actual_premium: wonLeads.reduce((sum, l) => sum + (l.actual_annual_premium ?? 0), 0),
      };
    });
  }

  let query = supabase.from('development_officers').select('*, profile:profiles(*)');
  if (ctx.profile.role === 'do_admin' && ctx.doRecord) {
    query = query.eq('id', ctx.doRecord.id);
  }
  const { data: dos, error } = await query;
  if (error) throw new Error(error.message);

  const [{ data: agents }, { data: leads }, { data: stages }] = await Promise.all([
    supabase.from('agents').select('id, do_id, is_active'),
    supabase.from('leads').select('id, do_id, stage_id, actual_annual_premium'),
    supabase.from('lead_stages').select('id, stage_type'),
  ]);

  const wonSet = new Set((stages ?? []).filter((s) => s.stage_type === 'won').map((s) => s.id));

  return ((dos ?? []) as Array<DevelopmentOfficer & { profile: Profile }>).map((d) => {
    const myAgents = (agents ?? []).filter((a) => a.do_id === d.id);
    const myLeads = (leads ?? []).filter((l) => l.do_id === d.id);
    const wonLeads = myLeads.filter((l) => wonSet.has(l.stage_id));
    return {
      ...d,
      agent_count: myAgents.length,
      active_agent_count: myAgents.filter((a) => a.is_active).length,
      lead_count: myLeads.length,
      policies_issued: wonLeads.length,
      actual_premium: wonLeads.reduce((sum, l) => sum + Number(l.actual_annual_premium ?? 0), 0),
    };
  });
}

export async function createDevelopmentOfficer(
  ctx: AuthUserContext,
  payload: {
    full_name: string;
    email: string;
    mobile: string;
    password: string;
    branch_area: string;
    is_active: boolean;
  }
): Promise<void> {
  if (ctx.profile.role !== 'master_admin') {
    throw new Error('Forbidden: Only Master Admin can create Development Officers.');
  }
  if (payload.full_name.trim().length < 2) throw new Error('Full name is required.');
  if (!isValidEmail(payload.email)) throw new Error('Enter a valid email address.');
  if (!isValidMobile(payload.mobile)) throw new Error('Enter a valid 10-digit mobile number.');
  if (payload.password.length < 8) throw new Error('Temporary password must be at least 8 characters.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const email = payload.email.trim().toLowerCase();
    if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    const now = new Date().toISOString();
    const profileId = `prof-do-${generateId('u')}`;
    const doId = `do-${generateId('d')}`;
    db.profiles.push({
      id: profileId,
      full_name: payload.full_name.trim(),
      email,
      mobile: payload.mobile.trim(),
      role: 'do_admin',
      is_active: payload.is_active,
      created_at: now,
      updated_at: now,
    });
    db.passwords[email] = payload.password;
    db.development_officers.push({
      id: doId,
      profile_id: profileId,
      do_code: `DO-${1000 + db.development_officers.length + 1}`,
      branch_area: payload.branch_area.trim(),
      is_active: payload.is_active,
      created_at: now,
      updated_at: now,
    });
    saveDemoDb(db);
    return;
  }

  await callAdminEdgeFunction({
    action: 'create_user',
    role: 'do_admin',
    full_name: payload.full_name.trim(),
    email: payload.email.trim().toLowerCase(),
    mobile: payload.mobile.trim(),
    password: payload.password,
    branch_area: payload.branch_area.trim(),
  });
}

export async function updateDevelopmentOfficer(
  ctx: AuthUserContext,
  doId: string,
  updates: { full_name: string; mobile: string; branch_area: string }
): Promise<void> {
  if (ctx.profile.role !== 'master_admin') {
    throw new Error('Forbidden: Only Master Admin can edit Development Officers.');
  }
  if (!isValidMobile(updates.mobile)) throw new Error('Enter a valid 10-digit mobile number.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const d = db.development_officers.find((x) => x.id === doId);
    if (!d) throw new Error('Development Officer not found.');
    const p = db.profiles.find((x) => x.id === d.profile_id);
    if (p) {
      p.full_name = updates.full_name.trim();
      p.mobile = updates.mobile.trim();
      p.updated_at = new Date().toISOString();
    }
    d.branch_area = updates.branch_area.trim();
    d.updated_at = new Date().toISOString();
    saveDemoDb(db);
    return;
  }

  const { data: d } = await supabase
    .from('development_officers')
    .select('profile_id')
    .eq('id', doId)
    .single();
  if (!d) throw new Error('Development Officer not found.');

  const [{ error: doErr }, { error: profErr }] = await Promise.all([
    supabase.from('development_officers').update({ branch_area: updates.branch_area.trim() }).eq('id', doId),
    supabase.from('profiles').update({ full_name: updates.full_name.trim(), mobile: updates.mobile.trim() }).eq('id', d.profile_id),
  ]);
  if (doErr) throw new Error(doErr.message);
  if (profErr) throw new Error(profErr.message);
}

export async function setDOActiveStatus(
  ctx: AuthUserContext,
  doId: string,
  isActive: boolean
): Promise<void> {
  if (ctx.profile.role !== 'master_admin') {
    throw new Error('Forbidden: Only Master Admin can change DO status.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const d = db.development_officers.find((x) => x.id === doId);
    if (!d) throw new Error('Development Officer not found.');
    if (!isActive) {
      const assignedActive = db.agents.filter((a) => a.do_id === doId && a.is_active);
      if (assignedActive.length > 0) {
        throw new Error(
          `Cannot deactivate DO while ${assignedActive.length} active agent(s) are still assigned. Reassign them to another DO first.`
        );
      }
    }
    d.is_active = isActive;
    d.updated_at = new Date().toISOString();
    const p = db.profiles.find((x) => x.id === d.profile_id);
    if (p) {
      p.is_active = isActive;
      p.updated_at = new Date().toISOString();
    }
    saveDemoDb(db);
    return;
  }

  const { data: d } = await supabase
    .from('development_officers')
    .select('profile_id')
    .eq('id', doId)
    .single();
  if (!d) throw new Error('Development Officer not found.');

  if (!isActive) {
    const { count } = await supabase
      .from('agents')
      .select('id', { count: 'exact', head: true })
      .eq('do_id', doId)
      .eq('is_active', true);
    if ((count ?? 0) > 0) {
      throw new Error(
        `Cannot deactivate DO while ${count} active agent(s) are still assigned. Reassign them to another DO first.`
      );
    }
  }

  await callAdminEdgeFunction({ action: 'set_active', target_profile_id: d.profile_id, is_active: isActive });
}

export async function getAgents(ctx: AuthUserContext, filterDoId?: string): Promise<AgentWithStats[]> {
  if (ctx.profile.role === 'agent') {
    throw new Error('Forbidden: Agents cannot list team agents.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const wonStageIds = new Set(db.lead_stages.filter((s) => s.stage_type === 'won').map((s) => s.id));
    let list = db.agents;
    if (ctx.profile.role === 'do_admin') {
      list = list.filter((a) => a.do_id === ctx.doRecord?.id);
    } else if (filterDoId && filterDoId !== 'all') {
      list = filterDoId === 'direct' ? list.filter((a) => a.do_id === null) : list.filter((a) => a.do_id === filterDoId);
    }

    return list.map((a) => {
      const profile = db.profiles.find((p) => p.id === a.profile_id)!;
      const doRec = a.do_id ? db.development_officers.find((d) => d.id === a.do_id) : null;
      const doProf = doRec ? db.profiles.find((p) => p.id === doRec.profile_id) : null;
      const myLeads = db.leads.filter((l) => l.agent_id === a.id);
      const wonLeads = myLeads.filter((l) => wonStageIds.has(l.stage_id));
      return {
        ...a,
        profile,
        do_name: doProf ? doProf.full_name : 'Direct (Master Admin)',
        lead_count: myLeads.length,
        policies_issued: wonLeads.length,
        actual_premium: wonLeads.reduce((sum, l) => sum + (l.actual_annual_premium ?? 0), 0),
      };
    });
  }

  let query = supabase.from('agents').select('*, profile:profiles(*)');
  if (ctx.profile.role === 'do_admin' && ctx.doRecord) {
    query = query.eq('do_id', ctx.doRecord.id);
  } else if (filterDoId && filterDoId !== 'all') {
    query = filterDoId === 'direct' ? query.is('do_id', null) : query.eq('do_id', filterDoId);
  }

  const [{ data: agents, error }, { data: dos }, { data: leads }, { data: stages }] = await Promise.all([
    query,
    supabase.from('development_officers').select('id, profile:profiles(full_name)'),
    supabase.from('leads').select('id, agent_id, stage_id, actual_annual_premium'),
    supabase.from('lead_stages').select('id, stage_type'),
  ]);
  if (error) throw new Error(error.message);

  const wonSet = new Set((stages ?? []).filter((s) => s.stage_type === 'won').map((s) => s.id));
  const doNameMap = new Map<string, string>();
  ((dos ?? []) as Array<{ id: string; profile?: { full_name?: string } }>).forEach((d) => {
    if (d.profile?.full_name) doNameMap.set(d.id, d.profile.full_name);
  });

  return ((agents ?? []) as Array<Agent & { profile: Profile }>).map((a) => {
    const myLeads = (leads ?? []).filter((l) => l.agent_id === a.id);
    const wonLeads = myLeads.filter((l) => wonSet.has(l.stage_id));
    return {
      ...a,
      do_name: a.do_id ? doNameMap.get(a.do_id) ?? 'Development Officer' : 'Direct (Master Admin)',
      lead_count: myLeads.length,
      policies_issued: wonLeads.length,
      actual_premium: wonLeads.reduce((sum, l) => sum + Number(l.actual_annual_premium ?? 0), 0),
    };
  });
}

export async function createAgent(
  ctx: AuthUserContext,
  payload: {
    full_name: string;
    email: string;
    mobile: string;
    password: string;
    territory: string;
    do_id: string | null;
  }
): Promise<void> {
  if (ctx.profile.role === 'agent') {
    throw new Error('Forbidden: Agents cannot create accounts.');
  }
  if (payload.full_name.trim().length < 2) throw new Error('Full name is required.');
  if (!isValidEmail(payload.email)) throw new Error('Enter a valid email address.');
  if (!isValidMobile(payload.mobile)) throw new Error('Enter a valid 10-digit mobile number.');
  if (payload.password.length < 8) throw new Error('Temporary password must be at least 8 characters.');

  // Strictly bind new agents to authenticated DO when created by DO Admin
  const resolvedDoId =
    ctx.profile.role === 'do_admin' ? ctx.doRecord?.id ?? null : payload.do_id;

  if (ctx.profile.role === 'do_admin' && !resolvedDoId) {
    throw new Error('Unable to verify your Development Officer team.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const email = payload.email.trim().toLowerCase();
    if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    if (resolvedDoId) {
      const targetDo = db.development_officers.find((d) => d.id === resolvedDoId && d.is_active);
      if (!targetDo) throw new Error('Selected Development Officer is inactive or invalid.');
    }
    const now = new Date().toISOString();
    const profileId = `prof-agt-${generateId('u')}`;
    const agentId = `agt-${generateId('a')}`;
    db.profiles.push({
      id: profileId,
      full_name: payload.full_name.trim(),
      email,
      mobile: payload.mobile.trim(),
      role: 'agent',
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    db.passwords[email] = payload.password;
    db.agents.push({
      id: agentId,
      profile_id: profileId,
      do_id: resolvedDoId,
      agent_code: `AGT-${2000 + db.agents.length + 1}`,
      territory: payload.territory.trim(),
      is_active: true,
      created_at: now,
      updated_at: now,
    });
    saveDemoDb(db);
    return;
  }

  await callAdminEdgeFunction({
    action: 'create_user',
    role: 'agent',
    full_name: payload.full_name.trim(),
    email: payload.email.trim().toLowerCase(),
    mobile: payload.mobile.trim(),
    password: payload.password,
    territory: payload.territory.trim(),
    do_id: resolvedDoId,
  });
}

export async function updateAgent(
  ctx: AuthUserContext,
  agentId: string,
  updates: { full_name: string; mobile: string; territory: string; do_id?: string | null }
): Promise<void> {
  if (ctx.profile.role === 'agent') throw new Error('Forbidden.');
  if (!isValidMobile(updates.mobile)) throw new Error('Enter a valid 10-digit mobile number.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const ag = db.agents.find((a) => a.id === agentId);
    if (!ag) throw new Error('Agent not found.');
    if (ctx.profile.role === 'do_admin' && ag.do_id !== ctx.doRecord?.id) {
      throw new Error('Forbidden: Cannot edit an agent from another team.');
    }
    const p = db.profiles.find((x) => x.id === ag.profile_id);
    if (p) {
      p.full_name = updates.full_name.trim();
      p.mobile = updates.mobile.trim();
      p.updated_at = new Date().toISOString();
    }
    ag.territory = updates.territory.trim();
    if (ctx.profile.role === 'master_admin' && updates.do_id !== undefined) {
      const oldDoId = ag.do_id;
      ag.do_id = updates.do_id;
      if (oldDoId !== updates.do_id) {
        // Keep agent's leads synced with their moved DO team
        db.leads.forEach((l) => {
          if (l.agent_id === agentId) l.do_id = updates.do_id ?? null;
        });
      }
    }
    ag.updated_at = new Date().toISOString();
    saveDemoDb(db);
    return;
  }

  const { data: ag } = await supabase.from('agents').select('profile_id, do_id').eq('id', agentId).single();
  if (!ag) throw new Error('Agent not found.');
  if (ctx.profile.role === 'do_admin' && ag.do_id !== ctx.doRecord?.id) {
    throw new Error('Forbidden: Cannot edit an agent from another team.');
  }

  const agentPatch: Record<string, unknown> = { territory: updates.territory.trim() };
  if (ctx.profile.role === 'master_admin' && updates.do_id !== undefined) {
    agentPatch.do_id = updates.do_id;
  }

  const [{ error: agErr }, { error: profErr }] = await Promise.all([
    supabase.from('agents').update(agentPatch).eq('id', agentId),
    supabase.from('profiles').update({ full_name: updates.full_name.trim(), mobile: updates.mobile.trim() }).eq('id', ag.profile_id),
  ]);
  if (agErr) throw new Error(agErr.message);
  if (profErr) throw new Error(profErr.message);

  // Keep agent's leads synced with their moved DO team (Master Admin only)
  if (ctx.profile.role === 'master_admin' && updates.do_id !== undefined && updates.do_id !== ag.do_id) {
    const { error: moveErr } = await supabase
      .from('leads')
      .update({ do_id: updates.do_id })
      .eq('agent_id', agentId);
    if (moveErr) throw new Error(moveErr.message);
  }
}

export async function setAgentActiveStatus(
  ctx: AuthUserContext,
  agentId: string,
  isActive: boolean
): Promise<void> {
  if (ctx.profile.role === 'agent') throw new Error('Forbidden.');

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const ag = db.agents.find((a) => a.id === agentId);
    if (!ag) throw new Error('Agent not found.');
    if (ctx.profile.role === 'do_admin' && ag.do_id !== ctx.doRecord?.id) {
      throw new Error('Forbidden: Cannot manage an agent from another team.');
    }
    ag.is_active = isActive;
    ag.updated_at = new Date().toISOString();
    const p = db.profiles.find((x) => x.id === ag.profile_id);
    if (p) {
      p.is_active = isActive;
      p.updated_at = new Date().toISOString();
    }
    saveDemoDb(db);
    return;
  }

  const { data: ag } = await supabase.from('agents').select('profile_id, do_id').eq('id', agentId).single();
  if (!ag) throw new Error('Agent not found.');
  if (ctx.profile.role === 'do_admin' && ag.do_id !== ctx.doRecord?.id) {
    throw new Error('Forbidden: Cannot manage an agent from another team.');
  }

  await callAdminEdgeFunction({ action: 'set_active', target_profile_id: ag.profile_id, is_active: isActive });
}
