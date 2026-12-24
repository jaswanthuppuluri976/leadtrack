/**
 * India Standard Time (Asia/Kolkata) date & period utilities.
 * Ensures monthly targets, reporting boundaries, follow-ups, and stale-lead
 * calculations strictly follow IST regardless of browser timezone.
 */

export const IST_TIMEZONE = 'Asia/Kolkata';

/** Returns YYYY-MM in Asia/Kolkata */
export function getISTMonthKey(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return getISTMonthKey(new Date());
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}

/** Returns YYYY-MM-DD in Asia/Kolkata */
export function getISTDateKey(dateInput: Date | string = new Date()): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return getISTDateKey(new Date());
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/** Human-readable date in IST (e.g., 24 Dec 2026) */
export function formatISTDate(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  // If already YYYY-MM-DD, anchor to noon IST to avoid day shift
  const d =
    typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? new Date(`${dateInput}T12:00:00+05:30`)
      : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/** Human-readable date & time in IST (e.g., 24 Dec 2026, 07:30 pm) */
export function formatISTDateTime(dateInput: string | Date | null | undefined): string {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/** Month label like "December 2026" from YYYY-MM */
export function formatMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const d = new Date(`${match[1]}-${match[2]}-15T12:00:00+05:30`);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    month: 'long',
    year: 'numeric',
  }).format(d);
}

/** Returns last N IST month keys including current, ascending */
export function getRecentISTMonths(count = 6, fromDate: Date = new Date()): string[] {
  const cur = getISTMonthKey(fromDate);
  const [y, m] = cur.split('-').map(Number);
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(y, m - 1 - i, 15));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    months.push(`${yy}-${mm}`);
  }
  return months;
}

/** Number of whole days elapsed between an ISO timestamp and now (in IST day terms) */
export function daysSinceIST(isoTimestamp: string, now: Date = new Date()): number {
  const past = new Date(isoTimestamp);
  if (Number.isNaN(past.getTime())) return 0;
  const diffMs = now.getTime() - past.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

/** Checks if a date string YYYY-MM-DD falls within an IST month key YYYY-MM */
export function isInISTMonth(dateOrIso: string | null | undefined, monthKey: string): boolean {
  if (!dateOrIso) return false;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateOrIso)) {
    return dateOrIso.startsWith(monthKey);
  }
  return getISTMonthKey(dateOrIso) === monthKey;
}
