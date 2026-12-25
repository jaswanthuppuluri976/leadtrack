-- =============================================================================
-- LeadTrack RLS Policies & Security-Definer Business Functions – Migration 002
-- Hardened & idempotent (safe to re-run without destroying existing data)
-- Strict tenant / team / owner isolation enforced at PostgreSQL level
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper functions for RLS (SECURITY DEFINER to avoid recursion)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.get_my_email()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND is_active = true);
$$;

CREATE OR REPLACE FUNCTION public.get_my_do_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.id
  FROM public.development_officers d
  JOIN public.profiles p ON p.id = d.profile_id
  WHERE d.profile_id = auth.uid() AND d.is_active = true AND p.is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.get_my_agent_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id
  FROM public.agents a
  JOIN public.profiles p ON p.id = a.profile_id
  WHERE a.profile_id = auth.uid() AND a.is_active = true AND p.is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.get_my_agent_do_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.do_id
  FROM public.agents a
  JOIN public.profiles p ON p.id = a.profile_id
  WHERE a.profile_id = auth.uid() AND a.is_active = true AND p.is_active = true;
$$;

-- -----------------------------------------------------------------------------
-- Business Integrity Triggers
-- -----------------------------------------------------------------------------

-- 1. Prevent DO deactivation while active agents are still assigned
CREATE OR REPLACE FUNCTION public.check_do_deactivation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_active = true AND NEW.is_active = false THEN
    IF EXISTS (
      SELECT 1 FROM public.agents
      WHERE do_id = NEW.id AND is_active = true
    ) THEN
      RAISE EXCEPTION 'Cannot deactivate Development Officer while active agents are still assigned. Reassign all agents first.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_do_deactivation ON public.development_officers;
CREATE TRIGGER trg_check_do_deactivation
  BEFORE UPDATE OF is_active ON public.development_officers
  FOR EACH ROW EXECUTE FUNCTION public.check_do_deactivation();

-- 2. Prevent bypassing change_lead_stage() RPC for direct stage_id / issued edits
CREATE OR REPLACE FUNCTION public.enforce_lead_stage_rpc()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('app.in_stage_rpc', true) = 'true' THEN
    RETURN NEW;
  END IF;
  IF NEW.stage_id IS DISTINCT FROM OLD.stage_id
     OR NEW.policy_issued_at IS DISTINCT FROM OLD.policy_issued_at
     OR NEW.actual_annual_premium IS DISTINCT FROM OLD.actual_annual_premium THEN
    RAISE EXCEPTION 'Stage changes and actual policy premium updates must go through change_lead_stage() to preserve immutable audit history.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_lead_stage_rpc ON public.leads;
CREATE TRIGGER trg_enforce_lead_stage_rpc
  BEFORE UPDATE ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.enforce_lead_stage_rpc();

-- 3. Auto-update leads.last_activity_at on qualifying visit/follow-up/note events
CREATE OR REPLACE FUNCTION public.touch_lead_last_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.leads
  SET last_activity_at = now()
  WHERE id = NEW.lead_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_visit_touch_lead ON public.visits;
CREATE TRIGGER trg_visit_touch_lead
  AFTER INSERT ON public.visits
  FOR EACH ROW EXECUTE FUNCTION public.touch_lead_last_activity();

DROP TRIGGER IF EXISTS trg_followup_touch_lead ON public.follow_ups;
CREATE TRIGGER trg_followup_touch_lead
  AFTER INSERT OR UPDATE ON public.follow_ups
  FOR EACH ROW EXECUTE FUNCTION public.touch_lead_last_activity();

DROP TRIGGER IF EXISTS trg_activity_touch_lead ON public.lead_activities;
CREATE TRIGGER trg_activity_touch_lead
  AFTER INSERT ON public.lead_activities
  FOR EACH ROW EXECUTE FUNCTION public.touch_lead_last_activity();

