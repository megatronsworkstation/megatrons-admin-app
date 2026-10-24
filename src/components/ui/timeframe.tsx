'use client';

import { parseDate, type CalendarDate } from '@internationalized/date';
import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns';
import { wat } from '@/lib/format';
import { DatePicker } from './date-picker';
import { Select } from './select';

/** The original console's timeframe presets. Dates are Lagos business dates (yyyy-MM-dd). */
export const PRESETS = [
  { id: 'all-time', label: 'All Time' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this-week', label: 'This Week' },
  { id: 'last-week', label: 'Last Week' },
  { id: 'this-month', label: 'This Month' },
  { id: 'last-month', label: 'Last Month' },
] as const;
export type Preset = (typeof PRESETS)[number]['id'] | 'custom';

export interface Range {
  preset: Preset;
  from: string | null;
  to: string | null;
}

export const ALL_TIME: Range = { preset: 'all-time', from: null, to: null };

const ymd = (d: Date) => format(d, 'yyyy-MM-dd');

export function presetRange(preset: Preset, now = Date.now()): Range {
  const today = wat(now);
  const week = { weekStartsOn: 1 } as const;
  switch (preset) {
    case 'today':
      return { preset, from: ymd(today), to: ymd(today) };
    case 'yesterday':
      return { preset, from: ymd(subDays(today, 1)), to: ymd(subDays(today, 1)) };
    case 'this-week':
      return { preset, from: ymd(startOfWeek(today, week)), to: ymd(endOfWeek(today, week)) };
    case 'last-week':
      return { preset, from: ymd(startOfWeek(subWeeks(today, 1), week)), to: ymd(endOfWeek(subWeeks(today, 1), week)) };
    case 'this-month':
      return { preset, from: ymd(startOfMonth(today)), to: ymd(endOfMonth(today)) };
    case 'last-month':
      return { preset, from: ymd(startOfMonth(subMonths(today, 1))), to: ymd(endOfMonth(subMonths(today, 1))) };
    default:
      return ALL_TIME;
  }
}

/** Is this timestamp inside the range (inclusive, by Lagos date)? One date alone means that single day. */
export function inRange(iso: string | null | undefined, { from, to }: Range) {
  if (!from && !to) return true;
  if (!iso) return false;
  const d = ymd(wat(iso));
  const [a, b] = [from ?? to!, to ?? from!].sort();
  return d >= a && d <= b;
}

const cal = (s: string | null): CalendarDate | null => (s ? parseDate(s) : null);

/** Timeframe dropdown plus From and To dates, as in the original Payments and Sessions filters. */
export function Timeframe({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const options = value.preset === 'custom' ? [...PRESETS, { id: 'custom' as const, label: 'Custom dates' }] : [...PRESETS];
  return (
    <>
      <Select label="Timeframe" hideLabel options={options} value={value.preset} onChange={(p) => onChange(presetRange(p))} className="min-w-[150px]" />
      <DatePicker label="From date" hideLabel compact value={cal(value.from)} onChange={(d) => onChange({ preset: 'custom', from: d?.toString() ?? null, to: value.to })} />
      <DatePicker label="To date" hideLabel compact value={cal(value.to)} onChange={(d) => onChange({ preset: 'custom', from: value.from, to: d?.toString() ?? null })} />
    </>
  );
}
