import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  loginWithEmail,
  logoutUser,
  restoreSession,
} from '../services/authService';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getUnreadNotificationCount } from '../services/notificationService';
import { getOfflineLeads, removeOfflineLead, updateOfflineLeadStatus } from '../lib/offlineQueue';
import { createLead, DuplicateLeadError } from '../services/leadService';
import type { AuthUserContext, OfflineLeadDraft } from '../types';

interface AuthContextValue {
  user: AuthUserContext | null;
  loading: boolean;
  unreadNotifications: number;
  isOnline: boolean;
  offlineLeads: OfflineLeadDraft[];
  syncingOffline: boolean;
  login: (email: string, password: string) => Promise<AuthUserContext>;
  logout: (clearOfflinePending?: boolean) => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshOfflineQueue: () => void;
  syncOfflineLeads: () => Promise<{ synced: number; conflicts: number; failed: number }>;
  dismissOfflineLead: (clientTempId: string) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUserContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineLeads, setOfflineLeads] = useState<OfflineLeadDraft[]>([]);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const refreshNotifications = useCallback(async (profileId?: string) => {
    const pid = profileId ?? user?.profile.id;
    if (!pid) {
      setUnreadNotifications(0);
      return;
    }
    try {
      const count = await getUnreadNotificationCount(pid);
      setUnreadNotifications(count);
    } catch {
      // ignore offline error
    }
  }, [user?.profile.id]);

  const refreshOfflineQueue = useCallback((profileId?: string) => {
    const pid = profileId ?? user?.profile.id;
    if (!pid) {
      setOfflineLeads([]);
      return;
    }
    setOfflineLeads(getOfflineLeads(pid));
  }, [user?.profile.id]);

  const refreshUser = useCallback(async () => {
    const ctx = await restoreSession();
    setUser(ctx);
    if (ctx) {
      await refreshNotifications(ctx.profile.id);
      refreshOfflineQueue(ctx.profile.id);
    } else {
      setUnreadNotifications(0);
      setOfflineLeads([]);
    }
  }, [refreshNotifications, refreshOfflineQueue]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const ctx = await restoreSession();
        if (active) {
          setUser(ctx);
          if (ctx) {
            await refreshNotifications(ctx.profile.id);
            refreshOfflineQueue(ctx.profile.id);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    if (isSupabaseConfigured && supabase) {
      const { data: sub } = supabase.auth.onAuthStateChange(async (event) => {
        if (event === 'SIGNED_OUT') {
          setUser(null);
          setUnreadNotifications(0);
        } else if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') {
          const ctx = await restoreSession();
          setUser(ctx);
        }
      });
      return () => {
        active = false;
        sub.subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, []);

  const syncOfflineLeads = useCallback(async () => {
    if (!user || user.profile.role !== 'agent' || !navigator.onLine) {
      return { synced: 0, conflicts: 0, failed: 0 };
    }
    const items = getOfflineLeads(user.profile.id).filter((i) => i.sync_status === 'pending' || i.sync_status === 'error');
    if (items.length === 0) return { synced: 0, conflicts: 0, failed: 0 };

    setSyncingOffline(true);
    let synced = 0;
    let conflicts = 0;
    let failed = 0;

    try {
      for (const draft of items) {
        updateOfflineLeadStatus(draft.client_temp_id, 'syncing');
        try {
          await createLead(user, {
            customer_name: draft.customer_name,
            mobile: draft.mobile,
            area: draft.area,
            occupation: draft.occupation,
            source_id: draft.source_id,
            product_id: draft.product_id,
            expected_annual_premium: draft.expected_annual_premium,
            notes: draft.notes,
            next_follow_up_date: draft.next_follow_up_date,
            client_temp_id: draft.client_temp_id,
          });
          removeOfflineLead(draft.client_temp_id);
          synced++;
        } catch (err) {
          if (err instanceof DuplicateLeadError) {
            updateOfflineLeadStatus(draft.client_temp_id, 'conflict', err.message);
            conflicts++;
          } else {
            updateOfflineLeadStatus(
              draft.client_temp_id,
              'error',
              err instanceof Error ? err.message : 'Sync failed.'
            );
            failed++;
          }
        }
      }
    } finally {
      setSyncingOffline(false);
      refreshOfflineQueue(user.profile.id);
    }

    return { synced, conflicts, failed };
  }, [user, refreshOfflineQueue]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void syncOfflineLeads();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [syncOfflineLeads]);

  const dismissOfflineLead = useCallback(
    (clientTempId: string) => {
      removeOfflineLead(clientTempId);
      refreshOfflineQueue();
    },
    [refreshOfflineQueue]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const ctx = await loginWithEmail(email, password);
      setUser(ctx);
      await refreshNotifications(ctx.profile.id);
      refreshOfflineQueue(ctx.profile.id);
      return ctx;
    },
    [refreshNotifications, refreshOfflineQueue]
  );

  const logout = useCallback(async (clearOfflinePending = false) => {
    await logoutUser(clearOfflinePending);
    setUser(null);
    setUnreadNotifications(0);
    setOfflineLeads([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadNotifications,
        isOnline,
        offlineLeads,
        syncingOffline,
        login,
        logout,
        refreshUser,
        refreshNotifications: () => refreshNotifications(),
        refreshOfflineQueue: () => refreshOfflineQueue(),
        syncOfflineLeads,
        dismissOfflineLead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