-- -----------------------------------------------------------------------------
-- Safe RPC: Check duplicate mobile inside caller's DO team WITHOUT leaking details
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.check_duplicate_lead_mobile(p_mobile TEXT, p_exclude_lead_id UUID DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_my_role();
  v_do_id UUID;
  v_norm TEXT := public.normalize_mobile(p_mobile);
BEGIN
  IF v_role = 'agent' THEN
    v_do_id := public.get_my_agent_do_id();
  ELSIF v_role = 'do_admin' THEN
    v_do_id := public.get_my_do_id();
  ELSE
    RETURN false;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.leads
    WHERE COALESCE(do_id, '00000000-0000-0000-0000-000000000000'::uuid)
        = COALESCE(v_do_id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND normalized_mobile = v_norm
      AND (p_exclude_lead_id IS NULL OR id <> p_exclude_lead_id)
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- Safe RPC: Atomic stage change with immutable history & policy issued rules
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.change_lead_stage(
  p_lead_id UUID,
  p_new_stage_id UUID,
  p_actual_premium NUMERIC DEFAULT NULL,
  p_note TEXT DEFAULT NULL
)
RETURNS public.leads
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_my_role();
  v_uid UUID := auth.uid();
  v_lead public.leads;
  v_old_stage public.lead_stages;
  v_new_stage public.lead_stages;
BEGIN
  IF v_role IS NULL THEN
    RAISE EXCEPTION 'Unauthorized or inactive account.';
  END IF;

  SELECT * INTO v_lead FROM public.leads WHERE id = p_lead_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lead not found.';
  END IF;

  -- Enforce access scope
  IF v_role = 'agent' AND v_lead.agent_id <> public.get_my_agent_id() THEN
    RAISE EXCEPTION 'Forbidden: You can only update your own leads.';
  ELSIF v_role = 'do_admin' AND v_lead.do_id IS DISTINCT FROM public.get_my_do_id() THEN
    RAISE EXCEPTION 'Forbidden: Lead belongs to another Development Officer.';
  END IF;

  SELECT * INTO v_old_stage FROM public.lead_stages WHERE id = v_lead.stage_id;
  SELECT * INTO v_new_stage FROM public.lead_stages WHERE id = p_new_stage_id;

  IF NOT FOUND OR v_new_stage.is_active = false THEN
    RAISE EXCEPTION 'Selected stage is inactive or invalid.';
  END IF;

  IF v_new_stage.id = v_old_stage.id THEN
    RAISE EXCEPTION 'Lead is already in that stage.';
  END IF;

  -- Authorize this transaction for trg_enforce_lead_stage_rpc
  PERFORM set_config('app.in_stage_rpc', 'true', true);

  IF v_new_stage.stage_type = 'won' THEN
    IF p_actual_premium IS NULL OR p_actual_premium <= 0 THEN
      RAISE EXCEPTION 'Actual annual premium must be greater than zero when issuing a policy.';
    END IF;
    UPDATE public.leads
    SET stage_id = p_new_stage_id,
        actual_annual_premium = p_actual_premium,
        policy_issued_at = COALESCE(policy_issued_at, now()),
        last_activity_at = now()
    WHERE id = p_lead_id
    RETURNING * INTO v_lead;
  ELSE
    -- Moving back from Won clears issued status & actual premium counts
    UPDATE public.leads
    SET stage_id = p_new_stage_id,
        actual_annual_premium = CASE WHEN v_old_stage.stage_type = 'won' THEN NULL ELSE actual_annual_premium END,
        policy_issued_at = CASE WHEN v_old_stage.stage_type = 'won' THEN NULL ELSE policy_issued_at END,
        last_activity_at = now()
    WHERE id = p_lead_id
    RETURNING * INTO v_lead;
  END IF;

  -- Append immutable stage history record
  INSERT INTO public.lead_stage_history (lead_id, old_stage_id, new_stage_id, changed_by, note)
  VALUES (p_lead_id, v_old_stage.id, v_new_stage.id, v_uid, p_note);

  -- Append immutable activity log
  INSERT INTO public.lead_activities (lead_id, activity_type, title, description, metadata, created_by)
  VALUES (
    p_lead_id,
    'stage_change',
    'Stage changed: ' || v_old_stage.name || ' → ' || v_new_stage.name,
    COALESCE(NULLIF(trim(p_note), ''), 'Stage updated to ' || v_new_stage.name),
    jsonb_build_object(
      'old_stage_id', v_old_stage.id,
      'old_stage_name', v_old_stage.name,
      'new_stage_id', v_new_stage.id,
      'new_stage_name', v_new_stage.name,
      'actual_annual_premium', p_actual_premium
    ),
    v_uid
  );

  RETURN v_lead;
END;
$$;

-- -----------------------------------------------------------------------------
-- Safe RPC: Reassign single or bulk leads while preserving all history
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reassign_leads(
  p_lead_ids UUID[],
  p_to_agent_id UUID,
  p_reason TEXT DEFAULT 'Lead reassignment'
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role TEXT := public.get_my_role();
  v_uid UUID := auth.uid();
  v_target_agent public.agents;
  v_lead public.leads;
  v_count INT := 0;
BEGIN
  IF v_role NOT IN ('master_admin', 'do_admin') THEN
    RAISE EXCEPTION 'Forbidden: Only Master Admin or Development Officer can reassign leads.';
  END IF;

  SELECT * INTO v_target_agent FROM public.agents WHERE id = p_to_agent_id;
  IF NOT FOUND OR v_target_agent.is_active = false THEN
    RAISE EXCEPTION 'Cannot reassign leads to an inactive or nonexistent agent.';
  END IF;

  IF v_role = 'do_admin' AND v_target_agent.do_id IS DISTINCT FROM public.get_my_do_id() THEN
    RAISE EXCEPTION 'Forbidden: Destination agent does not belong to your team.';
  END IF;

  FOR v_lead IN
    SELECT * FROM public.leads WHERE id = ANY(p_lead_ids) FOR UPDATE
  LOOP
    IF v_role = 'do_admin' AND v_lead.do_id IS DISTINCT FROM public.get_my_do_id() THEN
      RAISE EXCEPTION 'Forbidden: Cannot reassign leads from another Development Officer.';
    END IF;

    IF v_lead.agent_id <> p_to_agent_id THEN
      UPDATE public.leads
      SET agent_id = p_to_agent_id,
          do_id = v_target_agent.do_id,
          last_activity_at = now()
      WHERE id = v_lead.id;

      INSERT INTO public.lead_activities (lead_id, activity_type, title, description, metadata, created_by)
      VALUES (
        v_lead.id,
        'reassignment',
        'Lead reassigned',
        COALESCE(NULLIF(trim(p_reason), ''), 'Lead reassigned to another agent'),
        jsonb_build_object(
          'from_agent_id', v_lead.agent_id,
          'to_agent_id', p_to_agent_id,
          'from_do_id', v_lead.do_id,
          'to_do_id', v_target_agent.do_id
        ),
        v_uid
      );

      v_count := v_count + 1;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Restrict RPC execution to authenticated users only
REVOKE ALL ON FUNCTION public.check_duplicate_lead_mobile(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_duplicate_lead_mobile(TEXT, UUID) TO authenticated;

REVOKE ALL ON FUNCTION public.change_lead_stage(UUID, UUID, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.change_lead_stage(UUID, UUID, NUMERIC, TEXT) TO authenticated;

REVOKE ALL ON FUNCTION public.reassign_leads(UUID[], UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reassign_leads(UUID[], UUID, TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- Enable Row Level Security on ALL 14 tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.development_officers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_stage_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- profiles (users CANNOT change their own role, is_active, or email)
DROP POLICY IF EXISTS "profiles_select_scope" ON public.profiles;
CREATE POLICY "profiles_select_scope" ON public.profiles FOR SELECT
USING (
  id = auth.uid()
  OR public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND id IN (
      SELECT profile_id FROM public.agents WHERE do_id = public.get_my_do_id()
  ))
  OR (public.get_my_role() = 'agent' AND (
      role = 'master_admin'
      OR id IN (SELECT profile_id FROM public.development_officers WHERE id = public.get_my_agent_do_id())
  ))
);

DROP POLICY IF EXISTS "profiles_update_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_self_or_admin" ON public.profiles FOR UPDATE
USING (
  (id = auth.uid() AND public.is_active_user())
  OR public.get_my_role() = 'master_admin'
)
WITH CHECK (
  (
    id = auth.uid()
    AND public.is_active_user()
    AND role = public.get_my_role()
    AND is_active = true
    AND email = public.get_my_email()
  )
  OR public.get_my_role() = 'master_admin'
);

-- development_officers
DROP POLICY IF EXISTS "dos_select_scope" ON public.development_officers;
CREATE POLICY "dos_select_scope" ON public.development_officers FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR profile_id = auth.uid()
  OR id = public.get_my_agent_do_id()
);

DROP POLICY IF EXISTS "dos_master_write" ON public.development_officers;
CREATE POLICY "dos_master_write" ON public.development_officers FOR ALL
USING (public.get_my_role() = 'master_admin')
WITH CHECK (public.get_my_role() = 'master_admin');

-- agents
DROP POLICY IF EXISTS "agents_select_scope" ON public.agents;
CREATE POLICY "agents_select_scope" ON public.agents FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (profile_id = auth.uid() AND public.is_active_user())
);

DROP POLICY IF EXISTS "agents_insert_scope" ON public.agents;
CREATE POLICY "agents_insert_scope" ON public.agents FOR INSERT
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
);

DROP POLICY IF EXISTS "agents_update_scope" ON public.agents;
CREATE POLICY "agents_update_scope" ON public.agents FOR UPDATE
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
)
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
);

-- Reference config tables (read by active users, managed by Master Admin)
DROP POLICY IF EXISTS "stages_select_active" ON public.lead_stages;
CREATE POLICY "stages_select_active" ON public.lead_stages FOR SELECT USING (public.is_active_user());
DROP POLICY IF EXISTS "stages_master_write" ON public.lead_stages;
CREATE POLICY "stages_master_write" ON public.lead_stages FOR ALL
  USING (public.get_my_role() = 'master_admin') WITH CHECK (public.get_my_role() = 'master_admin');

DROP POLICY IF EXISTS "products_select_active" ON public.products;
CREATE POLICY "products_select_active" ON public.products FOR SELECT USING (public.is_active_user());
DROP POLICY IF EXISTS "products_master_write" ON public.products;
CREATE POLICY "products_master_write" ON public.products FOR ALL
  USING (public.get_my_role() = 'master_admin') WITH CHECK (public.get_my_role() = 'master_admin');

DROP POLICY IF EXISTS "sources_select_active" ON public.lead_sources;
CREATE POLICY "sources_select_active" ON public.lead_sources FOR SELECT USING (public.is_active_user());
DROP POLICY IF EXISTS "sources_master_write" ON public.lead_sources;
CREATE POLICY "sources_master_write" ON public.lead_sources FOR ALL
  USING (public.get_my_role() = 'master_admin') WITH CHECK (public.get_my_role() = 'master_admin');

-- leads (STRICT ISOLATION)
DROP POLICY IF EXISTS "leads_select_scope" ON public.leads;
CREATE POLICY "leads_select_scope" ON public.leads FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (public.get_my_role() = 'agent' AND agent_id = public.get_my_agent_id())
);

