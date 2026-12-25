-- =============================================================================
-- LeadTrack Phase 2 Verification Script (Read-Only)
-- Run AFTER 001_initial_schema.sql, 002_rls_and_functions.sql, and seed.sql
-- =============================================================================

-- 1. Verify all 14 tables exist and have Row Level Security enabled
SELECT
  tablename,
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'profiles',
    'development_officers',
    'agents',
    'lead_stages',
    'products',
    'lead_sources',
    'leads',
    'lead_stage_history',
    'lead_activities',
    'visits',
    'follow_ups',
    'meetings',
    'monthly_targets',
    'notifications'
  )
ORDER BY tablename;

-- 2. Verify seed reference data counts (Expected: 8 stages, 6 products, 6 sources)
SELECT 'lead_stages' AS table_name, count(*) AS row_count FROM public.lead_stages
UNION ALL
SELECT 'products', count(*) FROM public.products
UNION ALL
SELECT 'lead_sources', count(*) FROM public.lead_sources
UNION ALL
SELECT 'profiles', count(*) FROM public.profiles;

-- 3. Verify critical business RPCs exist
SELECT routine_name, security_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'check_duplicate_lead_mobile',
    'change_lead_stage',
    'reassign_leads',
    'normalize_mobile',
    'current_ist_month'
  )
ORDER BY routine_name;

-- 4. Verify duplicate mobile unique index exists
SELECT indexname, tablename
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname = 'uq_leads_do_mobile';

-- 5. Verify policy count per table
SELECT tablename, count(*) AS policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;
