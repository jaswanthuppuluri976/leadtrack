import {
  getDemoSessionProfileId,
  loadDemoDb,
  saveDemoDb,
  setDemoSessionProfileId,
} from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { clearOfflineQueue, getUnsyncedCount } from '../lib/offlineQueue';
import type { AuthUserContext, DevelopmentOfficer, Agent, Profile } from '../types';

async function buildDemoContext(profile: Profile): Promise<AuthUserContext> {
  const db = loadDemoDb();
  const doRecord: DevelopmentOfficer | null =
    profile.role === 'do_admin'
      ? db.development_officers.find((d) => d.profile_id === profile.id) ?? null
      : null;
  const agentRecord: Agent | null =
    profile.role === 'agent'
      ? db.agents.find((a) => a.profile_id === profile.id) ?? null
      : null;
  const assignedDo: DevelopmentOfficer | null =
    agentRecord?.do_id
      ? db.development_officers.find((d) => d.id === agentRecord.do_id) ?? null
      : null;
  const assignedDoProfile: Profile | null = assignedDo
    ? db.profiles.find((p) => p.id === assignedDo.profile_id) ?? null
    : null;

  return { profile, doRecord, agentRecord, assignedDo, assignedDoProfile };
}

async function buildSupabaseContext(userId: string): Promise<AuthUserContext | null> {
  if (!supabase) return null;

  const { data: profile, error: profErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();

  if (profErr || !profile) {
    await supabase.auth.signOut();
    if (profErr?.code === 'PGRST205') {
      throw new Error('Database tables are not set up yet. Run 001_initial_schema.sql, 002_rls_and_functions.sql, and seed.sql in Supabase SQL Editor.');
    }
    return null;
  }
  const typedProfile = profile as Profile;

  if (!typedProfile.is_active) {
    await supabase.auth.signOut();
    return null;
  }

  let doRecord: DevelopmentOfficer | null = null;
  let agentRecord: Agent | null = null;
  let assignedDo: DevelopmentOfficer | null = null;
  let assignedDoProfile: Profile | null = null;

  if (typedProfile.role === 'do_admin') {
    const { data } = await supabase
      .from('development_officers')
      .select('*')
      .eq('profile_id', userId)
      .single();
    if (data && !(data as DevelopmentOfficer).is_active) {
      await supabase.auth.signOut();
      return null;
    }
    doRecord = (data as DevelopmentOfficer) ?? null;
  }

  if (typedProfile.role === 'agent') {
    const { data } = await supabase
      .from('agents')
      .select('*')
      .eq('profile_id', userId)
      .single();
    if (data && !(data as Agent).is_active) {
      await supabase.auth.signOut();
      return null;
    }
    agentRecord = (data as Agent) ?? null;
    if (agentRecord?.do_id) {
      const { data: dData } = await supabase
        .from('development_officers')
        .select('*')
        .eq('id', agentRecord.do_id)
        .single();
      assignedDo = (dData as DevelopmentOfficer) ?? null;
      if (assignedDo) {
        const { data: dp } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', assignedDo.profile_id)
          .single();
        assignedDoProfile = (dp as Profile) ?? null;
      }
    }
  }

  return { profile: typedProfile, doRecord, agentRecord, assignedDo, assignedDoProfile };
}

export async function loginWithEmail(email: string, password: string): Promise<AuthUserContext> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    throw new Error('Please enter both email and password.');
  }

  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const profile = db.profiles.find((p) => p.email.toLowerCase() === cleanEmail);
    if (!profile || db.passwords[cleanEmail] !== password) {
      throw new Error('Invalid email or password.');
    }
    if (!profile.is_active) {
      throw new Error('Your account has been deactivated. Contact your administrator.');
    }
    if (profile.role === 'do_admin') {
      const doRec = db.development_officers.find((d) => d.profile_id === profile.id);
      if (doRec && !doRec.is_active) {
        throw new Error('Your Development Officer account is deactivated.');
      }
    }
    if (profile.role === 'agent') {
      const agRec = db.agents.find((a) => a.profile_id === profile.id);
      if (agRec && !agRec.is_active) {
        throw new Error('Your Agent account has been deactivated. Contact your DO.');
      }
    }
    setDemoSessionProfileId(profile.id);
    return buildDemoContext(profile);
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error || !data.user) {
    throw new Error(error?.message || 'Invalid email or password.');
  }
  const ctx = await buildSupabaseContext(data.user.id);
  if (!ctx) {
    throw new Error('Your account is inactive or missing a valid role profile.');
  }
  return ctx;
}

export async function restoreSession(): Promise<AuthUserContext | null> {
  if (!isSupabaseConfigured || !supabase) {
    const profileId = getDemoSessionProfileId();
    if (!profileId) return null;
    const db = loadDemoDb();
    const profile = db.profiles.find((p) => p.id === profileId);
    if (!profile || !profile.is_active) {
      setDemoSessionProfileId(null);
      return null;
    }
    if (profile.role === 'agent') {
      const ag = db.agents.find((a) => a.profile_id === profile.id);
      if (ag && !ag.is_active) {
        setDemoSessionProfileId(null);
        return null;
      }
    }
    if (profile.role === 'do_admin') {
      const d = db.development_officers.find((x) => x.profile_id === profile.id);
      if (d && !d.is_active) {
        setDemoSessionProfileId(null);
        return null;
      }
    }
    return buildDemoContext(profile);
  }

  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;
  return buildSupabaseContext(user.id);
}

export function getLogoutPendingOfflineCount(profileId?: string): number {
  return getUnsyncedCount(profileId);
}

export async function logoutUser(clearOfflinePending = false): Promise<void> {
  if (clearOfflinePending) {
    clearOfflineQueue();
  }
  // Clear any service worker dynamic/private caches on shared device logout
  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_PRIVATE_CACHES' });
  }
  if (!isSupabaseConfigured || !supabase) {
    setDemoSessionProfileId(null);
    return;
  }
  await supabase.auth.signOut();
}

export async function updateOwnProfile(
  profileId: string,
  updates: { full_name: string; mobile: string }
): Promise<Profile> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const idx = db.profiles.findIndex((p) => p.id === profileId);
    if (idx === -1) throw new Error('Profile not found.');
    db.profiles[idx] = {
      ...db.profiles[idx],
      full_name: updates.full_name.trim(),
      mobile: updates.mobile.trim(),
      updated_at: new Date().toISOString(),
    };
    saveDemoDb(db);
    return db.profiles[idx];
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({ full_name: updates.full_name.trim(), mobile: updates.mobile.trim() })
    .eq('id', profileId)
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Profile;
}

export async function updateOwnPassword(currentPassword: string, newPassword: string, email: string): Promise<void> {
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters long.');
  }
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const key = email.toLowerCase();
    if (db.passwords[key] !== currentPassword) {
      throw new Error('Current password is incorrect.');
    }
    db.passwords[key] = newPassword;
    saveDemoDb(db);
    return;
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
}

export async function getMasterAdminProfile(): Promise<Profile | null> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    return db.profiles.find((p) => p.role === 'master_admin' && p.is_active) ?? null;
  }
  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'master_admin')
    .eq('is_active', true)
    .limit(1)
    .maybeSingle();
  return (data as Profile) ?? null;
}
