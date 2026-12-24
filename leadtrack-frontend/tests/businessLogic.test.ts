import assert from 'node:assert/strict';
import {
  calculateAchievementPct,
  isLeadStale,
  isValidEmail,
  isValidMobile,
  normalizeMobile,
  safeAvg,
} from '../src/utils/formatters.ts';
import { getISTDateKey, getISTMonthKey, isInISTMonth } from '../src/utils/dateIST.ts';

// 1. Target achievement percentage (Scenario 18 & 22)
assert.equal(calculateAchievementPct(1, 4), 25, '1 of 4 policies must equal 25%');
assert.equal(calculateAchievementPct(0, 0), 0, '0/0 must return 0 (never NaN)');
assert.equal(calculateAchievementPct(5, 0), 0, '5/0 must return 0 (never Infinity)');
assert.equal(calculateAchievementPct(0, 10), 0, '0/10 must return 0');
assert.equal(safeAvg([]), 0, 'Empty average must return 0');

// 2. Mobile validation & normalization (Scenario 13 & 14)
assert.equal(isValidMobile('9876543210'), true);
assert.equal(isValidMobile('+91 9876543210'), true);
assert.equal(isValidMobile('09876543210'), true);
assert.equal(isValidMobile('12345'), false);
assert.equal(isValidMobile('5123456789'), false);
assert.equal(normalizeMobile('+91 98765-43210'), '9876543210');

// 3. Email validation
assert.equal(isValidEmail('owner@leadtrack.demo'), true);
assert.equal(isValidEmail('bad-email'), false);

// 4. Stale lead detection (14+ days; won & lost never stale)
const now = new Date('2026-12-24T12:00:00+05:30');
const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000).toISOString();
const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString();

assert.equal(isLeadStale(fifteenDaysAgo, 'open', now).isStale, true);
assert.equal(isLeadStale(fiveDaysAgo, 'open', now).isStale, false);
assert.equal(isLeadStale(fifteenDaysAgo, 'won', now).isStale, false, 'Won leads are never stale');
assert.equal(isLeadStale(fifteenDaysAgo, 'lost', now).isStale, false, 'Lost leads are never stale');

// 5. IST month boundary handling (Scenario 21)
// 2026-11-30T20:00:00Z is 2026-12-01T01:30:00+05:30 in IST!
const utcLateNov = '2026-11-30T20:00:00.000Z';
assert.equal(getISTDateKey(utcLateNov), '2026-12-01', 'UTC late night Nov 30 must be Dec 1 in IST');
assert.equal(getISTMonthKey(utcLateNov), '2026-12', 'UTC late night Nov 30 must count in Dec IST month');
assert.equal(isInISTMonth(utcLateNov, '2026-12'), true);
assert.equal(isInISTMonth(utcLateNov, '2026-11'), false);

console.log('ALL LeadTrack business logic tests PASSED!');
