'use client';

import { ChevronRight, LogOut } from 'lucide-react';
import { useState } from 'react';
import { Button as AriaButton, Link } from 'react-aria-components';
import { NAV, SETTINGS } from '@/components/shell/nav';
import { ThemePicker } from '@/components/shell/me-menu';
import { Avatar } from '@/components/ui/avatar';
import { SectionLabel, Skeleton } from '@/components/ui/misc';
import { signOut, useMe } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** The rest of the sidebar: everything the phone tab bar doesn't hold. */
const LINKS = [...NAV.filter((n) => ['sessions', 'catalogue', 'analytics'].includes(n.id)), SETTINGS];
const HINTS: Record<string, string> = {
  sessions: 'Session history and CSV export',
  catalogue: 'Plans, prices and perks',
  analytics: 'Occupancy, revenue and top customers',
  settings: 'Hours, holidays, bank account, rules',
};

const row = 'flex min-h-[60px] w-full cursor-default items-center gap-3 px-3.5 text-left outline-none data-focus-visible:bg-surface-2 data-pressed:bg-surface-2';

export default function MorePage() {
  const me = useMe();
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="mx-auto max-w-[640px] space-y-6 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">More</h1>

      <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4">
        {me.isPending ? (
          <>
            <Skeleton className="size-12 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
          </>
        ) : (
          <>
            <Avatar name={me.data?.name ?? me.data?.email} size="lg" highlight />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[17px] font-semibold">{me.data?.name ?? 'Staff'}</p>
              <p className="truncate text-sm text-fg-3">{me.data?.email ?? 'Signed in'}</p>
            </div>
            {me.data?.role === 'ADMIN' ? <span className="rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-fg">Admin</span> : null}
          </>
        )}
      </div>

      <section className="space-y-2">
        <SectionLabel className="px-1">Manage</SectionLabel>
        <nav aria-label="More" className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {LINKS.map(({ id, href, label, icon: Icon }) => (
            <Link key={id} href={href} className={row}>
              <span className="flex size-[34px] items-center justify-center rounded-lg bg-surface-3">
                <Icon className="size-[18px] text-fg-2" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium">{label}</span>
                <span className="block truncate text-[13px] text-fg-3">{HINTS[id]}</span>
              </span>
              <ChevronRight className="size-[18px] text-fg-3" aria-hidden />
            </Link>
          ))}
        </nav>
      </section>

      <section className="space-y-2">
        <SectionLabel className="px-1">Appearance</SectionLabel>
        <div className="space-y-2 rounded-2xl border border-line bg-surface p-3.5">
          <ThemePicker block />
          <p className="px-0.5 text-[13px] text-fg-3">Only changes this device.</p>
        </div>
      </section>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <AriaButton
          className={cn(row, 'text-danger')}
          isDisabled={leaving}
          onPress={() => {
            setLeaving(true);
            signOut();
          }}
        >
          <span className="flex size-[34px] items-center justify-center rounded-lg bg-danger-soft">
            <LogOut className="size-[18px]" aria-hidden />
          </span>
          <span className="flex-1 text-[15px] font-medium">{leaving ? 'Signing out…' : 'Sign out'}</span>
        </AriaButton>
      </div>
      <p className="px-1 text-center text-xs text-fg-3">Signing out clears customer details saved on this device.</p>
    </div>
  );
}
