'use client';

import { format } from 'date-fns';
import { Calendar, ChevronDown, Download, Search, TriangleAlert, X } from 'lucide-react';
import { debounce, parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo, useState } from 'react';
import { Button as AriaButton, GridList, GridListItem, Input, SearchField } from 'react-aria-components';
import { toast } from 'sonner';
import {
  businessDate,
  downloadCsv,
  EXPORT_CAP,
  fetchAllForExport,
  isSubscription,
  resolveRange,
  STATUSES,
  statusOf,
  timeframeDates,
  TIMEFRAMES,
  toCsv,
  useDebounced,
  useSessionHistory,
  useStaffNames,
  type HistoryFilters,
  type HistorySession,
  type Timeframe,
} from '@/components/sessions/history-data';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { inputClass } from '@/components/ui/field';
import { Timeframe as TimeframeFilter } from '@/components/ui/timeframe';
import { Chip } from '@/components/ui/chip';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { notifyError } from '@/lib/actions';
import { displayPhone, wat } from '@/lib/format';
import { useCustomerParam } from '@/lib/ui-state';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

const TIMEFRAME_PARAM = [...TIMEFRAMES, 'custom'] as const;
const PAGE = 50;

function StaffCell({ name }: { name: string | null }) {
  if (!name) return <span className="text-sm text-fg-3">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Avatar name={name} size="xs" />
      <span className="truncate text-sm text-fg-2">{name}</span>
    </span>
  );
}

function Row({ s, staff }: { s: HistorySession; staff: string | null }) {
  const st = statusOf(s);
  const when = wat(s.startedAt);
  const sub = isSubscription(s);
  return (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[15px] font-semibold">{s.customer.name ?? s.customer.email}</p>
          <Chip tone={st.tone} className="md:hidden">{st.label}</Chip>
        </div>
        <p className="truncate text-[13px] text-fg-3">{s.customer.phone ? displayPhone(s.customer.phone) : 'No phone provided'}</p>
      </div>
      <div className="flex min-w-0 items-center gap-2 md:w-40 xl:w-52">
        <span className="truncate text-sm font-medium">{s.plan.title}</span>
        <span className="hidden md:inline-flex" title={s.terminationReason ?? undefined}>
          <Chip tone={st.tone}>{st.label}</Chip>
        </span>
      </div>
      <div className="flex items-baseline gap-1.5 md:block md:w-32">
        <p className="text-sm font-medium">{format(when, 'MMM dd, yyyy')}</p>
        <p className="text-[13px] text-fg-3 md:text-xs">{format(when, 'hh:mm a')}</p>
      </div>
      <div className="md:hidden xl:block xl:w-28">
        <Chip tone={sub ? 'info' : 'neutral'}>{sub ? 'Subscription' : 'One-off'}</Chip>
      </div>
      {/* Narrower screens drop Staff, then Type, so the customer's name keeps its room. */}
      <div className="min-w-0 md:hidden lg:block lg:w-36 xl:w-40">
        <StaffCell name={staff} />
      </div>
    </>
  );
}

