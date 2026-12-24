import { loadDemoDb, saveDemoDb } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AuthUserContext, Meeting, MeetingStatus } from '../types';
import { generateId } from '../utils/formatters';
import { getMasterAdminProfile } from './authService';
import { pushNotification } from './notificationService';

export async function getMeetings(ctx: AuthUserContext): Promise<Meeting[]> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const list = db.meetings.filter((m) => {
      if (ctx.profile.role === 'master_admin') return true;
      if (ctx.profile.role === 'do_admin') return m.recipient_profile_id === ctx.profile.id;
      return m.requested_by_agent_id === ctx.agentRecord?.id;
    });
    return list
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((m) => {
        const ag = db.agents.find((a) => a.id === m.requested_by_agent_id);
        const agProf = ag ? db.profiles.find((p) => p.id === ag.profile_id) : undefined;
        const recProf = db.profiles.find((p) => p.id === m.recipient_profile_id);
        const lead = m.lead_id ? db.leads.find((l) => l.id === m.lead_id) : undefined;
        const doRec = m.do_id ? db.development_officers.find((d) => d.id === m.do_id) : undefined;
        const doProf = doRec ? db.profiles.find((p) => p.id === doRec.profile_id) : undefined;
        return {
          ...m,
          agent_name: agProf?.full_name ?? 'Agent',
          recipient_name: recProf?.full_name ?? (m.recipient_role === 'master_admin' ? 'Master Admin' : 'DO'),
          customer_name: lead?.customer_name ?? undefined,
          do_name: doProf?.full_name ?? 'Direct',
        };
      });
  }

  let query = supabase.from('meetings').select('*').order('created_at', { ascending: false });
  if (ctx.profile.role === 'do_admin') {
    query = query.eq('recipient_profile_id', ctx.profile.id);
  } else if (ctx.profile.role === 'agent' && ctx.agentRecord) {
    query = query.eq('requested_by_agent_id', ctx.agentRecord.id);
  }
  const [{ data: meetings, error }, { data: profiles }, { data: agents }, { data: leads }] = await Promise.all([
    query,
    supabase.from('profiles').select('id, full_name'),
    supabase.from('agents').select('id, profile_id'),
    supabase.from('leads').select('id, customer_name'),
  ]);
  if (error) throw new Error(error.message);

  const profMap = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const agProfMap = new Map((agents ?? []).map((a) => [a.id, a.profile_id]));
  const leadMap = new Map((leads ?? []).map((l) => [l.id, l.customer_name]));

  return ((meetings ?? []) as Meeting[]).map((m) => ({
    ...m,
    agent_name: profMap.get(agProfMap.get(m.requested_by_agent_id) ?? '') ?? 'Agent',
    recipient_name: profMap.get(m.recipient_profile_id) ?? 'Recipient',
    customer_name: m.lead_id ? leadMap.get(m.lead_id) : undefined,
  }));
}

export async function requestMeeting(
  ctx: AuthUserContext,
  payload: {
    lead_id: string | null;
    recipient_role: 'do_admin' | 'master_admin';
    meeting_date: string;
    meeting_time: string;
    reason: string;
    notes: string;
  }
): Promise<Meeting> {
  if (ctx.profile.role !== 'agent' || !ctx.agentRecord) {
    throw new Error('Only Agents can request DO or Master Admin meetings.');
  }
  if (!payload.meeting_date || !payload.meeting_time || !payload.reason.trim()) {
    throw new Error('Date, time, and reason are required.');
  }

  let recipientProfileId: string | null = null;
  if (payload.recipient_role === 'do_admin') {
    if (!ctx.assignedDoProfile) {
      throw new Error('No Development Officer is assigned to your account. Please request a meeting with Master Admin.');
    }
    recipientProfileId = ctx.assignedDoProfile.id;
  } else {
    const owner = await getMasterAdminProfile();
    if (!owner) throw new Error('Master Admin account could not be found.');
    recipientProfileId = owner.id;
  }

  const now = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const meeting: Meeting = {
      id: `mtg-${generateId('m')}`,
      lead_id: payload.lead_id || null,
      requested_by_agent_id: ctx.agentRecord.id,
      recipient_role: payload.recipient_role,
      recipient_profile_id: recipientProfileId,
      do_id: ctx.agentRecord.do_id,
      meeting_date: payload.meeting_date,
      meeting_time: payload.meeting_time,
      reason: payload.reason.trim(),
      notes: payload.notes.trim(),
      status: 'pending',
      response_reason: null,
      rescheduled_date: null,
      rescheduled_time: null,
      outcome: null,
      completed_at: null,
      created_at: now,
      updated_at: now,
    };
    db.meetings.unshift(meeting);
    if (payload.lead_id) {
      const lead = db.leads.find((l) => l.id === payload.lead_id);
      if (lead) {
        lead.last_activity_at = now;
        db.lead_activities.unshift({
          id: `act-${generateId('a')}`,
          lead_id: lead.id,
          activity_type: 'meeting',
          title: `Meeting requested (${payload.recipient_role === 'master_admin' ? 'Master Admin' : 'DO'})`,
          description: `${payload.reason.trim()} on ${payload.meeting_date} at ${payload.meeting_time}.`,
          metadata: {},
          created_by: ctx.profile.id,
          created_at: now,
        });
      }
    }
    saveDemoDb(db);
    await pushNotification({
      user_id: recipientProfileId,
      title: 'New Meeting Request',
      message: `${ctx.profile.full_name} requested a meeting on ${payload.meeting_date} at ${payload.meeting_time}.`,
      type: 'meeting',
      related_entity: 'meeting',
      related_id: meeting.id,
    });
    return meeting;
  }

  const { data, error } = await supabase
    .from('meetings')
    .insert({
      lead_id: payload.lead_id || null,
      requested_by_agent_id: ctx.agentRecord.id,
      recipient_role: payload.recipient_role,
      recipient_profile_id: recipientProfileId,
      do_id: ctx.agentRecord.do_id,
      meeting_date: payload.meeting_date,
      meeting_time: payload.meeting_time,
      reason: payload.reason.trim(),
      notes: payload.notes.trim(),
      status: 'pending',
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);

  await pushNotification({
    user_id: recipientProfileId,
    title: 'New Meeting Request',
    message: `${ctx.profile.full_name} requested a meeting on ${payload.meeting_date} at ${payload.meeting_time}.`,
    type: 'meeting',
    related_entity: 'meeting',
    related_id: data.id,
  });

  return data as Meeting;
}

