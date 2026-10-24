'use client';

import { Check, ChevronDown } from 'lucide-react';
import { Button, Label, ListBox, ListBoxItem, Popover, Select as AriaSelect, SelectValue, type Key } from 'react-aria-components';
import { cn } from '@/lib/utils';

export interface SelectOption<T extends string> {
  id: T;
  label: string;
}

/** A dropdown, like the original console's filters. The label can be hidden when the placeholder says enough. */
export function Select<T extends string>({
  label,
  hideLabel,
  options,
  value,
  onChange,
  className,
}: {
  label: string;
  hideLabel?: boolean;
  options: SelectOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <AriaSelect selectedKey={value} onSelectionChange={(k: Key | null) => k != null && onChange(String(k) as T)} className={cn('flex flex-col gap-1.5', className)}>
      <Label className={cn('text-[13px] font-medium text-fg-2', hideLabel && 'sr-only')}>{label}</Label>
      <Button
        className={cn(
          'flex h-10 cursor-default items-center gap-2 rounded-[10px] border border-line-strong bg-surface pl-3 pr-2 text-left text-sm outline-none transition-colors touch:h-11 touch:text-[15px]',
          'data-hovered:border-fg-3 data-focus-visible:border-accent data-focus-visible:ring-1 data-focus-visible:ring-accent data-pressed:bg-surface-2',
        )}
      >
        <SelectValue className="flex-1 truncate" />
        <ChevronDown className="size-4 text-fg-3" aria-hidden />
      </Button>
      <Popover
        offset={6}
        className="min-w-(--trigger-width) rounded-xl border border-line-strong bg-surface-2 p-1 shadow-xl outline-none data-entering:animate-pop-in data-exiting:animate-pop-out"
      >
        <ListBox items={options} className="max-h-72 overflow-y-auto outline-none">
          {(o) => (
            <ListBoxItem
              id={o.id}
              textValue={o.label}
              className="flex h-9 cursor-default items-center gap-2 rounded-lg px-2.5 text-sm outline-none data-focused:bg-surface-3 touch:h-11 touch:text-[15px]"
            >
              {({ isSelected }) => (
                <>
                  <span className="flex-1">{o.label}</span>
                  {isSelected ? <Check className="size-4 text-accent-fg" aria-hidden /> : null}
                </>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
