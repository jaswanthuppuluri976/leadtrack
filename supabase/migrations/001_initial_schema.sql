-- =============================================================================
-- LeadTrack Database Schema – Migration 001
-- Bluconn Internship Program – Round 2
-- PostgreSQL / Supabase
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper: Normalize Indian mobile number to last 10 digits for duplicate checks
CREATE OR REPLACE FUNCTION public.normalize_mobile(raw_mobile TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN length(regexp_replace(coalesce(raw_mobile, ''), '[^0-9]', '', 'g')) >= 10
      THEN right(regexp_replace(coalesce(raw_mobile, ''), '[^0-9]', '', 'g'), 10)
    ELSE regexp_replace(coalesce(raw_mobile, ''), '[^0-9]', '', 'g')
  END;
$$;

-- Helper: Current IST month as 'YYYY-MM'
CREATE OR REPLACE FUNCTION public.current_ist_month()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM');
$$;

-- Helper: Timestamp auto-updater
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. profiles (Linked 1:1 with auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  email TEXT NOT NULL UNIQUE,
  mobile TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('master_admin', 'do_admin', 'agent')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_active ON public.profiles(is_active);

-- -----------------------------------------------------------------------------
-- 2. development_officers
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.development_officers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  do_code TEXT NOT NULL UNIQUE,
  branch_area TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_dos_updated_at ON public.development_officers;
CREATE TRIGGER trg_dos_updated_at
  BEFORE UPDATE ON public.development_officers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. agents (do_id is NULL for direct Master Admin agents)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE RESTRICT,
  do_id UUID NULL REFERENCES public.development_officers(id) ON DELETE RESTRICT,
  agent_code TEXT NOT NULL UNIQUE,
  territory TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_agents_updated_at ON public.agents;
CREATE TRIGGER trg_agents_updated_at
  BEFORE UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_agents_do_id ON public.agents(do_id);
CREATE INDEX IF NOT EXISTS idx_agents_active ON public.agents(is_active);

-- -----------------------------------------------------------------------------
-- 4. lead_stages (Configurable pipeline stages)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  stage_type TEXT NOT NULL CHECK (stage_type IN ('open', 'won', 'lost')),
  sort_order INT NOT NULL DEFAULT 0,
  color TEXT NOT NULL DEFAULT '#2457A6',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_lead_stages_updated_at ON public.lead_stages;
CREATE TRIGGER trg_lead_stages_updated_at
  BEFORE UPDATE ON public.lead_stages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_lead_stages_order ON public.lead_stages(sort_order, is_active);

-- -----------------------------------------------------------------------------
-- 5. products
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. lead_sources
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE CHECK (char_length(trim(name)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_lead_sources_updated_at ON public.lead_sources;
CREATE TRIGGER trg_lead_sources_updated_at
  BEFORE UPDATE ON public.lead_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. leads
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_temp_id TEXT NULL UNIQUE, -- Idempotency key for offline sync deduplication
  customer_name TEXT NOT NULL CHECK (char_length(trim(customer_name)) >= 2),
  mobile TEXT NOT NULL,
  normalized_mobile TEXT GENERATED ALWAYS AS (public.normalize_mobile(mobile)) STORED,
  area TEXT NOT NULL CHECK (char_length(trim(area)) >= 2),
  occupation TEXT NOT NULL DEFAULT '',
  source_id UUID NOT NULL REFERENCES public.lead_sources(id) ON DELETE RESTRICT,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  expected_annual_premium NUMERIC(12, 2) NOT NULL CHECK (expected_annual_premium >= 0),
  actual_annual_premium NUMERIC(12, 2) NULL CHECK (actual_annual_premium IS NULL OR actual_annual_premium >= 0),
  stage_id UUID NOT NULL REFERENCES public.lead_stages(id) ON DELETE RESTRICT,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  do_id UUID NULL REFERENCES public.development_officers(id) ON DELETE RESTRICT,
  notes TEXT NOT NULL DEFAULT '',
  next_follow_up_date DATE NULL,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  policy_issued_at TIMESTAMPTZ NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_leads_updated_at ON public.leads;
CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enforce duplicate mobile blocking within the same DO team at database level
CREATE UNIQUE INDEX IF NOT EXISTS uq_leads_do_mobile
  ON public.leads (COALESCE(do_id, '00000000-0000-0000-0000-000000000000'::uuid), normalized_mobile);

CREATE INDEX IF NOT EXISTS idx_leads_do_id ON public.leads(do_id);
CREATE INDEX IF NOT EXISTS idx_leads_agent_id ON public.leads(agent_id);
CREATE INDEX IF NOT EXISTS idx_leads_stage_id ON public.leads(stage_id);
CREATE INDEX IF NOT EXISTS idx_leads_product_id ON public.leads(product_id);
CREATE INDEX IF NOT EXISTS idx_leads_source_id ON public.leads(source_id);
CREATE INDEX IF NOT EXISTS idx_leads_created_at ON public.leads(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_last_activity ON public.leads(last_activity_at);
CREATE INDEX IF NOT EXISTS idx_leads_follow_up ON public.leads(next_follow_up_date);

-- -----------------------------------------------------------------------------
-- 8. lead_stage_history (Append-only permanent audit log)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_stage_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  old_stage_id UUID NULL REFERENCES public.lead_stages(id) ON DELETE RESTRICT,
  new_stage_id UUID NOT NULL REFERENCES public.lead_stages(id) ON DELETE RESTRICT,
  changed_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stage_history_lead ON public.lead_stage_history(lead_id, created_at DESC);

-- Prevent updates or deletes on lead_stage_history
CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Audit history records are immutable and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_stage_history ON public.lead_stage_history;
CREATE TRIGGER trg_immutable_stage_history
  BEFORE UPDATE OR DELETE ON public.lead_stage_history
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

-- -----------------------------------------------------------------------------
-- 9. lead_activities (Append-only chronological timeline)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lead_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (
    activity_type IN ('created', 'stage_change', 'note', 'visit', 'follow_up', 'meeting', 'reassignment', 'updated')
  ),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_lead_activities_lead ON public.lead_activities(lead_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_immutable_lead_activities ON public.lead_activities;
CREATE TRIGGER trg_immutable_lead_activities
  BEFORE UPDATE OR DELETE ON public.lead_activities
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

-- -----------------------------------------------------------------------------
-- 10. visits
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  do_id UUID NULL REFERENCES public.development_officers(id) ON DELETE RESTRICT,
  visit_date DATE NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  outcome TEXT NOT NULL,
  next_follow_up_date DATE NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visits_agent_date ON public.visits(agent_id, visit_date DESC);
CREATE INDEX IF NOT EXISTS idx_visits_lead ON public.visits(lead_id);

-- -----------------------------------------------------------------------------
-- 11. follow_ups
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follow_ups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  do_id UUID NULL REFERENCES public.development_officers(id) ON DELETE RESTRICT,
  scheduled_date DATE NOT NULL,
  scheduled_time TEXT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  completed_at TIMESTAMPTZ NULL,
  outcome TEXT NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_follow_ups_updated_at ON public.follow_ups;
CREATE TRIGGER trg_follow_ups_updated_at
  BEFORE UPDATE ON public.follow_ups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_follow_ups_agent_date ON public.follow_ups(agent_id, scheduled_date, status);

-- -----------------------------------------------------------------------------
-- 12. meetings (Agent requests to DO Admin or Master Admin)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.meetings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NULL REFERENCES public.leads(id) ON DELETE SET NULL,
  requested_by_agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('do_admin', 'master_admin')),
  recipient_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  do_id UUID NULL REFERENCES public.development_officers(id) ON DELETE RESTRICT,
  meeting_date DATE NOT NULL,
  meeting_time TEXT NOT NULL,
  reason TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'accepted', 'rescheduled', 'declined', 'completed')
  ),
  response_reason TEXT NULL,
  rescheduled_date DATE NULL,
  rescheduled_time TEXT NULL,
  outcome TEXT NULL,
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_meetings_updated_at ON public.meetings;
CREATE TRIGGER trg_meetings_updated_at
  BEFORE UPDATE ON public.meetings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_meetings_recipient ON public.meetings(recipient_profile_id, status);
CREATE INDEX IF NOT EXISTS idx_meetings_agent ON public.meetings(requested_by_agent_id, status);
CREATE INDEX IF NOT EXISTS idx_meetings_do ON public.meetings(do_id, status);

-- -----------------------------------------------------------------------------
-- 13. monthly_targets (Per agent per IST month)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.monthly_targets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  do_id UUID NULL REFERENCES public.development_officers(id) ON DELETE RESTRICT,
  month_year TEXT NOT NULL CHECK (month_year ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  leads_target INT NOT NULL DEFAULT 0 CHECK (leads_target >= 0),
  meetings_target INT NOT NULL DEFAULT 0 CHECK (meetings_target >= 0),
  policies_target INT NOT NULL DEFAULT 0 CHECK (policies_target >= 0),
  premium_target NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (premium_target >= 0),
  set_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agent_id, month_year)
);

DROP TRIGGER IF EXISTS trg_targets_updated_at ON public.monthly_targets;
CREATE TRIGGER trg_targets_updated_at
  BEFORE UPDATE ON public.monthly_targets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_targets_month_do ON public.monthly_targets(month_year, do_id);

-- -----------------------------------------------------------------------------
-- 14. notifications
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  related_entity TEXT NULL,
  related_id UUID NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read, created_at DESC);
