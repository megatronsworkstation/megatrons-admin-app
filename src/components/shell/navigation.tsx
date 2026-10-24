'use client';

import { ChevronLeft, ChevronRight, LayoutGrid, LogOut } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { Button as AriaButton, Link } from 'react-aria-components';
import { Logo } from '@/components/brand/logo';
import { useEndingSoonCount } from '@/components/desk/use-floor';
import { Count } from '@/components/ui/chip';
import { signOut } from '@/lib/auth';
import { useMediaQuery } from '@/lib/device';
import { usePaymentsToReview } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { LiveStatus } from './live-status';
import { isActive, NAV, SETTINGS, type NavItem } from './nav';
import { ThemeSwitch } from './theme-switch';

/** Live counts for nav badges. Payments to review is accent; passes ending soon is amber. */
function useBadges() {
  const payments = usePaymentsToReview().orders.length;
  const ending = useEndingSoonCount();
  return (badge: NavItem['badge']) =>
    badge === 'payments' && payments > 0
      ? { value: payments, tone: 'accent' as const, label: `${payments} payments to review` }
      : badge === 'ending' && ending > 0
        ? { value: ending, tone: 'warning' as const, label: `${ending} passes ending soon` }
        : null;
}

type Badge = ReturnType<ReturnType<typeof useBadges>>;
const BADGE_BG = { accent: 'bg-accent text-on-accent', warning: 'bg-warning text-bg' };

function IconBadge({ badge }: { badge: Badge }) {
  if (!badge) return null;
  return (
    <span aria-label={badge.label} className={cn('absolute -right-2.5 -top-1.5 rounded-full px-1.5 text-[10px] font-bold', BADGE_BG[badge.tone])}>
      {badge.value}
    </span>
  );
}

// The collapse choice is a per-device convenience. "auto" collapses on tablets and expands on desktops.
const KEY = 'mg-sidebar';
type Pref = 'auto' | 'collapsed' | 'expanded';
const listeners = new Set<() => void>();
function readPref(): Pref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'collapsed' || v === 'expanded' ? v : 'auto';
  } catch {
    return 'auto';
  }
}
function writePref(p: Pref) {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    // Private mode: the choice just won't be remembered.
  }
  listeners.forEach((l) => l());
}
function useSidebarPref() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    readPref,
    () => 'auto' as Pref,
  );
}