DROP POLICY IF EXISTS "leads_insert_scope" ON public.leads;
CREATE POLICY "leads_insert_scope" ON public.leads FOR INSERT
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (
    public.get_my_role() = 'agent'
    AND agent_id = public.get_my_agent_id()
    AND do_id IS NOT DISTINCT FROM public.get_my_agent_do_id()
    AND created_by = auth.uid()
    AND actual_annual_premium IS NULL
    AND policy_issued_at IS NULL
    AND EXISTS (
      SELECT 1 FROM public.lead_stages s
      WHERE s.id = stage_id AND s.is_active = true AND s.stage_type = 'open'
    )
  )
);

DROP POLICY IF EXISTS "leads_update_scope" ON public.leads;
CREATE POLICY "leads_update_scope" ON public.leads FOR UPDATE
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (public.get_my_role() = 'agent' AND agent_id = public.get_my_agent_id())
)
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (
    public.get_my_role() = 'agent'
    AND agent_id = public.get_my_agent_id()
    AND do_id IS NOT DISTINCT FROM public.get_my_agent_do_id()
  )
);

-- lead_stage_history (read in scope, append only)
DROP POLICY IF EXISTS "stage_history_select_scope" ON public.lead_stage_history;
CREATE POLICY "stage_history_select_scope" ON public.lead_stage_history FOR SELECT
USING (EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id));

