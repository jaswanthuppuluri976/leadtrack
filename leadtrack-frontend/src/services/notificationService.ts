import { loadDemoDb, saveDemoDb } from '../lib/demoStore';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { NotificationItem } from '../types';
import { generateId } from '../utils/formatters';

export async function getNotifications(userId: string): Promise<NotificationItem[]> {
  if (!isSupabaseConfigured || !supabase) {
    return loadDemoDb()
      .notifications.filter((n) => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data ?? []) as NotificationItem[];
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  if (!isSupabaseConfigured || !supabase) {
    return loadDemoDb().notifications.filter((n) => n.user_id === userId && !n.is_read).length;
  }
  const { count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  return count ?? 0;
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    const item = db.notifications.find((n) => n.id === notificationId && n.user_id === userId);
    if (item) {
      item.is_read = true;
      saveDemoDb(db);
    }
    return;
  }
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    db.notifications.forEach((n) => {
      if (n.user_id === userId) n.is_read = true;
    });
    saveDemoDb(db);
    return;
  }
  await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
}

export async function pushNotification(payload: {
  user_id: string;
  title: string;
  message: string;
  type?: NotificationItem['type'];
  related_entity?: string | null;
  related_id?: string | null;
}): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const db = loadDemoDb();
    db.notifications.unshift({
      id: `not-${generateId('not')}`,
      user_id: payload.user_id,
      title: payload.title,
      message: payload.message,
      type: payload.type ?? 'info',
      related_entity: payload.related_entity ?? null,
      related_id: payload.related_id ?? null,
      is_read: false,
      created_at: new Date().toISOString(),
    });
    saveDemoDb(db);
    return;
  }
  await supabase.from('notifications').insert({
    user_id: payload.user_id,
    title: payload.title,
    message: payload.message,
    type: payload.type ?? 'info',
    related_entity: payload.related_entity ?? null,
    related_id: payload.related_id ?? null,
    is_read: false,
  });
}
