'use client';

import { format } from 'date-fns';
import { BarChart3, Clock4, TrendingUp, TriangleAlert, Users, type LucideIcon } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo } from 'react';
import { Bars, DataTable, NotEnough, RankedBars, ReportCard, TopCustomers, type BarDatum } from '@/components/analytics/charts';
import { StorageCard } from '@/components/analytics/storage-card';
import {
  NEEDS,
  occupancyFigures,
  periodRange,
  previousLabel,
  stayFigures,
  useCheckInsByDay,
  useRevenueFigures,
  useSessionsStarted,
  useVerifiedPurchases,
  visitFigures,
  type Period,
} from '@/components/analytics/report-data';
import { Button } from '@/components/ui/button';
import { Notice, Skeleton } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { naira, wat } from '@/lib/format';
import { usePaymentsToReview } from '@/lib/queries';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

const PERIODS = ['today', '7d', '30d', 'month'] as const;
const PERIOD_LABEL: Record<Period, string> = { today: 'today', '7d': 'last 7 days', '30d': 'last 30 days', month: 'this month' };
const REVENUE_TITLE: Record<Period, string> = { today: "Today's Revenue", '7d': 'Weekly Revenue', '30d': '30-Day Revenue', month: 'Monthly Revenue' };
const noon = (d: string) => new Date(`${d}T12:00:00Z`);

/** ₦642,500 → "₦643k", ₦1,430,000 → "₦1.4M". */
function compactNaira(kobo: number) {
  const n = kobo / 100;
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `₦${Math.round(n / 1_000)}k`;
  return `₦${n}`;
}

function hourLabel(h: number) {
  const suffix = h < 12 ? 'am' : 'pm';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
}

