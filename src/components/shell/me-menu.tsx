'use client';

import { ChevronsUpDown, LogOut } from 'lucide-react';
import { Button as AriaButton, Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { SectionLabel } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { signOut, useMe } from '@/lib/auth';
import { useTheme, type ThemeChoice } from '@/lib/theme';
import { cn } from '@/lib/utils';

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: 'brand', label: 'Brand' },
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
  { id: 'device', label: 'Device' },
];

export function ThemePicker({ block }: { block?: boolean }) {
  const { theme, setTheme } = useTheme();
  return <Segmented label="Theme" options={THEMES} value={theme} onChange={setTheme} size="sm" block={block} />;
}

/** Signed-in staff member: name, theme and sign out. */
export function MeMenu({ variant = 'full' }: { variant?: 'full' | 'avatar' }) {
  const { data: me } = useMe();
  return (
    <DialogTrigger>
      <AriaButton
        aria-label="Your account"
        className={cn(
          'flex cursor-default items-center gap-2.5 rounded-xl outline-none transition-colors data-hovered:bg-surface-2 data-focus-visible:ring-2 data-focus-visible:ring-accent',
          variant === 'full' ? 'w-full border border-line p-2.5' : 'p-1',
        )}
      >
        <Avatar name={me?.name ?? me?.email} highlight size={variant === 'full' ? 'sm' : 'md'} />
        {variant === 'full' ? (
          <>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[13px] font-semibold">{me?.name ?? 'Staff'}</span>
              <span className="block truncate text-xs text-fg-3">{me?.email}</span>
            </span>
            <ChevronsUpDown className="size-4 text-fg-3" aria-hidden />
          </>
        ) : null}
      </AriaButton>
      <Popover
        placement={variant === 'full' ? 'top start' : 'right bottom'}
        className="w-72 rounded-2xl border border-line-strong bg-surface-2 p-3 shadow-xl outline-none data-entering:animate-pop-in data-exiting:animate-pop-out"
      >
        <Dialog aria-label="Account" className="space-y-3 outline-none">
          <div className="px-1">
            <p className="text-sm font-semibold">{me?.name ?? 'Staff'}</p>
            <p className="text-xs text-fg-3">{me?.email}</p>
          </div>
          <div className="space-y-1.5">
            <SectionLabel className="px-1">Appearance</SectionLabel>
            <ThemePicker block />
          </div>
          <Button variant="danger" icon={LogOut} block onPress={() => signOut()}>
            Sign out
          </Button>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
