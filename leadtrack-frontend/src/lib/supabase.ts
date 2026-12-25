import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawSupabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const supabaseUrl = rawSupabaseUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  '';

const looksLikePlaceholder =
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl.includes('your-project-ref') ||
  supabaseAnonKey.includes('your-supabase-anon-key');

/**
 * True when real Supabase environment variables are configured.
 * When false, LeadTrack runs in Local Demo Mode backed by persistent
 * browser storage with identical business logic and role isolation rules.
 */
export const isSupabaseConfigured: boolean = !looksLikePlaceholder;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export const ADMIN_FUNCTION_URL: string =
  ((import.meta.env.VITE_ADMIN_FUNCTION_URL as string | undefined)?.trim()) ||
  (supabaseUrl ? `${supabaseUrl}/functions/v1/admin-manage-user` : '');