function stayText(minutes: number) {
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/** One KPI tile: a small coloured icon and label, the figure, and a line of context. */
function Kpi({
  icon: Icon,
  tone,
  label,
  value,
  valueTone,
  sub,
  subTone,
  loading,
  failed,
}: {
  icon: LucideIcon;
  tone: string;
  label: string;
  value: React.ReactNode;
  valueTone?: string;
  sub?: React.ReactNode;
  subTone?: string;
  loading?: boolean;
  failed?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[14px] border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-xs text-fg-2">
        <Icon className={cn('size-4', tone)} aria-hidden />
        {label}
      </p>
      {loading ? (
        <>
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3 w-32 bg-surface-2" />
        </>
      ) : failed ? (
        <p className="text-sm text-danger">Couldn&apos;t load</p>
      ) : (
        <>
          <p className={cn('font-display text-[26px] font-semibold leading-tight tracking-tight tabular-nums md:text-[28px]', valueTone)}>{value}</p>
          {sub ? <p className={cn('text-xs', subTone ?? 'text-fg-3')}>{sub}</p> : null}
        </>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const now = useNow(60_000);
  const [period, setPeriod] = useQueryState('period', parseAsStringLiteral(PERIODS).withDefault('7d'));
  const today = format(wat(now), 'yyyy-MM-dd');
  // Ranges only change when the Lagos date changes, not every minute.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const range = useMemo(() => periodRange(period as Period, now), [period, today]);
  const days = range.days.length;

  const purchases = useVerifiedPurchases(range.prevFrom, range.to);
  const revenue = useRevenueFigures(range, purchases.data?.items);
  const checkInQueries = useCheckInsByDay(range.days, today);
  const checkInsFailed = checkInQueries.some((q) => q.isError);
  const visits = checkInQueries.every((q) => q.data) ? visitFigures(range.days.map((date, i) => ({ date, items: checkInQueries[i].data!.items }))) : null;
  const todayQuery = checkInQueries[checkInQueries.length - 1];
  const occupancy = todayQuery?.data ? occupancyFigures(todayQuery.data.items, now) : null;
  const sessions = useSessionsStarted(range.from, range.to);
  const stay = sessions.data ? stayFigures(sessions.data.items) : null;
  const pending = usePaymentsToReview();

  const prevText = previousLabel(period as Period, days);
  const delta = revenue && revenue.prevKobo > 0 ? Math.round(((revenue.totalKobo - revenue.prevKobo) / revenue.prevKobo) * 100) : null;
  const periodText = PERIOD_LABEL[period as Period];

  const revenueBars: BarDatum[] = (revenue?.byDay ?? []).map(({ date, kobo }) => ({
    key: date,
    label: format(noon(date), days > 10 ? 'd' : 'EEE'),
    long: format(noon(date), 'EEEE d MMMM'),
    value: kobo,
    display: naira(kobo),
  }));
  const hourBars: BarDatum[] = (visits?.byHour ?? []).map(({ hour, count }) => ({
    key: String(hour),
    label: hourLabel(hour),
    long: `${hourLabel(hour)} – ${hourLabel(hour + 1)} (WAT)`,
    value: count,
    display: `${count} check-in${count === 1 ? '' : 's'}`,
  }));

  const anyFailed = purchases.isError || checkInsFailed || sessions.isError || pending.isError;

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[26px] font-semibold tracking-tight md:text-2xl">Analytics</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">Business intelligence &amp; operational trends · verified payments only · times in WAT</p>
        </div>
        <Segmented
          label="Period"
          size="sm"
          value={period}
          onChange={(v) => void setPeriod(v === '7d' ? null : v)}
          className="max-w-full overflow-x-auto"
          options={[
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 days' },
            { id: '30d', label: 'Last 30 days' },
            { id: 'month', label: 'This month' },
          ]}
        />
      </header>

      {anyFailed ? (
        <Notice
          tone="danger"
          icon={TriangleAlert}
          title="Some figures couldn't load"
          action={
            <Button
              size="sm"
              onPress={() => {
                if (purchases.isError) void purchases.refetch();
                if (sessions.isError) void sessions.refetch();
                if (pending.isError) void pending.refetch();
                checkInQueries.forEach((q) => q.isError && q.refetch());
              }}
            >
              Retry
            </Button>
          }
        >
          The others below are still correct.
        </Notice>
      ) : null}
      {purchases.data?.truncated ? (
        <Notice tone="warning" icon={TriangleAlert} title="Revenue is partial">
          This period has more verified payments than can load at once. Pick a shorter period.
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          icon={Users}
          tone="text-success"
          label="Live Occupancy"
          loading={!occupancy && !todayQuery?.isError}
          failed={!!todayQuery?.isError}
          value={occupancy ? occupancy.here.toLocaleString() : '—'}
          sub={occupancy ? `${occupancy.checkIns.toLocaleString()} total today` : undefined}
        />
        <Kpi
          icon={Clock4}
          tone="text-info"
          label="Avg Stay"
          loading={sessions.isPending}
          failed={sessions.isError}
          value={stay && stay.samples >= NEEDS.staySamples && stay.avgMinutes != null ? stayText(stay.avgMinutes) : '—'}
          sub={
            stay
              ? stay.samples >= NEEDS.staySamples
                ? `per hourly pass · ${periodText}`
                : `Not enough data yet · needs ${NEEDS.staySamples} finished hourly passes, ${stay.samples} so far`
              : undefined
          }
        />
        <Kpi
          icon={TrendingUp}
          tone="text-accent-fg"
          label={REVENUE_TITLE[period as Period]}
          loading={purchases.isPending}
          failed={purchases.isError}
          value={revenue ? naira(revenue.totalKobo) : '—'}
          valueTone="text-accent-fg"
          sub={revenue ? (delta == null ? `${periodText} · nothing verified ${prevText}` : `${periodText} · ${delta >= 0 ? '+' : ''}${delta}% on ${prevText}`) : undefined}
          subTone={delta == null ? undefined : delta >= 0 ? 'text-success' : 'text-danger'}
        />
        <Kpi
          icon={BarChart3}
          tone="text-warning"
          label="Pending Payments"
          loading={pending.isPending}
          failed={pending.isError}
          value={pending.orders.length.toLocaleString()}
          valueTone={pending.orders.length ? 'text-warning' : undefined}
          sub={pending.orders.length ? 'require action' : 'all caught up'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Peak Traffic Hours" right={<span className="text-xs text-fg-3">{periodText}</span>} table={visits && visits.total >= NEEDS.peakCheckIns ? <DataTable rows={hourBars} valueHeader="Check-ins" /> : undefined}>
          {!visits && !checkInsFailed ? (
            <Skeleton className="h-[200px] w-full" />
          ) : !visits ? (
            <p className="py-10 text-center text-sm text-fg-3">Couldn&apos;t load check-ins.</p>
          ) : visits.total < NEEDS.peakCheckIns ? (
            <NotEnough
              ghost
              need={NEEDS.peakCheckIns}
              have={visits.total}
              unit="check-ins"
              hint={period === 'today' || period === '7d' ? 'pick Last 30 days to include more.' : undefined}
            />
          ) : (
            <Bars data={hourBars} formatAxis={(v) => String(v)} label="Check-ins by hour of arrival" />
          )}
        </ReportCard>

        <ReportCard
          title={REVENUE_TITLE[period as Period]}
          right={<span className="text-xs text-fg-3">by day</span>}
          table={revenue && days >= NEEDS.revenueDays ? <DataTable rows={revenueBars} valueHeader="Verified revenue" /> : undefined}
        >
          {purchases.isPending ? (
            <Skeleton className="h-[200px] w-full" />
          ) : !revenue ? (
            <p className="py-10 text-center text-sm text-fg-3">Couldn&apos;t load payments.</p>
          ) : days < NEEDS.revenueDays ? (
            <NotEnough need={NEEDS.revenueDays} have={days} unit="days in the period" hint="pick Last 7 days or longer to see it by day." />
          ) : revenue.totalKobo === 0 ? (
            <p className="py-10 text-center text-sm text-fg-3">No verified sales in this period.</p>
          ) : (
            <Bars data={revenueBars} formatAxis={(v) => compactNaira(v)} label={`Verified revenue by day, ${revenueBars.length} days`} />
          )}
        </ReportCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ReportCard title="Plan Popularity" right={<span className="text-xs text-fg-3">{periodText}</span>}>
          {purchases.isPending ? (
            <Skeleton className="h-28 w-full" />
          ) : revenue && revenue.planMix.length ? (
            <RankedBars markFirst rows={revenue.planMix.map((m) => ({ label: m.title, value: m.count, display: `${m.count} ${m.count === 1 ? 'sale' : 'sales'}` }))} />
          ) : (
            <p className="py-6 text-center text-sm text-fg-3">{revenue ? 'No verified sales in this period.' : "Couldn't load payments."}</p>
          )}
        </ReportCard>

        <ReportCard title="Top Customers by Spend" right={<span className="text-xs text-fg-3">{periodText}</span>}>
          {purchases.isPending ? (
            <Skeleton className="h-28 w-full" />
          ) : revenue && revenue.topCustomers.length ? (
            <TopCustomers rows={revenue.topCustomers} />
          ) : (
            <p className="py-6 text-center text-sm text-fg-3">{revenue ? 'No verified sales in this period.' : "Couldn't load payments."}</p>
          )}
        </ReportCard>
      </div>

      <StorageCard />
    </div>
  );
}
