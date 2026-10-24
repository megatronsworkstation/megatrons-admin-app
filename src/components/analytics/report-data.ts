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
  peakCheckIns: 20,
  staySamples: 5,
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

/** Sessions started between `from` and `to` (inclusive business dates), running or ended. */
export function useSessionsStarted(from: string, to: string) {
  return useQuery({
    queryKey: ['get', '/v1/admin/sessions', { report: { from, to } }],
    staleTime: 60_000,
    queryFn: async ({ signal }) => {
      const result = await allPages<Session>(async (cursor) => {
        const { data, error } = await api.GET('/v1/admin/sessions', {
          params: { query: { startedFrom: from, startedTo: to, limit: 100, order: 'desc', ...(cursor ? { cursor } : {}) } },
          signal,
        });
        if (error || !data) throw error ?? new Error('No data');
        return data;
      });
      // Some API versions ignore the date filter; apply it here too.
      return { ...result, items: result.items.filter((s) => (s.startBusinessDate || dateOf(s.startedAt)) >= from && (s.startBusinessDate || dateOf(s.startedAt)) <= to) };
    },
  });
}

export interface RevenueFigures {
  totalKobo: number;
  prevKobo: number;
  byDay: { date: string; kobo: number }[];
  planMix: { title: string; count: number; kobo: number }[];
  topCustomers: { id: string; name: string; kobo: number; count: number }[];
}

export function useRevenueFigures(range: Range, purchases: Purchase[] | undefined): RevenueFigures | null {
  return useMemo(() => {
    if (!purchases) return null;
    const byDay = new Map(range.days.map((d) => [d, 0]));
    const mix = new Map<string, { title: string; count: number; kobo: number }>();
    const spend = new Map<string, { id: string; name: string; kobo: number; count: number }>();
    let totalKobo = 0;
    let prevKobo = 0;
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
      const c = spend.get(p.customer.id) ?? { id: p.customer.id, name: p.customer.name ?? p.customer.email, kobo: 0, count: 0 };
      c.kobo += p.expectedAmountKobo;
      c.count += 1;
      spend.set(p.customer.id, c);
    }
    return {
      totalKobo,
      prevKobo,
      byDay: [...byDay].map(([date, kobo]) => ({ date, kobo })),
      planMix: [...mix.values()].sort((a, b) => b.count - a.count || b.kobo - a.kobo),
      topCustomers: [...spend.values()].sort((a, b) => b.kobo - a.kobo).slice(0, 5),
    };
  }, [purchases, range]);
}

export interface VisitFigures {
  total: number;
  byHour: { hour: number; count: number }[];
}

export function visitFigures(perDay: { date: string; items: CheckIn[] }[]): VisitFigures {
  const hours = new Map<number, number>();
  let total = 0;
  for (const { items } of perDay) {
    total += items.length;
    for (const c of items) {
      const h = wat(c.checkedInAt).getHours();
      hours.set(h, (hours.get(h) ?? 0) + 1);
    }
  }
  const keys = [...hours.keys()];
  const byHour = keys.length
    ? Array.from({ length: Math.max(...keys) - Math.min(...keys) + 1 }, (_, i) => {
        const hour = Math.min(...keys) + i;
        return { hour, count: hours.get(hour) ?? 0 };
      })
    : [];
  return { total, byHour };
}

/** People on the floor right now, and how many check-ins today. */
export function occupancyFigures(today: CheckIn[], now: number) {
  const here = new Set<string>();
  for (const c of today) {
    if (c.sessionStatus === 'ACTIVE' && new Date(c.accessEndsAt).getTime() > now) here.add(c.usageSessionId);
  }
  return { here: here.size, checkIns: today.length };
}

/**
 * Average stay on hourly passes that have ended: check-in to check-out, or to time up when staff
 * didn't check them out. Multi-day passes aren't counted; nobody records when those customers leave.
 */
export function stayFigures(sessions: Session[]) {
  const minutes: number[] = [];
  for (const s of sessions) {
    if (s.plan.durationUnit !== 'HOURS') continue;
    const end = s.terminatedAt ?? (s.effectiveStatus === 'EXPIRED' ? s.expiresAt : null);
    if (!end) continue;
    const m = (new Date(end).getTime() - new Date(s.startedAt).getTime()) / 60_000;
    if (m > 0) minutes.push(m);
  }
  return { samples: minutes.length, avgMinutes: minutes.length ? Math.round(minutes.reduce((a, b) => a + b, 0) / minutes.length) : null };
}