export async function respondToMeeting(
  ctx: AuthUserContext,
  meetingId: string,
  action: {
    status: Exclude<MeetingStatus, 'pending'>;
    response_reason?: string;
    rescheduled_date?: string;
    rescheduled_time?: string;
    outcome?: string;
  }
): Promise<void> {
  if (ctx.profile.role === 'agent') {
    throw new Error('Forbidden: Only DO Admin or Master Admin can manage meeting requests.');
  }
  if (action.status === 'declined' && !action.response_reason?.trim()) {
    throw new Error('Please provide a reason for declining the meeting.');
  }
  if (action.status === 'rescheduled' && (!action.rescheduled_date || !action.rescheduled_time)) {
    throw new Error('Please select a new date and time to reschedule.');
  }
  if (action.status === 'completed' && !action.outcome?.trim()) {
    throw new Error('Please record the meeting outcome.');
  }

  const now = new Date().toISOString();

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const meeting = db.meetings.find((m) => m.id === meetingId);
    if (!meeting) throw new Error('Meeting not found.');
    if (ctx.profile.role === 'do_admin' && meeting.recipient_profile_id !== ctx.profile.id) {
      throw new Error('Forbidden: Meeting is not assigned to you.');
    }

    meeting.status = action.status;
    if (action.response_reason !== undefined) meeting.response_reason = action.response_reason.trim() || null;
    if (action.status === 'rescheduled') {
      meeting.rescheduled_date = action.rescheduled_date ?? null;
      meeting.rescheduled_time = action.rescheduled_time ?? null;
    }
    if (action.status === 'completed') {
      meeting.outcome = action.outcome?.trim() ?? null;
      meeting.completed_at = now;
    }
    meeting.updated_at = now;

    const agent = db.agents.find((a) => a.id === meeting.requested_by_agent_id);
    if (meeting.lead_id) {
      const lead = db.leads.find((l) => l.id === meeting.lead_id);
      if (lead) {
        lead.last_activity_at = now;
        db.lead_activities.unshift({
          id: `act-${generateId('a')}`,
          lead_id: lead.id,
          activity_type: 'meeting',
          title: `Meeting ${action.status}`,
          description: action.outcome?.trim() || action.response_reason?.trim() || `Meeting marked ${action.status}.`,
          metadata: {},
          created_by: ctx.profile.id,
          created_at: now,
        });
      }
    }
    saveDemoDb(db);

    if (agent) {
      await pushNotification({
        user_id: agent.profile_id,
        title: `Meeting ${action.status.charAt(0).toUpperCase() + action.status.slice(1)}`,
        message:
          action.status === 'rescheduled'
            ? `Your meeting was rescheduled to ${action.rescheduled_date} at ${action.rescheduled_time}.`
            : action.status === 'declined'
            ? `Meeting declined: ${action.response_reason}`
            : action.status === 'completed'
            ? `Meeting completed. Outcome: ${action.outcome}`
            : `Your meeting request has been accepted.`,
        type: 'meeting',
        related_entity: 'meeting',
        related_id: meeting.id,
      });
    }
    return;
  }

  const patch: Record<string, unknown> = { status: action.status };
  if (action.response_reason !== undefined) patch.response_reason = action.response_reason.trim() || null;
  if (action.status === 'rescheduled') {
    patch.rescheduled_date = action.rescheduled_date;
    patch.rescheduled_time = action.rescheduled_time;
  }
  if (action.status === 'completed') {
    patch.outcome = action.outcome?.trim();
    patch.completed_at = now;
  }

  const { error } = await supabase.from('meetings').update(patch).eq('id', meetingId);
  if (error) throw new Error(error.message);
}
