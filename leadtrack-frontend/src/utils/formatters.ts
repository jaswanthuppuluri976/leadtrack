import type { LeadStage } from '../types';
import { daysSinceIST } from './dateIST.ts';

/**
 * Normalizes a mobile number to its last 10 digits for duplicate comparison.
 */
export function normalizeMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

/**
 * Validates an Indian mobile number (10 digits starting with 6-9, allowing optional +91 / 0 prefix).
 */
export function isValidMobile(mobile: string): boolean {
  const digits = mobile.replace(/\D/g, '');
  let core = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    core = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    core = digits.slice(1);
  }
  return /^[6-9]\d{9}$/.test(core);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Safe target achievement percentage: (actual / target) * 100
 * Never returns NaN or Infinity.
 */
export function calculateAchievementPct(actual: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 0;
  if (!Number.isFinite(actual) || actual <= 0) return 0;
  return Math.round((actual / target) * 1000) / 10;
}

/**
 * Formats currency in Indian Rupees (e.g., ₹1,25,000).
 */
export function formatINR(amount: number | null | undefined): string {
  const safe = Number.isFinite(amount as number) ? (amount as number) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Compact INR formatting for charts/stat cards (e.g., ₹1.2L, ₹45K).
 */
export function formatINRCompact(amount: number | null | undefined): string {
  const safe = Number.isFinite(amount as number) ? (amount as number) : 0;
  if (safe >= 10000000) return `₹${(safe / 10000000).toFixed(2)}Cr`;
  if (safe >= 100000) return `₹${(safe / 100000).toFixed(1)}L`;
  if (safe >= 1000) return `₹${(safe / 1000).toFixed(1)}K`;
  return `₹${safe.toFixed(0)}`;
}

/**
 * Determines whether a lead is stale (>= 14 days with no activity).
 * Issued (won) and Lost leads are NEVER stale.
 */
export function isLeadStale(
  lastActivityAt: string,
  stageType: LeadStage['stage_type'],
  now: Date = new Date()
): { isStale: boolean; days: number } {
  const days = daysSinceIST(lastActivityAt, now);
  if (stageType === 'won' || stageType === 'lost') {
    return { isStale: false, days };
  }
  return { isStale: days >= 14, days };
}

/**
 * Safely generates a CSV string and triggers browser download.
 * Escapes quotes, commas, and newlines; guards against CSV formula injection.
 */
export function exportToCSV(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const escapeCell = (value: string | number | null | undefined): string => {
    const str = value === null || value === undefined ? '' : String(value);
    const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
    if (/[",\n\r]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/** Simple ID generator safe across HTTP/HTTPS */
export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Slugify stage name */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Safe average of percentage array */
export function safeAvg(values: number[]): number {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length === 0) return 0;
  return Math.round((valid.reduce((a, b) => a + b, 0) / valid.length) * 10) / 10;
}
