'use client';

import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns';
import { useEffect, useMemo, useState } from 'react';
import { api, type Schemas } from '@/lib/api/client';
import { wat } from '@/lib/format';

/** `authorizedBy` is sent by the live API (main) but isn't in the spec yet. */
export type HistorySession = Schemas['AdminSession'] & { authorizedBy?: string };
type CheckIn = Schemas['TodayCheckIn'];

export const TIMEFRAMES = ['all-time', 'today', 'yesterday', 'this-week', 'last-week', 'this-month', 'last-month'] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export const STATUSES = ['all', 'active', 'expired', 'ended'] as const;
export type HistoryStatus = (typeof STATUSES)[number];

/** Business dates are Lagos dates (YYYY-MM-DD), whatever the device's timezone. */
export function businessDate(date: Date | number | string) {
  return format(wat(date), 'yyyy-MM-dd');
}

/** The From / To pills each timeframe fills in (weeks start on Monday). An empty To means "just that day". */
export function timeframeDates(tf: Timeframe, now: number): { from: string; to: string } {
  const today = wat(now);
  const d = (x: Date) => businessDate(x);
  switch (tf) {
    case 'all-time':
      return { from: '', to: '' };
    case 'today':
      return { from: d(today), to: '' };
    case 'yesterday':
      return { from: d(subDays(today, 1)), to: '' };
    case 'this-week':
      return { from: d(startOfWeek(today, { weekStartsOn: 1 })), to: d(endOfWeek(today, { weekStartsOn: 1 })) };
    case 'last-week': {
      const w = subWeeks(today, 1);
      return { from: d(startOfWeek(w, { weekStartsOn: 1 })), to: d(endOfWeek(w, { weekStartsOn: 1 })) };
    }
    case 'this-month':
      return { from: d(startOfMonth(today)), to: d(endOfMonth(today)) };
    case 'last-month': {
      const m = subMonths(today, 1);
      return { from: d(startOfMonth(m)), to: d(endOfMonth(m)) };
    }
  }
}

/** One date means that single day; two dates in either order mean the range between them. */
export function resolveRange(a: string, b: string): { from?: string; to?: string } {
  if (a && b) return a <= b ? { from: a, to: b } : { from: b, to: a };
  if (a || b) return { from: a || b, to: a || b };
  return {};
}

export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

export interface HistoryFilters {
  status: HistoryStatus;
  from?: string;
  to?: string;
  search: string;
}

const PAGE = 50;
const ACTIVE_CAP = 10;

const digitsOf = (s: string) => s.replace(/\D/g, '');

