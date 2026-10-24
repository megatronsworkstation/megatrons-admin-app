'use client';

import { Download, History as HistoryIcon, Search, TriangleAlert, X } from 'lucide-react';
import { debounce, parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo, useState } from 'react';
import { GridList, GridListItem, Input, SearchField, Button as AriaButton } from 'react-aria-components';
import { toast } from 'sonner';
import { DateRange } from '@/components/history/date-range';
import {
  businessDate,
  downloadCsv,
  EXPORT_CAP,
  fetchAllForExport,
  presetRange,
  rangeLabel,
  statusOf,
  toCsv,
  useDebounced,
  useHistory,
  type HistorySession,
  type HistoryStatus,
  type RangePreset,
} from '@/components/history/history-data';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState, Notice, Progress, SkeletonRows } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { notifyError } from '@/lib/actions';
import { day, maskPhone, time } from '@/lib/format';
import { useCustomerParam } from '@/lib/ui-state';
import { useNow } from '@/lib/use-now';

const PRESETS = ['today', 'yesterday', 'week', 'month', 'custom'] as const;
const STATUSES = ['all', 'active', 'ended', 'early'] as const;

function ProgressCell({ s }: { s: HistorySession }) {
  const { daysUsed, daysTotal, displayText, kind } = s.progress;
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] text-fg-2">{displayText}</p>
      {kind !== 'HOURLY' && daysTotal ? <Progress value={daysUsed ?? 0} max={daysTotal} className="w-28" /> : null}
    </div>
  );
}

function StatusCell({ s }: { s: HistorySession }) {
  const st = statusOf(s);
  return (
    <div className="space-y-1">
      <Chip tone={st.tone}>{st.label}</Chip>
      {s.effectiveStatus === 'TERMINATED' && s.terminationReason ? (
        <p className="max-w-40 truncate text-xs text-fg-3" title={s.terminationReason}>
          “{s.terminationReason}”
        </p>
      ) : null}
    </div>
  );
}

function Rows({ sessions, onOpen }: { sessions: HistorySession[]; onOpen: (customerId: string) => void }) {
  const byId = useMemo(() => new Map(sessions.map((s) => [s.id, s])), [sessions]);
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface md:rounded-[14px]">
      <div aria-hidden className="hidden h-9 items-center gap-3 bg-surface-2 px-4 text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3 lg:flex">
        <span className="w-28">When</span>
        <span className="flex-1">Customer</span>
        <span className="w-36">Pass</span>
        <span className="w-40">Progress</span>
        <span className="w-40">Status</span>
      </div>
      <GridList
        aria-label="Pass history"
        items={sessions}
        onAction={(key) => {
          const s = byId.get(String(key));
          if (s) onOpen(s.customer.id);
        }}
        className="divide-y divide-line outline-none"
      >
        {(s) => (
          <GridListItem
            id={s.id}
            textValue={`${s.customer.name ?? s.customer.email} ${s.plan.title}`}
            className="flex min-h-[60px] cursor-default flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 outline-none data-focus-visible:bg-surface-2 data-hovered:bg-surface-2/60 data-pressed:bg-surface-2 lg:flex-nowrap"
          >
            <div className="hidden w-28 lg:block">
              <p className="text-[13px] font-medium">{day(s.startedAt)}</p>
              <p className="text-xs text-fg-3">{time(s.startedAt)}</p>
            </div>
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Avatar name={s.customer.name ?? s.customer.email} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold lg:text-sm">{s.customer.name ?? s.customer.email}</p>
                <p className="truncate text-[13px] text-fg-3 lg:text-xs">
                  <span className="lg:hidden">
                    {s.plan.title} · {day(s.startedAt)}, {time(s.startedAt)}
                  </span>
                  <span className="hidden font-mono lg:inline">{maskPhone(s.customer.phone)}</span>
                </p>
              </div>
            </div>
            <div className="hidden w-36 lg:block">
              <p className="text-sm">{s.plan.title}</p>
              <p className="text-xs text-fg-3">{s.progress.kind === 'HOURLY' ? 'Hourly' : 'Counts visit days'}</p>
            </div>
            <div className="hidden w-40 lg:block">
              <ProgressCell s={s} />
            </div>
            <div className="lg:w-40">
              <StatusCell s={s} />
            </div>
          </GridListItem>
        )}
      </GridList>
    </div>
  );
}

