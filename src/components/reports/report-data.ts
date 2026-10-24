'use client';

import { useQueries, useQuery } from '@tanstack/react-query';
import { addDays, differenceInCalendarDays, format, startOfMonth } from 'date-fns';
import { useMemo } from 'react';
import { api, type Schemas } from '@/lib/api/client';
import { wat } from '@/lib/format';

export type Period = 'today' | '7d' | '30d' | 'month';
type Purchase = Schemas['AdminPurchase'];
type CheckIn = Schemas['TodayCheckIn'];
type Session = Schemas['AdminSession'];

/** Minimum data before a figure is shown instead of "not enough data yet". */
export const NEEDS = {
  busiestHoursDays: 14,
  verifySamples: 5,
  revenueDays: 2,
} as const;

const PAGE_CAP = 50;
const dateOf = (d: Date | string | number) => format(wat(d), 'yyyy-MM-dd');

export interface Range {
  from: string;
  to: string;
  days: string[];
  prevFrom: string;
  prevTo: string;
}

/** Business-date ranges in Lagos time, plus the equal-length period just before. */
export function periodRange(period: Period, now: number): Range {
  const today = wat(now);
  const start = period === 'today' ? today : period === '7d' ? addDays(today, -6) : period === '30d' ? addDays(today, -29) : startOfMonth(today);
  const length = differenceInCalendarDays(today, start) + 1;
  const days = Array.from({ length }, (_, i) => dateOf(addDays(start, i)));
  return { from: days[0], to: days[days.length - 1], days, prevFrom: dateOf(addDays(start, -length)), prevTo: dateOf(addDays(start, -1)) };
}

export function previousLabel(period: Period, length: number) {
  if (period === 'today') return 'yesterday';
  return `the ${length} days before`;
}

async function allPages<T>(fetchPage: (cursor?: string) => Promise<{ items: T[]; nextCursor?: string | null }>) {
  const items: T[] = [];
  let cursor: string | undefined;
  let pages = 0;
  do {
    const page = await fetchPage(cursor);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
    pages += 1;
  } while (cursor && pages < PAGE_CAP);
  return { items, truncated: !!cursor };
}

/** Verified purchases reviewed between `from` and `to` (inclusive business dates). */
export function useVerifiedPurchases(from: string, to: string) {
  return useQuery({
    queryKey: ['get', '/v1/admin/purchases', { report: { from, to } }],
    staleTime: 60_000,
    queryFn: ({ signal }) =>
      allPages<Purchase>(async (cursor) => {
        const { data, error } = await api.GET('/v1/admin/purchases', {
          params: { query: { status: 'VERIFIED', reviewedFrom: from, reviewedTo: to, sort: 'reviewedAt', order: 'asc', limit: 100, ...(cursor ? { cursor } : {}) } },
          signal,
        });
        if (error || !data) throw error ?? new Error('No data');
        return data;
      }),
  });
}

/** Every check-in for each business date, one request per day (past days never change). */
export function useCheckInsByDay(days: string[], today: string) {
  return useQueries({
    queries: days.map((date) => ({
      queryKey: ['get', '/v1/admin/check-ins/today', { report: date }],
      staleTime: date === today ? 30_000 : Infinity,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        allPages<CheckIn>(async (cursor) => {
          const { data, error } = await api.GET('/v1/admin/check-ins/today', {
            params: { query: { date, limit: 100, order: 'asc', ...(cursor ? { cursor } : {}) } },
            signal,
          });
          if (error || !data) throw error ?? new Error('No data');
          return data;
        }),
    })),
  });
}

export function useAllActiveSessions() {
  return useQuery({
    queryKey: ['get', '/v1/admin/sessions/active', { report: 'all' }],
    staleTime: 60_000,
    queryFn: ({ signal }) =>
      allPages<Session>(async (cursor) => {
        const { data, error } = await api.GET('/v1/admin/sessions/active', {
          params: { query: { limit: 100, ...(cursor ? { cursor } : {}) } },
          signal,
        });
        if (error || !data) throw error ?? new Error('No data');
        return data;
      }),
  });
}

const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export interface RevenueFigures {
  totalKobo: number;
  prevKobo: number;
  byDay: { date: string; kobo: number }[];
  planMix: { title: string; count: number; kobo: number }[];
  verifyMinutes: number | null;
  verifySamples: number;
  slowVerifies: number;
}

export function useRevenueFigures(range: Range, purchases: Purchase[] | undefined): RevenueFigures | null {
  return useMemo(() => {
    if (!purchases) return null;
    const byDay = new Map(range.days.map((d) => [d, 0]));
    const mix = new Map<string, { title: string; count: number; kobo: number }>();
    let totalKobo = 0;
    let prevKobo = 0;
    const waits: number[] = [];
    for (const p of purchases) {
      if (!p.reviewedAt) continue;
      const d = dateOf(p.reviewedAt);
      if (d >= range.prevFrom && d <= range.prevTo) prevKobo += p.expectedAmountKobo;
      if (d < range.from || d > range.to) continue;
      totalKobo += p.expectedAmountKobo;
      byDay.set(d, (byDay.get(d) ?? 0) + p.expectedAmountKobo);
      const m = mix.get(p.plan.title) ?? { title: p.plan.title, count: 0, kobo: 0 };
      m.count += 1;
      m.kobo += p.expectedAmountKobo;
      mix.set(p.plan.title, m);
      if (p.submittedAt) waits.push((new Date(p.reviewedAt).getTime() - new Date(p.submittedAt).getTime()) / 60_000);
    }
    return {
      totalKobo,
      prevKobo,
      byDay: [...byDay].map(([date, kobo]) => ({ date, kobo })),
      planMix: [...mix.values()].sort((a, b) => b.count - a.count),
      verifyMinutes: median(waits.filter((w) => w >= 0)),
      verifySamples: waits.length,
      slowVerifies: waits.filter((w) => w > 240).length,
    };
  }, [purchases, range]);
}

export interface VisitFigures {
  total: number;
  byDay: { date: string; count: number }[];
  byHour: { hour: number; count: number }[];
  daysWithData: number;
}

export function visitFigures(perDay: { date: string; items: CheckIn[] }[]): VisitFigures {
  const hours = new Map<number, number>();
  let total = 0;
  let daysWithData = 0;
  const byDay = perDay.map(({ date, items }) => {
    total += items.length;
    if (items.length) daysWithData += 1;
    for (const c of items) {
      const h = wat(c.checkedInAt).getHours();
      hours.set(h, (hours.get(h) ?? 0) + 1);
    }
    return { date, count: items.length };
  });
  const keys = [...hours.keys()];
  const byHour = keys.length
    ? Array.from({ length: Math.max(...keys) - Math.min(...keys) + 1 }, (_, i) => {
        const hour = Math.min(...keys) + i;
        return { hour, count: hours.get(hour) ?? 0 };
      })
    : [];
  return { total, byDay, byHour, daysWithData };
}

export function owedFigures(sessions: Session[] | undefined) {
  if (!sessions) return null;
  const multi = sessions.filter((s) => s.progress.kind !== 'HOURLY' && s.effectiveStatus === 'ACTIVE');
  return { days: multi.reduce((n, s) => n + (s.progress.daysRemaining ?? 0), 0), passes: multi.length };
}