function uniqueById(rows: HistorySession[]) {
  const seen = new Set<string>();
  return rows.filter((s) => {
    if (seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });
}
/** A search that looks like a phone number; the API searches names and emails only. */
const isPhoneSearch = (q: string) => digitsOf(q).length >= 4 && !/[a-z@]/i.test(q);

export function matchesSearch(s: HistorySession, q: string) {
  const term = q.trim().toLowerCase();
  if (!term) return true;
  const name = (s.customer.name ?? '').toLowerCase();
  const email = s.customer.email.toLowerCase();
  if (name.includes(term) || email.includes(term)) return true;
  const digits = digitsOf(term).replace(/^0/, '');
  return digits.length >= 4 && digitsOf(s.customer.phone ?? '').includes(digits);
}

function matchesFilters(s: HistorySession, { status, from, to, search }: HistoryFilters) {
  const started = s.startBusinessDate || businessDate(s.startedAt);
  if (from && started < from) return false;
  if (to && started > to) return false;
  if (status === 'active' && s.effectiveStatus !== 'ACTIVE') return false;
  if (status === 'expired' && s.effectiveStatus !== 'EXPIRED') return false;
  if (status === 'ended' && s.effectiveStatus !== 'TERMINATED') return false;
  return matchesSearch(s, search);
}

/** Every running pass. There are few, and /sessions/active has no date filter, so dates are applied here. */
function useRunningSessions(enabled: boolean) {
  return useQuery({
    queryKey: ['get', '/v1/admin/sessions/active', { history: 'all' }],
    enabled,
    queryFn: async ({ signal }) => {
      const items: HistorySession[] = [];
      let cursor: string | undefined;
      let pages = 0;
      do {
        const { data, error } = await api.GET('/v1/admin/sessions/active', {
          params: { query: { limit: 100, order: 'desc', ...(cursor ? { cursor } : {}) } },
          signal,
        });
        if (error || !data) throw error ?? new Error('No data');
        items.push(...data.items);
        cursor = data.nextCursor ?? undefined;
        pages += 1;
      } while (cursor && pages < ACTIVE_CAP);
      return items;
    },
  });
}

async function fetchPastPage({ status, from, to, search }: HistoryFilters, cursor: string | undefined, limit: number, signal?: AbortSignal) {
  const q = search.trim();
  const { data, error } = await api.GET('/v1/admin/sessions', {
    params: {
      query: {
        limit,
        order: 'desc',
        ...(from ? { startedFrom: from } : {}),
        ...(to ? { startedTo: to } : {}),
        // Phone searches are matched here instead, since the API only searches names and emails.
        ...(q && !isPhoneSearch(q) ? { search: q } : {}),
        ...(status === 'expired' ? { status: 'EXPIRED' as const } : status === 'ended' ? { status: 'TERMINATED' as const } : {}),
        ...(cursor ? { cursor } : {}),
      },
    },
    signal,
  });
  if (error || !data) throw error ?? new Error('No data');
  return { items: data.items as HistorySession[], nextCursor: data.nextCursor ?? null };
}

/**
 * Past and current sessions, newest first. Running passes come from /sessions/active and the rest
 * from /sessions (some API versions include running ones there too, so rows are de-duplicated).
 * A running pass is only placed once the loaded past rows reach back to when it started, so the
 * order stays right as more pages load.
 */
export function useSessionHistory(filters: HistoryFilters) {
  const running = useRunningSessions(filters.status === 'all' || filters.status === 'active');
  const past = useInfiniteQuery({
    queryKey: ['get', '/v1/admin/sessions', { history: filters }],
    enabled: filters.status !== 'active',
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => fetchPastPage(filters, pageParam, PAGE, signal),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

  const rows = useMemo(() => {
    const pastRows = filters.status === 'active' ? [] : (past.data?.pages.flatMap((p) => p.items) ?? []);
    const oldest = pastRows.at(-1)?.startedAt;
    const exhausted = filters.status === 'active' || (!!past.data && !past.hasNextPage);
    const runningRows = (running.data ?? []).filter((s) => exhausted || !oldest || s.startedAt >= oldest);
    return uniqueById([...runningRows, ...pastRows])
      .filter((s) => matchesFilters(s, filters))
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }, [running.data, past.data, past.hasNextPage, filters]);

  const pastActive = filters.status !== 'active';
  const runningActive = filters.status === 'all' || filters.status === 'active';
  return {
    rows,
    running: running.data ?? [],
    isPending: (pastActive && past.isPending) || (runningActive && running.isPending),
    isError: (pastActive && past.isError) || (runningActive && running.isError),
    hasNextPage: pastActive && past.hasNextPage,
    isFetchingNextPage: past.isFetchingNextPage,
    fetchNextPage: past.fetchNextPage,
    refetch: () => {
      if (pastActive) void past.refetch();
      if (runningActive) void running.refetch();
    },
  };
}

const STAFF_DATE_CAP = 31;

/**
 * Who checked each session in. The live API sends `authorizedBy` on each session; otherwise it's the
 * staff member on the session's first check-in, read from that day's check-ins (one request per day).
 */
export function useStaffNames(rows: HistorySession[], today: string) {
  const dates = useMemo(() => {
    const set = new Set<string>();
    for (const s of rows) if (!s.authorizedBy) set.add(s.startBusinessDate || businessDate(s.startedAt));
    return [...set].sort().reverse().slice(0, STAFF_DATE_CAP);
  }, [rows]);

  const results = useQueries({
    queries: dates.map((date) => ({
      queryKey: ['get', '/v1/admin/check-ins/today', { staff: date }],
      staleTime: date === today ? 30_000 : Infinity,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        const { data, error } = await api.GET('/v1/admin/check-ins/today', {
          params: { query: { date, limit: 100, order: 'asc' } },
          signal,
        });
        if (error || !data) throw error ?? new Error('No data');
        return data.items as CheckIn[];
      },
    })),
  });

  return useMemo(() => {
    const names = new Map<string, string>();
    for (const r of results) {
      for (const c of r.data ?? []) {
        if (!names.has(c.usageSessionId)) names.set(c.usageSessionId, c.checkedInBy.name ?? c.checkedInBy.email);
      }
    }
    return (s: HistorySession) => s.authorizedBy ?? names.get(s.id) ?? null;
  }, [results]);
}

/** Multi-day passes are what staff call subscriptions; hourly and single-day passes are one-offs. */
export function isSubscription(s: HistorySession) {
  return s.plan.durationUnit === 'DAYS' && s.plan.durationValue > 1;
}

export function statusOf(s: HistorySession): { label: string; tone: 'success' | 'neutral' | 'danger' } {
  if (s.effectiveStatus === 'ACTIVE') return { label: 'Active', tone: 'success' };
  if (s.effectiveStatus === 'TERMINATED') return { label: 'Ended', tone: 'danger' };
  return { label: 'Expired', tone: 'neutral' };
}

export const EXPORT_CAP = 2000;

/** Every matching row up to EXPORT_CAP, for the CSV. `capped` says whether more were left behind. */
export async function fetchAllForExport(filters: HistoryFilters, running: HistorySession[]) {
  const rows: HistorySession[] = filters.status === 'all' || filters.status === 'active' ? [...running] : [];
  let cursor: string | undefined;
  let capped = false;
  if (filters.status !== 'active') {
    do {
      const page = await fetchPastPage(filters, cursor, 100);
      rows.push(...page.items);
      cursor = page.nextCursor ?? undefined;
    } while (cursor && rows.length < EXPORT_CAP);
    capped = !!cursor;
  }
  const out = uniqueById(rows)
    .filter((s) => matchesFilters(s, filters))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return { rows: out.slice(0, EXPORT_CAP), capped: capped || out.length > EXPORT_CAP };
}

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** The original export's columns, with times in Lagos time. */
export function toCsv(rows: HistorySession[], staffOf: (s: HistorySession) => string | null) {
  const header = ['Customer Name', 'Phone', 'Email', 'Plan', 'Check-In Time (WAT)', 'Status', 'Type', 'Staff'];
  const lines = rows.map((s) =>
    [
      s.customer.name ?? '',
      s.customer.phone ?? '',
      s.customer.email,
      s.plan.title,
      format(wat(s.startedAt), 'yyyy-MM-dd HH:mm'),
      statusOf(s).label,
      isSubscription(s) ? 'Subscription' : 'One-off',
      staffOf(s) ?? '',
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}

export function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
