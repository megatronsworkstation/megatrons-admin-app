'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { addDays, format, startOfMonth, startOfWeek } from 'date-fns';
import { useEffect, useState } from 'react';
import { api, type Schemas } from '@/lib/api/client';
import { wat } from '@/lib/format';

export type HistorySession = Schemas['AdminSession'];
export type RangePreset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';
export type HistoryStatus = 'all' | 'active' | 'ended' | 'early';

/** Business dates are Lagos dates (YYYY-MM-DD), whatever the device's timezone. */
export function businessDate(date: Date | number) {
  return format(wat(date), 'yyyy-MM-dd');
}

export function presetRange(preset: RangePreset, now: number, custom?: { from: string | null; to: string | null }): { from: string; to: string } {
  const today = wat(now);
  switch (preset) {
    case 'today':
      return { from: businessDate(today), to: businessDate(today) };
    case 'yesterday': {
      const y = addDays(today, -1);
      return { from: businessDate(y), to: businessDate(y) };
    }
    case 'week':
      return { from: businessDate(startOfWeek(today, { weekStartsOn: 1 })), to: businessDate(today) };
    case 'month':
      return { from: businessDate(startOfMonth(today)), to: businessDate(today) };
    case 'custom':
      return { from: custom?.from ?? businessDate(today), to: custom?.to ?? custom?.from ?? businessDate(today) };
  }
}

/** "20 – 23 Oct", "23 Oct", "28 Sep – 3 Oct". */
export function rangeLabel(from: string, to: string) {
  const a = new Date(`${from}T12:00:00Z`);
  const b = new Date(`${to}T12:00:00Z`);
  if (from === to) return format(a, 'EEE d MMM');
  if (a.getUTCMonth() === b.getUTCMonth()) return `${format(a, 'd')} – ${format(b, 'd MMM')}`;
  return `${format(a, 'd MMM')} – ${format(b, 'd MMM')}`;
}

export function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

interface Filters {
  status: HistoryStatus;
  from: string;
  to: string;
  search: string;
}

const PAGE = 50;

/**
 * One page of history. Active passes come from /sessions/active (which has no date filter, so the
 * range is applied here); everything else from /sessions, filtered by start date on the server.
 */
async function fetchPage({ status, from, to, search }: Filters, cursor: string | undefined, limit: number, signal?: AbortSignal) {
  const q = search.trim() || undefined;
  if (status === 'active') {
    const { data, error } = await api.GET('/v1/admin/sessions/active', {
      params: { query: { limit, order: 'desc', ...(q ? { search: q } : {}), ...(cursor ? { cursor } : {}) } },
      signal,
    });
    if (error || !data) throw error ?? new Error('No data');
    const items = data.items.filter((s) => {
      const d = businessDate(new Date(s.startedAt));
      return d >= from && d <= to;
    });
    return { items, nextCursor: data.nextCursor ?? null };
  }
  const { data, error } = await api.GET('/v1/admin/sessions', {
    params: {
      query: {
        limit,
        order: 'desc',
        startedFrom: from,
        startedTo: to,
        ...(q ? { search: q } : {}),
        ...(status === 'ended' ? { status: 'EXPIRED' as const } : status === 'early' ? { status: 'TERMINATED' as const } : {}),
        ...(cursor ? { cursor } : {}),
      },
    },
    signal,
  });
  if (error || !data) throw error ?? new Error('No data');
  return { items: data.items, nextCursor: data.nextCursor ?? null };
}

export function useHistory(filters: Filters) {
  const path = filters.status === 'active' ? '/v1/admin/sessions/active' : '/v1/admin/sessions';
  return useInfiniteQuery({
    // ['get', path, …] so realtime events refresh this list like every other admin query.
    queryKey: ['get', path, { history: filters }],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => fetchPage(filters, pageParam, PAGE, signal),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export const EXPORT_CAP = 2000;

/** Every matching row, up to EXPORT_CAP. `capped` says whether more were left behind. */
export async function fetchAllForExport(filters: Filters) {
  const rows: HistorySession[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchPage(filters, cursor, 100);
    rows.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor && rows.length < EXPORT_CAP);
  return { rows: rows.slice(0, EXPORT_CAP), capped: !!cursor || rows.length > EXPORT_CAP };
}

export function statusOf(s: HistorySession): { label: string; tone: 'success' | 'neutral' | 'warning' } {
  if (s.effectiveStatus === 'ACTIVE') return { label: 'Active', tone: 'success' };
  if (s.effectiveStatus === 'TERMINATED') return { label: 'Ended early', tone: 'warning' };
  return { label: 'Ended', tone: 'neutral' };
}

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: HistorySession[]) {
  const header = ['Started (WAT)', 'Customer', 'Email', 'Phone', 'Pass', 'Progress', 'Status', 'Ended (WAT)', 'Reason'];
  const lines = rows.map((s) => {
    const ended = s.terminatedAt ?? (s.effectiveStatus === 'EXPIRED' ? s.expiresAt : null);
    return [
      format(wat(s.startedAt), 'yyyy-MM-dd HH:mm'),
      s.customer.name ?? '',
      s.customer.email,
      s.customer.phone ?? '',
      s.plan.title,
      s.progress.displayText,
      statusOf(s).label,
      ended ? format(wat(ended), 'yyyy-MM-dd HH:mm') : '',
      s.terminationReason ?? '',
    ]
      .map(csvCell)
      .join(',');
  });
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
