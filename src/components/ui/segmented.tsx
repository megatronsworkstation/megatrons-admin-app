'use client';

import type { LucideIcon } from 'lucide-react';
import { ToggleButton, ToggleButtonGroup, type Key } from 'react-aria-components';
import { cn } from '@/lib/utils';
import { Count } from './chip';

export interface SegmentOption<K extends string> {
  id: K;
  label: string;
  icon?: LucideIcon;
  count?: number;
}

/** Single-choice segmented control (filters, payment method, period). */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  label,
  block,
  size = 'md',
  className,
}: {
  options: SegmentOption<K>[];
  value: K;
  onChange: (value: K) => void;
  label: string;
  block?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <ToggleButtonGroup
      aria-label={label}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={[value]}
      onSelectionChange={(keys: Set<Key>) => {
        const next = [...keys][0];
        if (next != null) onChange(String(next) as K);
      }}
      className={cn('inline-flex gap-0.5 rounded-xl border border-line bg-surface p-1', block && 'flex w-full', className)}
    >
      {options.map(({ id, label: text, icon: Icon, count }) => (
        <ToggleButton
          key={id}
          id={id}
          className={cn(
            'inline-flex cursor-default items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 font-medium text-fg-2 outline-none transition-colors',
            'data-hovered:text-fg data-selected:bg-surface-3 data-selected:font-semibold data-selected:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent',
            size === 'sm' ? 'h-[30px] text-[13px] touch:h-9' : 'h-9 text-sm touch:h-10',
            block && 'flex-1',
          )}
        >
          {({ isSelected }) => (
            <>
              {Icon ? <Icon className={cn('size-4', isSelected ? 'text-accent-fg' : 'text-fg-3')} aria-hidden /> : null}
              {text}
              {count != null ? <Count value={count} strong={isSelected} /> : null}
            </>
          )}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
