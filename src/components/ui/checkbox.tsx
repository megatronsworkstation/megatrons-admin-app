'use client';

import { Check } from 'lucide-react';
import { Checkbox as AriaCheckbox, type CheckboxProps } from 'react-aria-components';
import { cn } from '@/lib/utils';

/** A full-width, touch-sized confirmation tick (e.g. "Customer agrees to the shorter time"). */
export function ConfirmCheckbox({ children, className, ...props }: Omit<CheckboxProps, 'children' | 'className'> & { children: React.ReactNode; className?: string }) {
  return (
    <AriaCheckbox
      {...props}
      className={cn(
        'flex min-h-11 cursor-default items-center gap-2.5 rounded-xl border border-line-strong px-3 text-sm font-medium outline-none touch:min-h-12',
        'data-focus-visible:ring-2 data-focus-visible:ring-accent data-selected:border-accent',
        className,
      )}
    >
      {({ isSelected }) => (
        <>
          <span className={cn('flex size-5 shrink-0 items-center justify-center rounded-md border', isSelected ? 'border-accent bg-accent' : 'border-line-strong')}>
            {isSelected ? <Check className="size-3.5 text-on-accent" aria-hidden /> : null}
          </span>
          {children}
        </>
      )}
    </AriaCheckbox>
  );
}
