export type UserRole = 'master_admin' | 'do_admin' | 'agent';

export type StageType = 'open' | 'won' | 'lost';

export type MeetingStatus = 'pending' | 'accepted' | 'rescheduled' | 'declined' | 'completed';

export type FollowUpStatus = 'pending' | 'completed' | 'cancelled';

export type ActivityType =
  | 'created'
  | 'stage_change'
  | 'note'
  | 'visit'
  | 'follow_up'
  | 'meeting'
  | 'reassignment'
  | 'updated';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  role: UserRole;
  is_active: boolean;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DevelopmentOfficer {
  id: string;
  profile_id: string;
  do_code: string;
  branch_area: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  profile?: Profile;
}

export interface Agent {
  id: string;
  profile_id: string;
  do_id: string | null;
  agent_code: string;
  territory: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  profile?: Profile;
  development_officer?: DevelopmentOfficer | null;
}

export interface LeadStage {
  id: string;
  name: string;
  slug: string;
  description: string;
  stage_type: StageType;
  sort_order: number;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LeadSource {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: string;
  client_temp_id?: string | null;
  customer_name: string;
  mobile: string;
  area: string;
  occupation: string;
  source_id: string;
  product_id: string;
  expected_annual_premium: number;
  actual_annual_premium: number | null;
  stage_id: string;
  agent_id: string;
  do_id: string | null;
  notes: string;
  next_follow_up_date: string | null;
  last_activity_at: string;
  policy_issued_at: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface EnrichedLead extends Lead {
  stage_name: string;
  stage_type: StageType;
  stage_color: string;
  product_name: string;
  source_name: string;
  agent_name: string;
  agent_code: string;
  do_name: string;
  days_since_activity: number;
  is_stale: boolean;
}

export interface LeadStageHistory {
  id: string;
  lead_id: string;
  old_stage_id: string | null;
  new_stage_id: string;
  changed_by: string;
  note: string | null;
  created_at: string;
  old_stage_name?: string;
  new_stage_name?: string;
  changed_by_name?: string;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  activity_type: ActivityType;
  title: string;
  description: string;
  metadata: Record<string, unknown>;
  created_by: string;
  created_at: string;
  created_by_name?: string;
}

export interface Visit {
  id: string;
  lead_id: string;
  agent_id: string;
  do_id: string | null;
  visit_date: string;
  notes: string;
  outcome: string;
  next_follow_up_date: string | null;
  created_by: string;
  created_at: string;
  customer_name?: string;
  agent_name?: string;
}

export interface FollowUp {
  id: string;
  lead_id: string;
  agent_id: string;
  do_id: string | null;
  scheduled_date: string;
  scheduled_time: string | null;
  notes: string;
  status: FollowUpStatus;
  completed_at: string | null;
  outcome: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  customer_name?: string;
  customer_mobile?: string;
  agent_name?: string;
}

export interface Meeting {
  id: string;
  lead_id: string | null;
  requested_by_agent_id: string;
  recipient_role: 'do_admin' | 'master_admin';
  recipient_profile_id: string;
  do_id: string | null;
  meeting_date: string;
  meeting_time: string;
  reason: string;
  notes: string;
  status: MeetingStatus;
  response_reason: string | null;
  rescheduled_date: string | null;
  rescheduled_time: string | null;
  outcome: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  agent_name?: string;
  recipient_name?: string;
  customer_name?: string;
  do_name?: string;
}

export interface MonthlyTarget {
  id: string;
  agent_id: string;
  do_id: string | null;
  month_year: string; // YYYY-MM in IST
  leads_target: number;
  meetings_target: number;
  policies_target: number;
  premium_target: number;
  set_by: string;
  created_at: string;
  updated_at: string;
}

export interface TargetVsActualRow {
  agent_id: string;
  agent_name: string;
  agent_code: string;
  do_id: string | null;
  do_name: string;
  month_year: string;
  leads_target: number;
  leads_actual: number;
  leads_pct: number;
  meetings_target: number;
  meetings_actual: number;
  meetings_pct: number;
  policies_target: number;
  policies_actual: number;
  policies_pct: number;
  premium_target: number;
  premium_actual: number;
  premium_pct: number;
  overall_pct: number;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'meeting' | 'lead' | 'target' | 'warning';
  related_entity: string | null;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface AuthUserContext {
  profile: Profile;
  doRecord: DevelopmentOfficer | null;
  agentRecord: Agent | null;
  assignedDo: DevelopmentOfficer | null;
  assignedDoProfile: Profile | null;
}

export interface LeadFilterParams {
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  doId?: string;
  agentId?: string;
  stageId?: string;
  productId?: string;
  sourceId?: string;
  area?: string;
  staleOnly?: boolean;
}

export interface CreateLeadPayload {
  customer_name: string;
  mobile: string;
  area: string;
  occupation: string;
  source_id: string;
  product_id: string;
  expected_annual_premium: number;
  notes: string;
  next_follow_up_date: string | null;
  client_temp_id?: string | null;
}

export interface OfflineLeadDraft extends CreateLeadPayload {
  client_temp_id: string;
  created_offline_at: string;
  owner_profile_id: string;
  sync_status: 'pending' | 'syncing' | 'conflict' | 'error';
  sync_error?: string;
}
