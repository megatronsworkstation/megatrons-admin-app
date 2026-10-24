'use client';

import { parseDate } from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Button,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DateRangePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  Popover,
  RangeCalendar,
} from 'react-aria-components';
import { cn } from '@/lib/utils';

const segment = 'rounded px-0.5 tabular-nums outline-none data-focused:bg-accent data-focused:text-on-accent data-placeholder:text-fg-3';

/** A from–to date picker in business (Lagos) dates. Values are YYYY-MM-DD. */
export function DateRange({ from, to, max, onChange }: { from: string; to: string; max: string; onChange: (from: string, to: string) => void }) {
  return (
    <DateRangePicker
      aria-label="Custom dates"
      value={{ start: parseDate(from), end: parseDate(to) }}
      maxValue={parseDate(max)}
      onChange={(v) => v && onChange(v.start.toString(), v.end.toString())}
      className="inline-flex"
    >
      <Group className="flex h-8 items-center gap-1 rounded-lg border border-line bg-surface pl-2.5 pr-1 text-[13px] text-fg data-focus-within:border-accent touch:h-10">
        <DateInput slot="start" className="flex">
          {(s) => <DateSegment segment={s} className={segment} />}
        </DateInput>
        <span aria-hidden className="text-fg-3">–</span>
        <DateInput slot="end" className="flex">
          {(s) => <DateSegment segment={s} className={segment} />}
        </DateInput>
        <Button aria-label="Open calendar" className="ml-1 flex size-6 cursor-default items-center justify-center rounded-md text-fg-3 outline-none data-hovered:bg-surface-2 data-hovered:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent touch:size-8">
          <CalendarDays className="size-4" aria-hidden />
        </Button>
      </Group>
      <Popover className="rounded-2xl border border-line-strong bg-surface-2 p-3 shadow-xl outline-none data-entering:animate-pop-in data-exiting:animate-pop-out">
        <Dialog aria-label="Pick dates" className="outline-none">
          <RangeCalendar className="w-[272px]">
            <header className="mb-2 flex items-center justify-between">
              <Button slot="previous" aria-label="Previous month" className="flex size-8 cursor-default items-center justify-center rounded-lg text-fg-2 outline-none data-hovered:bg-surface-3">
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <Heading className="text-sm font-semibold" />
              <Button slot="next" aria-label="Next month" className="flex size-8 cursor-default items-center justify-center rounded-lg text-fg-2 outline-none data-hovered:bg-surface-3">
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </header>
            <CalendarGrid className="w-full border-collapse text-center text-[13px]">
              {(date) => (
                <CalendarCell
                  date={date}
                  className={({ isSelected, isSelectionStart, isSelectionEnd, isOutsideMonth, isDisabled }) =>
                    cn(
                      'm-px flex size-9 cursor-default items-center justify-center rounded-md outline-none data-hovered:bg-surface-3 data-focus-visible:ring-2 data-focus-visible:ring-accent',
                      isOutsideMonth && 'invisible',
                      isDisabled && 'text-fg-3 opacity-40',
                      isSelected && 'bg-accent-soft text-fg',
                      (isSelectionStart || isSelectionEnd) && 'bg-accent font-semibold text-on-accent',
                    )
                  }
                />
              )}
            </CalendarGrid>
          </RangeCalendar>
        </Dialog>
      </Popover>
    </DateRangePicker>
  );
}
