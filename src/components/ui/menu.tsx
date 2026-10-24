'use client';

import type { LucideIcon } from 'lucide-react';
import { Menu, MenuItem, MenuTrigger, Popover, type MenuItemProps } from 'react-aria-components';
import { cn } from '@/lib/utils';

/** A trigger (usually an IconButton showing ⋯) that opens a list of actions. */
export function ActionMenu({ trigger, children, label }: { trigger: React.ReactElement; children: React.ReactNode; label: string }) {
  return (
    <MenuTrigger>
      {trigger}
      <Popover
        placement="bottom end"
        className="min-w-52 rounded-xl border border-line-strong bg-surface-2 p-1 shadow-xl outline-none data-entering:animate-pop-in data-exiting:animate-pop-out"
      >
        <Menu aria-label={label} className="outline-none">
          {children}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

export function ActionItem({ icon: Icon, danger, children, ...props }: Omit<MenuItemProps, 'children' | 'className'> & { icon?: LucideIcon; danger?: boolean; children: React.ReactNode }) {
  return (
    <MenuItem
      {...props}
      className={cn(
        'flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm outline-none touch:h-11',
        'data-focused:bg-surface-3 data-disabled:opacity-40',
        danger ? 'text-danger' : 'text-fg',
      )}
    >
      {Icon ? <Icon className={cn('size-4', danger ? 'text-danger' : 'text-fg-3')} aria-hidden /> : null}
      {children}
    </MenuItem>
  );
}
