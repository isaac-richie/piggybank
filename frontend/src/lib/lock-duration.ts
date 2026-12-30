import { LOCK_DURATIONS, type LockDuration } from './contracts';

export const DAY = 86_400;

// Months are 30 days so a custom "3 months" matches the 3-month plan exactly.
export const UNITS = {
  days: { label: 'Days', seconds: DAY },
  weeks: { label: 'Weeks', seconds: 7 * DAY },
  months: { label: 'Months', seconds: 30 * DAY },
  years: { label: 'Years', seconds: 365 * DAY },
} as const;

export type DurationUnit = keyof typeof UNITS;

export type DurationChoice =
  | { kind: 'plan'; plan: LockDuration }
  | { kind: 'custom'; value: string; unit: DurationUnit };

export type LockLimits = { min: number; max: number };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Human length of a lock, in the largest unit that divides it evenly. */
export function describeLock(seconds: number): string {
  const days = Math.round(seconds / DAY);
  if (days > 0 && days % 365 === 0) return plural(days / 365, 'year');
  if (days > 0 && days % 30 === 0) return plural(days / 30, 'month');
  if (days > 0 && days % 7 === 0) return plural(days / 7, 'week');
  return plural(days, 'day');
}

/** Seconds for a choice, or the reason it can't be used. */
export function resolveDuration(
  choice: DurationChoice,
  limits: LockLimits | null
): { seconds: number; error: null } | { seconds: null; error: string | null } {
  if (choice.kind === 'plan') return { seconds: LOCK_DURATIONS[choice.plan], error: null };
  if (!limits) return { seconds: null, error: 'Custom locks are not available on this vault.' };
  if (!choice.value) return { seconds: null, error: null };

  const seconds = Number(choice.value) * UNITS[choice.unit].seconds;
  if (seconds < limits.min) return { seconds: null, error: `The shortest lock is ${describeLock(limits.min)}.` };
  if (seconds > limits.max) return { seconds: null, error: `The longest lock is ${describeLock(limits.max)}.` };
  return { seconds, error: null };
}
