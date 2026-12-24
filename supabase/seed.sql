-- =============================================================================
-- LeadTrack Seed Data (Reference Config + Sample Non-Sensitive Data)
-- Run AFTER 001_initial_schema.sql and 002_rls_and_functions.sql
-- =============================================================================

-- Default Pipeline Stages
INSERT INTO public.lead_stages (name, slug, description, stage_type, sort_order, color, is_active) VALUES
  ('New', 'new', 'Newly captured customer lead awaiting first contact', 'open', 1, '#64748B', true),
  ('Contacted', 'contacted', 'Initial outreach completed via phone or message', 'open', 2, '#2457A6', true),
  ('Met', 'met', 'First in-person or scheduled introductory meeting held', 'open', 3, '#3B82F6', true),
  ('Canvassing', 'canvassing', 'Needs assessment and product discussion in progress', 'open', 4, '#6366F1', true),
  ('DO Meeting', 'do-meeting', 'Escalated consultation with Development Officer', 'open', 5, '#D99A32', true),
  ('Proposal Submitted', 'proposal-submitted', 'Application proposal shared and under review', 'open', 6, '#0F766E', true),
  ('Policy Issued', 'policy-issued', 'Policy successfully issued and recorded as won', 'won', 7, '#18865A', true),
  ('Lost', 'lost', 'Customer declined or lead closed without issuance', 'lost', 8, '#D34D4D', true)
ON CONFLICT (slug) DO NOTHING;

-- Sample Products (Generic, non-LIC-branded dummy offerings)
INSERT INTO public.products (name, description, is_active) VALUES
  ('Term Protection Plan', 'Pure protection coverage plan for family financial security', true),
  ('Whole Life Shield', 'Lifelong protection plan with structured benefit milestones', true),
  ('Endowment Savings Plan', 'Combined savings and protection plan for long-term goals', true),
  ('Child Education Builder', 'Goal-oriented savings plan aligned with higher education costs', true),
  ('Retirement Annuity Plan', 'Systematic post-retirement income planning product', true),
  ('Group Protection Cover', 'Coverage option designed for small businesses and teams', true)
ON CONFLICT (name) DO NOTHING;

-- Default Lead Sources
INSERT INTO public.lead_sources (name, description, is_active) VALUES
  ('Referral', 'Referred by an existing customer or business partner', true),
  ('Existing Customer', 'Cross-sell or repeat inquiry from a current client', true),
  ('Personal Contact', 'Personal network, family, or professional acquaintances', true),
  ('Campaign', 'Local outreach event, seminar, or promotional campaign', true),
  ('Walk-in', 'Direct office walk-in inquiry', true),
  ('Other', 'Miscellaneous lead acquisition channels', true)
ON CONFLICT (name) DO NOTHING;