export default function HistoryPage() {
  const now = useNow(60_000);
  const [, setCustomer] = useCustomerParam();
  const [preset, setPreset] = useQueryState('range', parseAsStringLiteral(PRESETS).withDefault('week'));
  const [status, setStatus] = useQueryState('status', parseAsStringLiteral(STATUSES).withDefault('all'));
  const [fromParam, setFrom] = useQueryState('from', parseAsString);
  const [toParam, setTo] = useQueryState('to', parseAsString);
  const [q, setQ] = useQueryState('q', parseAsString.withDefault('').withOptions({ limitUrlUpdates: debounce(350) }));
  const search = useDebounced(q, 350);
  const [exporting, setExporting] = useState(false);

  const today = businessDate(now);
  const { from, to } = presetRange(preset, now, { from: fromParam, to: toParam });
  const filters = { status: status as HistoryStatus, from, to, search };
  const history = useHistory(filters);
  const sessions = useMemo(() => history.data?.pages.flatMap((p) => p.items) ?? [], [history.data]);
  const filtered = preset !== 'week' || status !== 'all' || !!search.trim();

  const choosePreset = (next: RangePreset) => {
    if (next === 'custom') {
      void setFrom(from);
      void setTo(to);
    } else {
      void setFrom(null);
      void setTo(null);
    }
    void setPreset(next);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { rows, capped } = await fetchAllForExport(filters);
      if (!rows.length) {
        toast('Nothing to export', { description: 'No passes match these filters.' });
        return;
      }
      downloadCsv(`megatron-history-${from}-to-${to}.csv`, toCsv(rows));
      toast.success(`Exported ${rows.length.toLocaleString()} rows`, {
        description: capped ? `That's the first ${EXPORT_CAP.toLocaleString()}. Narrow the dates to export the rest.` : undefined,
      });
    } catch (e) {
      notifyError("Couldn't export", e as never);
    } finally {
      setExporting(false);
    }
  };

  const clear = () => {
    void setQ(null);
    void setStatus(null);
    choosePreset('week');
    void setPreset(null);
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">History</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">Every pass started, newest first · times in WAT</p>
        </div>
        <Button icon={Download} onPress={exportCsv} isPending={exporting} className="hidden md:inline-flex">
          Export CSV
        </Button>
        <IconButton icon={Download} label="Export CSV" outlined onPress={exportCsv} className="md:hidden" />
      </header>

      <div className="space-y-3">
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          <Segmented
            label="Dates"
            size="sm"
            value={preset}
            onChange={choosePreset}
            options={[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'week', label: 'This week' },
              { id: 'month', label: 'This month' },
              { id: 'custom', label: 'Custom' },
            ]}
          />
          {preset === 'custom' ? (
            <DateRange
              from={from}
              to={to}
              max={today}
              onChange={(f, t) => {
                void setFrom(f);
                void setTo(t);
              }}
            />
          ) : null}
          <span className="ml-auto hidden shrink-0 text-[13px] text-fg-3 md:inline">{rangeLabel(from, to)}</span>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-center">
          <Segmented
            label="Status"
            size="sm"
            value={status}
            onChange={(v) => void setStatus(v === 'all' ? null : v)}
            options={[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Active' },
              { id: 'ended', label: 'Ended' },
              { id: 'early', label: 'Ended early' },
            ]}
          />
          <SearchField aria-label="Search customers" value={q} onChange={(v) => void setQ(v || null)} className="group relative md:ml-auto md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
            <Input
              placeholder="Customer name or email"
              className="h-9 w-full rounded-[10px] border border-line bg-surface pl-9 pr-9 text-sm text-fg outline-none placeholder:text-fg-3 data-focused:border-accent touch:h-11 touch:text-base [&::-webkit-search-cancel-button]:hidden"
            />
            <AriaButton aria-label="Clear search" className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 cursor-default items-center justify-center rounded-md text-fg-3 outline-none group-data-empty:hidden data-hovered:text-fg">
              <X className="size-4" aria-hidden />
            </AriaButton>
          </SearchField>
        </div>
      </div>

      {history.isError ? (
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't load history" action={<Button size="sm" onPress={() => history.refetch()}>Retry</Button>}>
          You may be offline. Nothing is lost.
        </Notice>
      ) : history.isPending ? (
        <div className="rounded-2xl border border-line bg-surface">
          <SkeletonRows rows={6} />
        </div>
      ) : sessions.length ? (
        <>
          <Rows sessions={sessions} onOpen={(id) => void setCustomer(id)} />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-fg-3">
              Showing {sessions.length.toLocaleString()} {sessions.length === 1 ? 'pass' : 'passes'} · {rangeLabel(from, to)}
            </p>
            {history.hasNextPage ? (
              <Button size="sm" onPress={() => history.fetchNextPage()} isPending={history.isFetchingNextPage}>
                Load more
              </Button>
            ) : null}
          </div>
        </>
      ) : history.hasNextPage ? (
        // Active passes are date-filtered here, so an early page can be empty while later ones aren't.
        <div className="flex justify-center rounded-2xl border border-line bg-surface p-6">
          <Button onPress={() => history.fetchNextPage()} isPending={history.isFetchingNextPage}>
            Look further back
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-line bg-surface">
          <EmptyState
            icon={HistoryIcon}
            title={search.trim() ? `No passes for “${search.trim()}”` : 'No passes in this range'}
            action={filtered ? <Button size="sm" onPress={clear}>Clear filters</Button> : undefined}
          >
            {preset === 'today' ? 'Passes started today show up here live.' : 'Try a wider date range or another status.'}
          </EmptyState>
        </div>
      )}
    </div>
  );
}