/** The table plus "Load more". Keyed by the filters, so the visible count resets when they change. */
function SessionTable({ history, staffOf, onOpen }: { history: ReturnType<typeof useSessionHistory>; staffOf: (s: HistorySession) => string | null; onOpen: (customerId: string) => void }) {
  const [visible, setVisible] = useState(PAGE);
  const shown = history.rows.slice(0, visible);
  const byId = useMemo(() => new Map(shown.map((s) => [s.id, s])), [shown]);
  const hasMore = history.rows.length > visible || history.hasNextPage;
  const remaining = history.hasNextPage ? null : history.rows.length - visible;

  const loadMore = () => {
    setVisible((v) => v + PAGE);
    if (history.rows.length < visible + PAGE && history.hasNextPage) void history.fetchNextPage();
  };

  if (!shown.length && history.hasNextPage) {
    // Filters applied on this device can leave an early page empty while later ones aren't.
    return (
      <div className="flex justify-center rounded-2xl border border-line bg-surface p-6">
        <Button onPress={loadMore} isPending={history.isFetchingNextPage}>
          Look further back
        </Button>
      </div>
    );
  }

  return (
    <div className="md:overflow-hidden md:rounded-[14px] md:border md:border-line md:bg-surface">
      <div aria-hidden className="hidden h-10 items-center gap-4 border-b border-line bg-surface-2 px-5 text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3 md:flex">
        <span className="flex-1">Customer</span>
        <span className="w-40 xl:w-52">Plan</span>
        <span className="w-32">Check-In</span>
        <span className="hidden xl:block xl:w-28">Type</span>
        <span className="hidden lg:block lg:w-36 xl:w-40">Staff</span>
      </div>
      <GridList
        aria-label="Session history"
        items={shown}
        // Staff names arrive after the rows; re-render the cached rows when they do.
        dependencies={[staffOf]}
        onAction={(key) => {
          const s = byId.get(String(key));
          if (s) onOpen(s.customer.id);
        }}
        className="space-y-2 outline-none md:space-y-0 md:divide-y md:divide-line"
        renderEmptyState={() => (
          <div className="rounded-2xl border border-line bg-surface md:rounded-none md:border-0">
            <EmptyState icon={Calendar} title="No sessions found matching your filters.">
              Try another timeframe or clear the search.
            </EmptyState>
          </div>
        )}
      >
        {(s) => (
          <GridListItem
            id={s.id}
            textValue={`${s.customer.name ?? s.customer.email} ${s.plan.title}`}
            className="flex cursor-default flex-col gap-2 rounded-2xl border border-line bg-surface p-3.5 outline-none data-focus-visible:ring-2 data-focus-visible:ring-accent data-pressed:bg-surface-2 md:min-h-[64px] md:flex-row md:items-center md:gap-4 md:rounded-none md:border-0 md:bg-transparent md:px-5 md:py-3 md:data-focus-visible:ring-0 md:data-focus-visible:bg-surface-2 md:data-hovered:bg-surface-2/60"
          >
            <Row s={s} staff={staffOf(s)} />
          </GridListItem>
        )}
      </GridList>
      {hasMore ? (
        <div className="sticky bottom-0 mt-2 flex justify-center border-line p-3 md:mt-0 md:border-t md:bg-surface/90 md:backdrop-blur-sm">
          <Button icon={ChevronDown} onPress={loadMore} isPending={history.isFetchingNextPage}>
            {remaining != null && remaining > 0 ? `Load more (${remaining.toLocaleString()} remaining)` : 'Load more'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default function SessionsPage() {
  const now = useNow(60_000);
  const today = businessDate(now);
  const [, setCustomer] = useCustomerParam();
  const [q, setQ] = useQueryState('q', parseAsString.withDefault('').withOptions({ limitUrlUpdates: debounce(350) }));
  const [timeframe, setTimeframe] = useQueryState('timeframe', parseAsStringLiteral(TIMEFRAME_PARAM).withDefault('all-time'));
  const [fromParam, setFrom] = useQueryState('from', parseAsString);
  const [toParam, setTo] = useQueryState('to', parseAsString);
  const [status, setStatus] = useQueryState('status', parseAsStringLiteral(STATUSES).withDefault('all'));
  const search = useDebounced(q, 350);
  const [exporting, setExporting] = useState(false);

  // A preset fills both pills; picking a date by hand makes it a custom range.
  const dates = timeframe === 'custom' ? { from: fromParam ?? '', to: toParam ?? '' } : timeframeDates(timeframe, now);
  const range = resolveRange(dates.from, dates.to);
  const filters: HistoryFilters = useMemo(() => ({ status, from: range.from, to: range.to, search }), [status, range.from, range.to, search]);
  const history = useSessionHistory(filters);
  // Staff names are looked up for the first few hundred rows only (one request per day).
  const staffRows = useMemo(() => history.rows.slice(0, 400), [history.rows]);
  const staffOf = useStaffNames(staffRows, today);

  const pickPreset = (tf: Timeframe) => {
    void setTimeframe(tf === 'all-time' ? null : tf);
    void setFrom(null);
    void setTo(null);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { rows, capped } = await fetchAllForExport(filters, history.running);
      if (!rows.length) {
        toast('Nothing to export', { description: 'No sessions match these filters.' });
        return;
      }
      downloadCsv(`sessions-history-${today}.csv`, toCsv(rows, staffOf));
      toast.success(`Exported ${rows.length.toLocaleString()} sessions`, {
        description: capped ? `That's the first ${EXPORT_CAP.toLocaleString()}. Narrow the dates to export the rest.` : undefined,
      });
    } catch (e) {
      notifyError("Couldn't export", e as never);
    } finally {
      setExporting(false);
    }
  };

  const filtered = status !== 'all' || timeframe !== 'all-time' || !!search.trim();
  const clear = () => {
    void setQ(null);
    void setStatus(null);
    pickPreset('all-time');
  };

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[26px] font-semibold tracking-tight md:text-2xl">Session History</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">Historical log of all past and current sessions · times in WAT</p>
        </div>
        <Button icon={Download} onPress={exportCsv} isPending={exporting} isDisabled={!history.rows.length} className="hidden md:inline-flex">
          Export CSV
        </Button>
        <IconButton icon={Download} label="Export CSV" outlined onPress={exportCsv} isDisabled={!history.rows.length || exporting} className="md:hidden" />
      </header>

      {/* The same filter row as Payments: search, timeframe, from and to. */}
      <div className="flex flex-wrap items-end gap-2">
        <SearchField aria-label="Search sessions" value={q} onChange={(v) => void setQ(v || null)} className="group relative min-w-[220px] flex-1 basis-full md:basis-[280px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
          <Input placeholder="Search by customer name or phone..." className={cn(inputClass, 'h-10 pl-9 pr-8 touch:h-11 [&::-webkit-search-cancel-button]:hidden')} />
          <AriaButton aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-fg-3 outline-none group-data-empty:hidden data-hovered:text-fg">
            <X className="size-4" aria-hidden />
          </AriaButton>
        </SearchField>
        <TimeframeFilter
          value={{ preset: timeframe, from: dates.from || null, to: dates.to || null }}
          onChange={(r) => {
            if (r.preset !== 'custom') return pickPreset(r.preset);
            void setTimeframe('custom');
            void setFrom(r.from);
            void setTo(r.to);
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Status"
          size="sm"
          value={status}
          onChange={(v) => void setStatus(v === 'all' ? null : v)}
          options={[
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'expired', label: 'Expired' },
            { id: 'ended', label: 'Ended' },
          ]}
        />
        {!history.isPending && !history.isError ? (
          <p className="text-xs text-fg-3">
            {history.rows.length.toLocaleString()}
            {history.hasNextPage ? '+' : ''} {history.rows.length === 1 ? 'session' : 'sessions'}
          </p>
        ) : null}
        {filtered ? (
          <Button size="sm" variant="ghost" icon={X} onPress={clear} className="ml-auto">
            Clear filters
          </Button>
        ) : null}
      </div>

      {history.isError ? (
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't load session history" action={<Button size="sm" onPress={history.refetch}>Retry</Button>}>
          You may be offline. Nothing is lost.
        </Notice>
      ) : history.isPending ? (
        <div className="rounded-[14px] border border-line bg-surface">
          <SkeletonRows rows={6} />
        </div>
      ) : (
        <SessionTable key={JSON.stringify(filters)} history={history} staffOf={staffOf} onOpen={(id) => void setCustomer(id)} />
      )}
    </div>
  );
}
