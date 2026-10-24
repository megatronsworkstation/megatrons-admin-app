'use client';

import { Award, BarChart3, Hourglass, Table2 } from 'lucide-react';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { IconButton } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Progress } from '@/components/ui/misc';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface BarDatum {
  key: string;
  /** Axis label, e.g. "Mon" or "9a". */
  label: string;
  /** Tooltip / table label, e.g. "Monday 20 October". */
  long: string;
  value: number;
  /** Formatted value, e.g. "₦42,500" or "18 visits". */
  display: string;
}

/** Card chrome shared by every report: title, optional toggle to a table view. */
export function ReportCard({
  title,
  children,
  table,
  className,
  right,
}: {
  title: string;
  children: React.ReactNode;
  table?: React.ReactNode;
  className?: string;
  right?: React.ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={cn('flex min-w-0 flex-col gap-3 rounded-[14px] border border-line bg-surface p-4 md:p-[18px]', className)}>
      <div className="flex items-center gap-2">
        <h2 className="font-display text-[15px] font-semibold">{title}</h2>
        <div className="ml-auto flex items-center gap-2">
          {right}
          {table ? (
            <IconButton
              icon={asTable ? BarChart3 : Table2}
              label={asTable ? 'Show as chart' : 'Show as table'}
              size="sm"
              onPress={() => setAsTable((v) => !v)}
            />
          ) : null}
        </div>
      </div>
      {asTable && table ? table : children}
    </section>
  );
}

/** "Not enough data yet": what the figure needs, and how far along it is. */
export function NotEnough({ need, have, unit, hint, ghost }: { need: number; have: number; unit: string; hint?: string; ghost?: boolean }) {
  return (
    <div className="flex flex-1 flex-col justify-end gap-3">
      {ghost ? (
        <div aria-hidden className="flex h-[90px] items-end gap-2 opacity-35">
          {[20, 34, 56, 70, 62, 48, 40, 52, 36, 22, 14].map((h, i) => (
            <span key={i} className="flex-1 rounded-t bg-surface-3" style={{ height: h }} />
          ))}
        </div>
      ) : null}
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Hourglass className="size-4 text-fg-2" aria-hidden /> Not enough data yet
        </p>
        <p className="text-[13px] leading-relaxed text-fg-2">
          Needs {need} {unit}. {have} so far{hint ? ` — ${hint}` : '.'}
        </p>
        <Progress value={have} max={need} className="[&>div]:bg-fg-3" />
      </div>
    </div>
  );
}

export function DataTable({ rows, valueHeader }: { rows: BarDatum[]; valueHeader: string }) {
  return (
    <div className="max-h-64 overflow-y-auto rounded-xl border border-line">
      <table className="w-full text-[13px]">
        <thead className="sticky top-0 bg-surface-2 text-left text-[11px] uppercase tracking-[0.05em] text-fg-3">
          <tr>
            <th className="px-3 py-2 font-semibold">Date</th>
            <th className="px-3 py-2 text-right font-semibold">{valueHeader}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="px-3 py-2 text-fg-2">{r.long}</td>
              <td className="px-3 py-2 text-right font-medium tabular-nums">{r.display}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ChartTip({ active, payload }: { active?: boolean; payload?: { payload: BarDatum }[] }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-xl border border-line-strong bg-surface-3 px-3 py-2 shadow-xl">
      <p className="text-xs text-fg-2">{d.long}</p>
      <p className="text-sm font-semibold text-fg">{d.display}</p>
    </div>
  );
}

/**
 * One series of bars from a single baseline. Colours come from theme tokens through CSS
 * (SVG attributes can't read CSS variables reliably), so all three themes just work.
 */
export function Bars({ data, height = 200, formatAxis, label }: { data: BarDatum[]; height?: number; formatAxis: (v: number) => string; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'w-full text-fg-3',
        '[&_.recharts-cartesian-grid_line]:stroke-(--line) [&_.recharts-cartesian-axis-tick-value]:fill-(--fg-3) [&_.recharts-cartesian-axis-tick-value]:text-[11px]',
        '[&_.recharts-bar-rectangle_path]:fill-(--accent-fg) [&_.recharts-tooltip-cursor]:fill-(--surface-3)',
      )}
      style={{ height }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }} barCategoryGap="20%">
          <CartesianGrid vertical={false} strokeDasharray="0" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis axisLine={false} tickLine={false} width={52} tickFormatter={formatAxis} allowDecimals={false} />
          <Tooltip content={<ChartTip />} cursor={{ fillOpacity: 0.5 }} isAnimationActive={false} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Horizontal bars as plain HTML, with every value labelled directly. The leader gets an award mark. */
export function RankedBars({ rows, markFirst }: { rows: { label: string; value: number; display: string }[]; markFirst?: boolean }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.label} className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-1.5">
              {markFirst && i === 0 ? <Award className="size-3.5 shrink-0 text-warning" aria-label="Most popular" /> : null}
              <span className="truncate">{r.label}</span>
            </span>
            <span className="shrink-0 tabular-nums text-fg-2">{r.display}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-accent-fg" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const RANK_TONE = ['text-warning', 'text-fg-2', 'text-accent-fg'];

/** Ranked customers by spend: #1, #2, #3 stand out; the leader is marked "Top Spender". */
export function TopCustomers({ rows }: { rows: { id: string; name: string; kobo: number; count: number }[] }) {
  return (
    <ol className="divide-y divide-line">
      {rows.map((c, i) => (
        <li key={c.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
          <span className={cn('w-7 shrink-0 font-display text-sm font-bold tabular-nums', RANK_TONE[i] ?? 'text-fg-3')}>#{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{c.name}</p>
            <p className="text-xs text-fg-3">
              {c.count} {c.count === 1 ? 'purchase' : 'purchases'}
            </p>
          </div>
          {i === 0 ? <Chip tone="warning" className="hidden sm:inline-flex">Top Spender</Chip> : null}
          <span className="shrink-0 font-display text-sm font-semibold tabular-nums text-accent-fg">{naira(c.kobo)}</span>
        </li>
      ))}
    </ol>
  );
}
