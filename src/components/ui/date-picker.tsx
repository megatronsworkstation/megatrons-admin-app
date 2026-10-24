'use client';

import type { CalendarDate } from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Button,
  Calendar,
  CalendarCell,
  CalendarGrid,
  DateInput,
  DatePicker as AriaDatePicker,
  DateSegment,
  Dialog,
  Group,
  Heading,
  Label,
  Popover,
} from 'react-aria-components';
import { cn } from '@/lib/utils';

const navButton =
  'flex size-8 cursor-default items-center justify-center rounded-lg text-fg-2 outline-none data-hovered:bg-surface-3 data-focus-visible:ring-2 data-focus-visible:ring-accent touch:size-11';

/** Pick a date: type it, or open the calendar. The label can be hidden in compact filter rows. */
export function DatePicker({
  label,
  hideLabel,
  compact,
  value,
  onChange,
  minValue,
  isInvalid,
  errorMessage,
}: {
  label: string;
  hideLabel?: boolean;
  /** Filter-row height (40px) instead of a form field's 44px. */
  compact?: boolean;
  value: CalendarDate | null;
  onChange: (value: CalendarDate | null) => void;
  minValue?: CalendarDate;
  isInvalid?: boolean;
  errorMessage?: string;
}) {
  return (
    <AriaDatePicker value={value} onChange={onChange} minValue={minValue} isInvalid={isInvalid} className="flex flex-col gap-1.5">
      <Label className={cn('text-[13px] font-medium text-fg-2', hideLabel && 'sr-only')}>{label}</Label>
      <Group
        className={cn(
          'flex items-center rounded-[10px] border border-line-strong bg-surface pl-3 pr-1',
          compact ? 'h-10 touch:h-11' : 'h-11 touch:h-12',
          'data-focus-within:border-accent data-focus-within:ring-1 data-focus-within:ring-accent data-invalid:border-danger',
        )}
      >
        <DateInput className={cn('flex flex-1 touch:text-base', compact ? 'text-sm' : 'text-[15px]')}>
          {(segment) => (
            <DateSegment
              segment={segment}
              className="rounded px-0.5 tabular-nums text-fg outline-none data-placeholder:text-fg-3 data-[type=literal]:text-fg-3 data-focused:bg-accent data-focused:text-on-accent"
            />
          )}
        </DateInput>
        <Button aria-label="Open calendar" className={navButton}>
          <CalendarDays className="size-[18px]" aria-hidden />
        </Button>
      </Group>
      {isInvalid && errorMessage ? <p className="text-xs text-danger">{errorMessage}</p> : null}
      <Popover
        placement="bottom start"
        className="rounded-2xl border border-line-strong bg-surface-2 p-3 shadow-xl outline-none data-entering:animate-pop-in data-exiting:animate-pop-out"
      >
        <Dialog aria-label="Calendar" className="outline-none">
          <Calendar className="w-[280px] touch:w-[320px]">
            <header className="mb-2 flex items-center justify-between">
              <Button slot="previous" className={navButton}>
                <ChevronLeft className="size-4" aria-hidden />
              </Button>
              <Heading className="text-sm font-semibold" />
              <Button slot="next" className={navButton}>
                <ChevronRight className="size-4" aria-hidden />
              </Button>
            </header>
            <CalendarGrid className="w-full border-separate border-spacing-0.5 [&_th]:pb-1 [&_th]:text-[11px] [&_th]:font-semibold [&_th]:uppercase [&_th]:text-fg-3">
              {(date) => (
                <CalendarCell
                  date={date}
                  className={cn(
                    'flex aspect-square cursor-default items-center justify-center rounded-lg text-sm outline-none',
                    'data-hovered:bg-surface-3 data-outside-month:text-fg-3/50 data-disabled:text-fg-3/40 data-unavailable:text-fg-3/40',
                    'data-selected:bg-accent data-selected:font-semibold data-selected:text-on-accent data-focus-visible:ring-2 data-focus-visible:ring-accent',
                  )}
                />
              )}
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </AriaDatePicker>
  );
}
