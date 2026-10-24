'use client';

import { Plus, Search } from 'lucide-react';
import { Button as AriaButton } from 'react-aria-components';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/misc';
import { usePalette, useSellParam } from '@/lib/ui-state';
import { cn } from '@/lib/utils';

/** Looks like a search field; opens the command palette, which searches customers and actions. */
export function SearchTrigger({ className, placeholder = 'Find customer — name, phone, email, ref' }: { className?: string; placeholder?: string }) {
  const setOpen = usePalette((s) => s.setOpen);
  return (
    <AriaButton
      onPress={() => setOpen(true)}
      className={cn(
        'flex h-10 cursor-text items-center gap-2.5 rounded-[10px] border border-line bg-surface-2 pl-3 pr-2 text-left outline-none transition-colors touch:h-12',
        'data-hovered:border-line-strong data-focus-visible:ring-2 data-focus-visible:ring-accent',
        className,
      )}
    >
      <Search className="size-4 text-fg-3 touch:size-5" aria-hidden />
      <span className="flex-1 truncate text-sm text-fg-3 touch:text-base">{placeholder}</span>
      <Kbd>⌘K</Kbd>
    </AriaButton>
  );
}

export function TopBar() {
  const [, setSell] = useSellParam();
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-6 touch:h-[76px]">
      <SearchTrigger className="w-full max-w-[520px] touch:max-w-none touch:flex-1" />
      <div className="flex-1 touch:hidden" />
      <Button icon={Plus} onPress={() => setSell(true)} className="touch:h-12 touch:px-[18px] touch:text-[15px]">
        Sell a pass
      </Button>
    </header>
  );
}
