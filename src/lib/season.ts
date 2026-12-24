// Winter edition: on from 1 December to the end of February, unless the learner turns it off
// (Settings → "Qish rejimi"). Outside those months the app looks exactly as before.
import { useApp } from '../store/store';
import { dayKey, parseKey } from './dates';
import type { DayActivity } from '../types';

export const isWinterSeason = (d: Date = new Date()): boolean => d.getMonth() === 11 || d.getMonth() <= 1;

export const winterOn = (setting?: boolean, d: Date = new Date()): boolean => setting !== false && isWinterSeason(d);

export function useWinter(): boolean {
  return winterOn(useApp().settings.winter);
}

export const TREE_TOYS = 12;

/** Days with XP since 1 December of the running winter — each one hangs a toy on the tree. */
export function winterStudyDays(activity: Record<string, DayActivity>, now: Date = new Date()): number {
  const year = now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;
  const from = dayKey(new Date(year, 11, 1));
  const to = dayKey(now);
  return Object.entries(activity).filter(([k, a]) => k >= from && k <= to && a.xp > 0).length;
}

/** Whole days left until 1 January; null once the holiday has passed (January, February). */
export function daysToNewYear(todayKey: string): number | null {
  const d = parseKey(todayKey);
  return d.getMonth() === 11 ? 32 - d.getDate() : null;
}