DROP POLICY IF EXISTS "stage_history_insert_scope" ON public.lead_stage_history;
CREATE POLICY "stage_history_insert_scope" ON public.lead_stage_history FOR INSERT
WITH CHECK (
  changed_by = auth.uid()
  AND EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id)
);

-- lead_activities (read in scope, append only)
DROP POLICY IF EXISTS "activities_select_scope" ON public.lead_activities;
CREATE POLICY "activities_select_scope" ON public.lead_activities FOR SELECT
USING (EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id));

DROP POLICY IF EXISTS "activities_insert_scope" ON public.lead_activities;
CREATE POLICY "activities_insert_scope" ON public.lead_activities FOR INSERT
WITH CHECK (
  created_by = auth.uid()
  AND EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id)
);

-- visits
DROP POLICY IF EXISTS "visits_select_scope" ON public.visits;
CREATE POLICY "visits_select_scope" ON public.visits FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (public.get_my_role() = 'agent' AND agent_id = public.get_my_agent_id())
);

DROP POLICY IF EXISTS "visits_insert_scope" ON public.visits;
CREATE POLICY "visits_insert_scope" ON public.visits FOR INSERT
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (
    public.get_my_role() = 'agent'
    AND agent_id = public.get_my_agent_id()
    AND do_id IS NOT DISTINCT FROM public.get_my_agent_do_id()
    AND created_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND l.agent_id = public.get_my_agent_id())
  )
);

