'use client';

import { LayoutGrid } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { Link } from 'react-aria-components';
import { Logo } from '@/components/brand/logo';
import { Count } from '@/components/ui/chip';
import { SectionLabel } from '@/components/ui/misc';
import { useEndingSoonCount } from '@/components/desk/use-floor';
import { usePaymentsToReview } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { LiveStatus } from './live-status';
import { MeMenu } from './me-menu';
import { isActive, NAV, type NavItem } from './nav';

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

const BADGE_BG = { accent: 'bg-accent text-on-accent', warning: 'bg-warning text-bg' };

function IconBadge({ badge }: { badge: ReturnType<ReturnType<typeof useBadges>> }) {
  if (!badge) return null;
  return (
    <span aria-label={badge.label} className={cn('absolute -right-2.5 -top-1.5 rounded-full px-1.5 text-[10px] font-bold', BADGE_BG[badge.tone])}>
      {badge.value}
    </span>
  );
}

/** Desktop: a full sidebar with labels, sections, live status and the staff menu. */
export function Sidebar() {
  const pathname = usePathname();
  const badgeFor = useBadges();
  return (
    <aside className="flex h-full w-60 shrink-0 flex-col justify-between border-r border-line bg-bg px-3 pb-4 pt-4">
      <div>
        <div className="flex items-center gap-2.5 px-2 pb-4 pt-1">
          <Logo className="h-[30px] w-7 text-accent-fg" />
          <div>
            <p className="font-display text-base font-semibold leading-tight">Megatron</p>
            <p className="text-xs text-fg-3">Staff console</p>
          </div>
        </div>
        {(['operate', 'manage'] as const).map((group) => (
          <nav key={group} aria-label={group} className="mb-3">
            <SectionLabel className="px-2.5 pb-1 pt-2">{group}</SectionLabel>
            {NAV.filter((n) => n.group === group).map(({ id, href, label, icon: Icon, badge }) => {
              const active = isActive(pathname, href);
              const count = badgeFor(badge);
              return (
                <Link
                  key={id}
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium outline-none transition-colors',
                    'data-focus-visible:ring-2 data-focus-visible:ring-accent',
                    active ? 'bg-surface-2 text-fg' : 'text-fg-2 data-hovered:bg-surface-2/60 data-hovered:text-fg',
                  )}
                >
                  <Icon className={cn('size-[18px]', active ? 'text-accent-fg' : 'text-fg-3')} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {count ? <Count value={count.value} tone={count.tone} /> : null}
                </Link>
              );
            })}
          </nav>
        ))}
      </div>
      <div className="space-y-2">
        <div className="px-2.5">
          <LiveStatus />
        </div>
        <MeMenu />
      </div>
    </aside>
  );
}

/** Tablet: a touch rail with icons over labels. */
export function Rail() {
  const pathname = usePathname();
  const badgeFor = useBadges();
  return (
    <aside className="flex h-full w-[88px] shrink-0 flex-col items-center justify-between border-r border-line bg-bg pb-[max(16px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))]">
      <nav aria-label="Main" className="flex flex-col items-center gap-1">
        <Logo className="mb-3 h-8 w-[30px] text-accent-fg" />
        {NAV.map(({ id, href, label, icon: Icon, badge, group }, i) => {
          const active = isActive(pathname, href);
          const firstManage = group === 'manage' && NAV[i - 1]?.group === 'operate';
          return (
            <div key={id} className="flex flex-col items-center">
              {firstManage ? <span className="my-1.5 h-px w-8 bg-line" /> : null}
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex h-[60px] w-[72px] cursor-default flex-col items-center justify-center gap-1 rounded-[14px] outline-none',
                  'data-focus-visible:ring-2 data-focus-visible:ring-accent',
                  active ? 'bg-surface-2' : 'data-pressed:bg-surface-2',
                )}
              >
                <span className="relative">
                  <Icon className={cn('size-6', active ? 'text-accent-fg' : 'text-fg-3')} aria-hidden />
                  <IconBadge badge={badgeFor(badge)} />
                </span>
                <span className={cn('text-[11px]', active ? 'font-semibold text-fg' : 'font-medium text-fg-2')}>{label}</span>
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="flex flex-col items-center gap-3">
        <LiveStatus compact />
        <MeMenu variant="avatar" />
      </div>
    </aside>
  );
}

const TABS = [NAV[0], NAV[1], NAV[2]];

/** Phone: a floating bottom tab bar. Everything else lives under More. */
export function TabBar() {
  const pathname = usePathname();
  const badgeFor = useBadges();
  const moreActive = !TABS.some((t) => isActive(pathname, t.href));
  const items = [...TABS.map((t) => ({ ...t, active: isActive(pathname, t.href) })), { id: 'more', label: 'More', href: '/more', icon: LayoutGrid, active: moreActive, badge: undefined }];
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