/** Tablet and desktop: the original staff console sidebar, restyled. The logo collapses it to icons. */
export function Sidebar() {
  const pathname = usePathname();
  const badgeFor = useBadges();
  const pref = useSidebarPref();
  const wide = useMediaQuery('(min-width: 1024px)', true);
  const collapsed = pref === 'collapsed' || (pref === 'auto' && !wide);
  // In "auto" the CSS decides, so the first paint is right before any script runs.
  const width = pref === 'auto' ? 'w-[68px] lg:w-[220px]' : collapsed ? 'w-[68px]' : 'w-[220px]';
  const label = pref === 'auto' ? 'max-lg:sr-only' : collapsed ? 'sr-only' : '';
  const expandedOnly = pref === 'auto' ? 'max-lg:hidden' : collapsed ? 'hidden' : '';
  const collapsedOnly = pref === 'auto' ? 'lg:hidden' : collapsed ? '' : 'hidden';

  const item = (n: NavItem) => {
    const active = isActive(pathname, n.href);
    const badge = badgeFor(n.badge);
    const Icon = n.icon;
    return (
      <Link
        key={n.id}
        href={n.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-10 cursor-default items-center gap-3 rounded-lg px-3 text-sm outline-none transition-colors touch:h-12',
          'data-focus-visible:ring-2 data-focus-visible:ring-accent',
          active ? 'bg-accent-soft font-semibold text-accent-fg' : 'font-medium text-fg-2 data-hovered:bg-surface-2 data-hovered:text-fg data-pressed:bg-surface-2',
        )}
      >
        <span className="relative shrink-0">
          <Icon className="size-[18px]" aria-hidden />
          <span className={collapsedOnly}>
            <IconBadge badge={badge} />
          </span>
        </span>
        <span className={cn('flex-1 truncate', label)}>{n.label}</span>
        {badge ? (
          <span className={expandedOnly}>
            <Count value={badge.value} tone={badge.tone} />
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <aside className={cn('flex h-full shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200', width)}>
      <AriaButton
        onPress={() => writePref(collapsed ? 'expanded' : 'collapsed')}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        className="group flex h-16 shrink-0 cursor-default items-center gap-3 border-b border-line px-4 text-left outline-none data-focus-visible:ring-2 data-focus-visible:ring-inset data-focus-visible:ring-accent"
      >
        <span className="relative flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-accent text-on-accent">
          <Logo className="h-5 w-[18px] transition-opacity group-data-hovered:opacity-0" />
          <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-data-hovered:opacity-100">
            {collapsed ? <ChevronRight className="size-[18px]" aria-hidden /> : <ChevronLeft className="size-[18px]" aria-hidden />}
          </span>
        </span>
        <span className={cn('min-w-0', label)}>
          <span className="block font-display text-[15px] font-semibold leading-tight">Megatron</span>
          <span className="block text-xs text-fg-3">Staff Console</span>
        </span>
      </AriaButton>

      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        {NAV.map(item)}
      </nav>

      <div className="space-y-1 border-t border-line px-2.5 py-2.5">
        <div className={cn('px-3 pb-1.5 pt-0.5', expandedOnly)}>
          <LiveStatus />
        </div>
        <div className={cn('flex justify-center pb-1.5', collapsedOnly)}>
          <LiveStatus compact />
        </div>
        <div className={cn('px-0.5 pb-1.5', expandedOnly)}>
          <ThemeSwitch />
        </div>
        <div className={collapsedOnly}>
          <ThemeSwitch compact />
        </div>
        {item(SETTINGS)}
        <AriaButton
          onPress={() => signOut()}
          className="flex h-10 w-full cursor-default items-center gap-3 rounded-lg px-3 text-left text-sm font-medium text-fg-2 outline-none transition-colors data-hovered:bg-danger-soft data-hovered:text-danger data-focus-visible:ring-2 data-focus-visible:ring-accent touch:h-12"
        >
          <LogOut className="size-[18px] shrink-0" aria-hidden />
          <span className={label}>Logout</span>
        </AriaButton>
      </div>
    </aside>
  );
}

const TABS = ['desk', 'payments', 'customers'].map((id) => NAV.find((n) => n.id === id)!);

/** Phone: a floating bottom tab bar. The rest of the sidebar lives under More. */
export function TabBar() {
  const pathname = usePathname();
  const badgeFor = useBadges();
  const moreActive = !TABS.some((t) => isActive(pathname, t.href));
  const items = [
    ...TABS.map((t) => ({ ...t, active: isActive(pathname, t.href) })),
    { id: 'more', label: 'More', href: '/more', icon: LayoutGrid, active: moreActive, badge: undefined },
  ];
  return (
    <nav
      aria-label="Main"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-6"
      style={{ background: 'linear-gradient(to top, var(--bg) 55%, transparent)' }}
    >
      <div className="pointer-events-auto flex h-16 items-center rounded-full border border-line-strong bg-surface-2/95 p-1.5 shadow-xl backdrop-blur-xl">
        {items.map(({ id, href, label, icon: Icon, active, badge }) => (
          <Link
            key={id}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-[52px] flex-1 cursor-default flex-col items-center justify-center gap-[3px] rounded-full outline-none',
              active ? 'bg-accent-soft' : 'data-pressed:bg-surface-3',
            )}
          >
            <span className="relative">
              <Icon className={cn('size-[22px]', active ? 'text-accent-fg' : 'text-fg-3')} aria-hidden />
              <IconBadge badge={badgeFor(badge)} />
            </span>
            <span className={cn('text-[10px]', active ? 'font-semibold text-accent-fg' : 'font-medium text-fg-3')}>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}
