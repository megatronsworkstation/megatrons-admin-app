'use client';

import { format } from 'date-fns';
import { TriangleAlert } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo } from 'react';
import { Bars, DataTable, NotEnough, RankedBars, ReportCard, type BarDatum } from '@/components/reports/charts';
import {
  NEEDS,
  owedFigures,
  periodRange,
  previousLabel,
  useAllActiveSessions,
  useCheckInsByDay,
  useRevenueFigures,
  useVerifiedPurchases,
  visitFigures,
  type Period,
} from '@/components/reports/report-data';
import { Button } from '@/components/ui/button';
import { Notice, Skeleton } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { naira, span, wat } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

const PERIODS = ['today', '7d', '30d', 'month'] as const;
const noon = (d: string) => new Date(`${d}T12:00:00Z`);

/** ₦642,500 → "₦643k", ₦1,430,000 → "₦1.4M". */
function compactNaira(kobo: number) {
  const n = kobo / 100;
  if (n >= 1_000_000) return `₦${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `₦${Math.round(n / 1_000)}k`;
  return `₦${n}`;
}

function hourLabel(h: number) {
  const suffix = h < 12 ? 'a' : 'p';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}${suffix}`;
}

function Kpi({ label, value, sub, subTone, loading, failed }: { label: string; value: React.ReactNode; sub?: React.ReactNode; subTone?: 'success' | 'warning' | 'danger'; loading?: boolean; failed?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-[14px] border border-line bg-surface p-4">
      <p className="text-[13px] text-fg-2">{label}</p>
      {loading ? (
        <>
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-36 bg-surface-2" />
        </>
      ) : failed ? (
        <p className="text-sm text-danger">Couldn&apos;t load</p>
      ) : (
        <>
          <p className="font-display text-[26px] font-semibold leading-tight tracking-tight md:text-[28px]">{value}</p>
          {sub ? (
            <p className={cn('text-xs', subTone === 'success' ? 'text-success' : subTone === 'warning' ? 'text-warning' : subTone === 'danger' ? 'text-danger' : 'text-fg-3')}>{sub}</p>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const now = useNow(60_000);
  const [period, setPeriod] = useQueryState('period', parseAsStringLiteral(PERIODS).withDefault('7d'));
  const today = format(wat(now), 'yyyy-MM-dd');
  // Ranges only change when the Lagos date changes, not every minute.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const range = useMemo(() => periodRange(period as Period, now), [period, today]);

  const purchases = useVerifiedPurchases(range.prevFrom, range.to);
  const revenue = useRevenueFigures(range, purchases.data?.items);
  const checkInQueries = useCheckInsByDay(range.days, range.to);
  const checkInsReady = checkInQueries.every((q) => q.data);
  const checkInsFailed = checkInQueries.some((q) => q.isError);
  const visits = checkInsReady ? visitFigures(range.days.map((date, i) => ({ date, items: checkInQueries[i].data!.items }))) : null;
  const active = useAllActiveSessions();
  const owed = owedFigures(active.data?.items);

  const days = range.days.length;
  const prevText = previousLabel(period as Period, days);
  const delta =
    revenue && revenue.prevKobo > 0 ? Math.round(((revenue.totalKobo - revenue.prevKobo) / revenue.prevKobo) * 100) : null;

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
    long: `${hourLabel(hour)}–${hourLabel(hour + 1)} (WAT)`,
    value: count,
    display: `${count} check-in${count === 1 ? '' : 's'}`,
  }));

  return (
    <div className="mx-auto max-w-[1180px] space-y-4 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Reports</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">Verified payments only · times in WAT</p>
        </div>
        <Segmented
          label="Period"
          size="sm"
          value={period}
          onChange={(v) => void setPeriod(v === '7d' ? null : v)}
          options={[
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 days' },
            { id: '30d', label: 'Last 30 days' },
            { id: 'month', label: 'This month' },
          ]}
        />
      </header>

      {purchases.isError || checkInsFailed || active.isError ? (
        <Notice
          tone="danger"
          icon={TriangleAlert}
          title="Some figures couldn't load"
          action={
            <Button
              size="sm"
              onPress={() => {
                purchases.refetch();
                active.refetch();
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
          This period has more verified payments than the report can load at once. Pick a shorter period.
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi
          label="Verified revenue"
          loading={purchases.isPending}
          failed={purchases.isError}
          value={revenue ? naira(revenue.totalKobo) : '—'}
          sub={revenue ? (delta == null ? `No verified sales ${prevText}` : `${delta >= 0 ? '+' : ''}${delta}% on ${prevText}`) : undefined}
          subTone={delta == null ? undefined : delta >= 0 ? 'success' : 'danger'}
        />
        <Kpi
          label="Visits"
          loading={!visits && !checkInsFailed}
          failed={checkInsFailed && !visits}
          value={visits ? visits.total.toLocaleString() : '—'}
          sub={visits ? (period === 'today' ? 'so far today' : `${Math.round((visits.total / days) * 10) / 10} a day on average`) : undefined}
        />
        <Kpi
          label="Days still owed"
          loading={active.isPending}
          failed={active.isError}
          value={owed ? owed.days.toLocaleString() : '—'}
          sub={owed ? `on ${owed.passes} active multi-day pass${owed.passes === 1 ? '' : 'es'} · right now` : undefined}
        />
        <Kpi
          label="Time to verify"
          loading={purchases.isPending}
          failed={purchases.isError}
          value={revenue && revenue.verifySamples >= NEEDS.verifySamples && revenue.verifyMinutes != null ? span(revenue.verifyMinutes * 60_000) : '—'}
          sub={
            revenue
              ? revenue.verifySamples >= NEEDS.verifySamples
                ? `median · ${revenue.slowVerifies ? `${revenue.slowVerifies} took over 4 hours` : 'none took over 4 hours'}`
                : `Needs ${NEEDS.verifySamples} verified payments with receipts · ${revenue.verifySamples} so far`
              : undefined
          }
          subTone={revenue && revenue.verifySamples >= NEEDS.verifySamples && revenue.slowVerifies ? 'warning' : undefined}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_400px]">
        <ReportCard
          title="Revenue by day"
          table={revenue && days >= NEEDS.revenueDays ? <DataTable rows={revenueBars} valueHeader="Verified revenue" /> : undefined}
        >
          {purchases.isPending ? (
            <Skeleton className="h-[200px] w-full" />
          ) : days < NEEDS.revenueDays ? (
            <NotEnough need={NEEDS.revenueDays} have={days} unit="days in the period" hint="pick Last 7 days or longer to see it by day." />
          ) : revenue && revenue.totalKobo === 0 ? (
            <p className="py-10 text-center text-sm text-fg-3">No verified sales in this period.</p>
          ) : (
            <Bars data={revenueBars} formatAxis={(v) => compactNaira(v)} label={`Verified revenue by day, ${revenueBars.length} days`} />
          )}
        </ReportCard>

        <ReportCard title="Busiest hours" table={visits && visits.daysWithData >= NEEDS.busiestHoursDays ? <DataTable rows={hourBars} valueHeader="Check-ins" /> : undefined}>
          {!visits ? (
            <Skeleton className="h-[200px] w-full" />
          ) : visits.daysWithData < NEEDS.busiestHoursDays ? (
            <NotEnough
              ghost
              need={NEEDS.busiestHoursDays}
              have={visits.daysWithData}
              unit="days with check-ins to be reliable"
              hint={days < NEEDS.busiestHoursDays ? 'pick Last 30 days to include more days.' : undefined}
            />
          ) : (
            <Bars data={hourBars} formatAxis={(v) => String(v)} label="Check-ins by hour of arrival" />
          )}
        </ReportCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_400px]">
        <ReportCard title="What sells">
          {purchases.isPending ? (
            <Skeleton className="h-28 w-full" />
          ) : revenue && revenue.planMix.length ? (
            <RankedBars rows={revenue.planMix.map((m) => ({ label: m.title, value: m.count, display: `${m.count} · ${naira(m.kobo)}` }))} />
          ) : (
            <p className="py-6 text-center text-sm text-fg-3">No verified sales in this period.</p>
          )}
        </ReportCard>

        <ReportCard title="Visits by day" table={visits && days >= 2 ? <DataTable rows={(visits.byDay ?? []).map(({ date, count }) => ({ key: date, label: date, long: format(noon(date), 'EEEE d MMMM'), value: count, display: String(count) }))} valueHeader="Check-ins" /> : undefined}>
          {!visits ? (
            <Skeleton className="h-28 w-full" />
          ) : days < 2 ? (
            <p className="py-6 text-center text-sm text-fg-3">{visits.total} check-in{visits.total === 1 ? '' : 's'} so far today.</p>
          ) : visits.total === 0 ? (
            <p className="py-6 text-center text-sm text-fg-3">No check-ins in this period.</p>
          ) : (
            <Bars
              height={150}
              data={visits.byDay.map(({ date, count }) => ({ key: date, label: format(noon(date), days > 10 ? 'd' : 'EEE'), long: format(noon(date), 'EEEE d MMMM'), value: count, display: `${count} check-in${count === 1 ? '' : 's'}` }))}
              formatAxis={(v) => String(v)}
              label="Check-ins by day"
            />
          )}
        </ReportCard>
      </div>
    </div>
  );
}
