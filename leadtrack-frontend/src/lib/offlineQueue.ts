import type { CreateLeadPayload, OfflineLeadDraft } from '../types';
import { generateId } from '../utils/formatters';

const OFFLINE_QUEUE_KEY = 'leadtrack_offline_lead_queue_v1';

function readQueue(): OfflineLeadDraft[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineLeadDraft[]) : [];
  } catch {
    return [];
  }
}

function writeQueue(items: OfflineLeadDraft[]): void {
  localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
}

export function getOfflineLeads(ownerProfileId?: string): OfflineLeadDraft[] {
  const all = readQueue();
  if (!ownerProfileId) return all;
  return all.filter((i) => i.owner_profile_id === ownerProfileId);
}

export function getUnsyncedCount(ownerProfileId?: string): number {
  return getOfflineLeads(ownerProfileId).filter((i) => i.sync_status !== 'syncing').length;
}

export function enqueueOfflineLead(
  ownerProfileId: string,
  payload: CreateLeadPayload
): OfflineLeadDraft {
  const queue = readQueue();
  const draft: OfflineLeadDraft = {
    ...payload,
    client_temp_id: payload.client_temp_id || `off-${generateId('lead')}`,
    created_offline_at: new Date().toISOString(),
    owner_profile_id: ownerProfileId,
    sync_status: 'pending',
  };
  // Prevent duplicate queue entries by client_temp_id
  if (!queue.some((item) => item.client_temp_id === draft.client_temp_id)) {
    queue.unshift(draft);
    writeQueue(queue);
  }
  return draft;
}

export function updateOfflineLeadStatus(
  clientTempId: string,
  status: OfflineLeadDraft['sync_status'],
  error?: string
): void {
  const queue = readQueue().map((item) =>
    item.client_temp_id === clientTempId
      ? { ...item, sync_status: status, sync_error: error }
      : item
  );
  writeQueue(queue);
}

export function removeOfflineLead(clientTempId: string): void {
  const queue = readQueue().filter((item) => item.client_temp_id !== clientTempId);
  writeQueue(queue);
}

export function clearOfflineQueue(): void {
  localStorage.removeItem(OFFLINE_QUEUE_KEY);
}