-- follow_ups
DROP POLICY IF EXISTS "follow_ups_select_scope" ON public.follow_ups;
CREATE POLICY "follow_ups_select_scope" ON public.follow_ups FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (public.get_my_role() = 'agent' AND agent_id = public.get_my_agent_id())
);

DROP POLICY IF EXISTS "follow_ups_insert_scope" ON public.follow_ups;
CREATE POLICY "follow_ups_insert_scope" ON public.follow_ups FOR INSERT
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (
    public.get_my_role() = 'agent'
    AND agent_id = public.get_my_agent_id()
    AND do_id IS NOT DISTINCT FROM public.get_my_agent_do_id()
    AND created_by = auth.uid()
    AND EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND l.agent_id = public.get_my_agent_id())
  )
);

DROP POLICY IF EXISTS "follow_ups_update_scope" ON public.follow_ups;
CREATE POLICY "follow_ups_update_scope" ON public.follow_ups FOR UPDATE
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (public.get_my_role() = 'agent' AND agent_id = public.get_my_agent_id())
);

-- meetings (visible only to requester, intended recipient, and Master Admin)
DROP POLICY IF EXISTS "meetings_select_scope" ON public.meetings;
CREATE POLICY "meetings_select_scope" ON public.meetings FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR recipient_profile_id = auth.uid()
  OR (public.get_my_role() = 'agent' AND requested_by_agent_id = public.get_my_agent_id())
);

DROP POLICY IF EXISTS "meetings_insert_agent" ON public.meetings;
CREATE POLICY "meetings_insert_agent" ON public.meetings FOR INSERT
WITH CHECK (
  public.get_my_role() = 'agent'
  AND requested_by_agent_id = public.get_my_agent_id()
  AND do_id IS NOT DISTINCT FROM public.get_my_agent_do_id()
  AND status = 'pending'
  AND (lead_id IS NULL OR EXISTS (SELECT 1 FROM public.leads l WHERE l.id = lead_id AND l.agent_id = public.get_my_agent_id()))
  AND (
    (recipient_role = 'master_admin' AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = recipient_profile_id AND p.role = 'master_admin' AND p.is_active = true
    ))
    OR
    (recipient_role = 'do_admin' AND EXISTS (
      SELECT 1 FROM public.development_officers d
      WHERE d.id = public.get_my_agent_do_id() AND d.profile_id = recipient_profile_id AND d.is_active = true
    ))
  )
);

DROP POLICY IF EXISTS "meetings_update_recipient" ON public.meetings;
CREATE POLICY "meetings_update_recipient" ON public.meetings FOR UPDATE
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND recipient_profile_id = auth.uid())
);

-- monthly_targets
DROP POLICY IF EXISTS "targets_select_scope" ON public.monthly_targets;
CREATE POLICY "targets_select_scope" ON public.monthly_targets FOR SELECT
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
  OR (public.get_my_role() = 'agent' AND agent_id = public.get_my_agent_id())
);

DROP POLICY IF EXISTS "targets_write_scope" ON public.monthly_targets;
CREATE POLICY "targets_write_scope" ON public.monthly_targets FOR ALL
USING (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
)
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (public.get_my_role() = 'do_admin' AND do_id = public.get_my_do_id())
);

-- notifications (scoped so users cannot spam arbitrary accounts)
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT
USING (user_id = auth.uid() AND public.is_active_user());

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE
USING (user_id = auth.uid() AND public.is_active_user());

DROP POLICY IF EXISTS "notifications_insert_active" ON public.notifications;
CREATE POLICY "notifications_insert_active" ON public.notifications FOR INSERT
WITH CHECK (
  public.get_my_role() = 'master_admin'
  OR (
    public.get_my_role() = 'do_admin'
    AND (
      user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = user_id AND p.role = 'master_admin')
      OR EXISTS (SELECT 1 FROM public.agents a WHERE a.profile_id = user_id AND a.do_id = public.get_my_do_id())
    )
  )
  OR (
    public.get_my_role() = 'agent'
    AND (
      user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = user_id AND p.role = 'master_admin')
      OR EXISTS (SELECT 1 FROM public.development_officers d WHERE d.profile_id = user_id AND d.id = public.get_my_agent_do_id())
    )
  )
);
