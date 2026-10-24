'use client';

import { ArrowRight, Check, Loader2, Receipt, Search, UserPlus, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Autocomplete,
  Dialog,
  Header,
  Input,
  Menu,
  MenuItem,
  MenuSection,
  Modal,
  ModalOverlay,
  SearchField,
  type Key,
} from 'react-aria-components';
import { NAV } from '@/components/shell/nav';
import { Avatar } from '@/components/ui/avatar';
import { Chip } from '@/components/ui/chip';
import { Kbd } from '@/components/ui/misc';
import { notifyDone, notifyError, useStaffActions } from '@/lib/actions';
import { api } from '@/lib/api/client';
import { firstName, maskPhone, time } from '@/lib/format';
import { useActiveSessions, usePaymentsToReview, usePendingCheckIns, useSearchCustomers, type PendingPurchase, type Session } from '@/lib/queries';
import { useCustomerParam, usePalette, useSellParam } from '@/lib/ui-state';
import { cn } from '@/lib/utils';

const itemClass = 'flex min-h-12 cursor-default items-center gap-3 rounded-[10px] px-2.5 outline-none data-focused:bg-surface-3 touch:min-h-14';

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-[30px] items-center justify-center rounded-lg bg-surface-2">
      <Icon className="size-4 text-fg-2" aria-hidden />
    </span>
  );
}

/**
 * ⌘K, the original quick search: find a customer by name, phone, email or reference.
 * Anyone with a pass waiting (paid, or a day pass not used today) can be checked in from here.
 */
export function CommandPalette() {
  const { open, setOpen } = usePalette();
  const [query, setQuery] = useState('');
  const router = useRouter();
  const [, setCustomer] = useCustomerParam();
  const [, setSell] = useSellParam();
  const { data, isFetching } = useSearchCustomers(query);
  const { orders } = usePaymentsToReview();
  const { pending } = usePendingCheckIns();
  const activeSessions = useActiveSessions().data?.items;
  const staff = useStaffActions();
  const customers = query.trim().length >= 2 ? (data?.items ?? []) : [];

  // What "Check in" would do for each customer found: start a paid pass, or record today's visit on a day pass.
  type Target = { customer: (typeof customers)[number]; visit?: Session; paid?: PendingPurchase };
  const checkIns = customers.flatMap((c): Target[] => {
    const visit = activeSessions?.find((s) => s.customer.id === c.id && s.status === 'ACTIVE' && s.progress.kind !== 'HOURLY' && !s.progress.attendingToday && (s.progress.daysRemaining ?? 0) > 0);
    const paid = pending.find((p) => p.customer.id === c.id);
    return visit ? [{ customer: c, visit }] : paid ? [{ customer: c, paid }] : [];
  });

  async function checkIn(target: Target) {
    const who = firstName(target.customer.name);
    try {
      if (target.visit) {
        await staff.recordVisit.mutateAsync({ params: { path: { id: target.visit.id } } });
        notifyDone(`${who} is checked in`, `Day ${(target.visit.progress.daysUsed ?? 0) + 1} of ${target.visit.progress.daysTotal}`);
        return;
      }
      const purchaseId = target.paid!.purchaseId;
      const { data: details, error } = await api.GET('/v1/admin/check-in/{purchaseId}', { params: { path: { purchaseId } } });
      if (error) throw error;
      // Anything that needs a decision (shorter time, a blocker) is handled in their panel.
      if (details.eligibility.blockers.length || details.proposedAccess?.shortened) {
        setCustomer(target.customer.id);
        return;
      }
      await staff.checkIn.mutateAsync({ body: { purchaseId } });
      notifyDone(`${who} is checked in`, details.proposedAccess?.expiresAt ? `${target.paid!.plan.title} ends ${time(details.proposedAccess.expiresAt)}` : target.paid!.plan.title);
    } catch (e) {
      notifyError(`Couldn't check ${who} in`, e as never);
    }
  }

  const actions = [
    { id: 'sell', label: 'Walk-In Registration', sub: 'Register a new customer at the front desk' as string | undefined, icon: UserPlus },
    { id: 'go:/payments', label: 'Review payments', sub: orders.length ? `${orders.length} waiting` : 'Nothing waiting', icon: Receipt },
    ...NAV.filter((n) => n.id !== 'payments').map((n) => ({ id: `go:${n.href}`, label: `Go to ${n.label}`, sub: undefined, icon: n.icon })),
  ].filter((a) => !query.trim() || a.label.toLowerCase().includes(query.trim().toLowerCase()));

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const onAction = (key: Key) => {
    const k = String(key);
    close();
    if (k.startsWith('c:')) setCustomer(k.slice(2));
    else if (k.startsWith('ci:')) {
      const target = checkIns.find((t) => t.customer.id === k.slice(3));
      if (target) void checkIn(target);
    }
    else if (k === 'sell') setSell(true);
    else if (k.startsWith('go:')) router.push(k.slice(3));
  };

  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={(o) => (o ? setOpen(true) : close())}
      isDismissable
      className="fixed inset-0 z-50 flex items-start justify-center bg-overlay p-3 pt-[max(12px,env(safe-area-inset-top))] data-entering:animate-fade-in data-exiting:animate-fade-out md:pt-[12vh]"
    >
      <Modal className="w-full max-w-[640px] overflow-hidden rounded-[18px] border border-line-strong bg-surface shadow-2xl outline-none data-entering:animate-pop-in data-exiting:animate-pop-out">
        <Dialog aria-label="Find a customer or action" className="outline-none">
          <Autocomplete inputValue={query} onInputChange={setQuery}>
            <SearchField aria-label="Search" autoFocus className="flex h-[58px] items-center gap-3 border-b border-line px-4 touch:h-16">
              <Search className="size-5 text-fg-2" aria-hidden />
              <Input
                placeholder="Name, phone, email or payment reference"
                className="h-full flex-1 bg-transparent text-[17px] text-fg outline-none placeholder:text-fg-3 [&::-webkit-search-cancel-button]:hidden"
              />
              {isFetching ? <Loader2 className="size-4 animate-spin text-fg-3" aria-hidden /> : <Kbd>esc</Kbd>}
            </SearchField>
            <Menu
              onAction={onAction}
              className="max-h-[min(60vh,480px)] overflow-y-auto p-2 outline-none"
              renderEmptyState={() => (
                <p className="px-3 py-8 text-center text-sm text-fg-3">
                  {query.trim().length < 2 ? 'Type at least 2 letters or digits.' : `No one found for “${query}”.`}
                </p>
              )}
            >
              {customers.length ? (
                <MenuSection>
                  <Header className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3">Customers</Header>
                  {customers.map((c) => (
                    <MenuItem key={c.id} id={`c:${c.id}`} textValue={c.name ?? c.email} className={itemClass}>
                      <Avatar name={c.name ?? c.email} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{c.name ?? c.email}</span>
                        <span className="block truncate text-xs text-fg-3">
                          {maskPhone(c.phone)} · {c.email}
                        </span>
                      </span>
                      {c.status !== 'ACTIVE' ? (
                        <Chip tone="danger">{c.status === 'SUSPENDED' ? 'Suspended' : 'Deactivated'}</Chip>
                      ) : c.hasActiveSession ? (
                        <Chip tone="success">Pass active</Chip>
                      ) : null}
                      <ArrowRight className="size-4 text-fg-3" aria-hidden />
                    </MenuItem>
                  ))}
                </MenuSection>
              ) : null}
              {checkIns.length ? (
                <MenuSection>
                  <Header className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3">Check in</Header>
                  {checkIns.map((t) => (
                    <MenuItem key={`ci:${t.customer.id}`} id={`ci:${t.customer.id}`} textValue={`Check in ${t.customer.name ?? t.customer.email}`} className={itemClass}>
                      <span className="flex size-[30px] items-center justify-center rounded-lg bg-accent-soft">
                        <Check className="size-4 text-accent-fg" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">Check in {t.customer.name ?? t.customer.email}</span>
                        <span className="block truncate text-xs text-fg-3">
                          {t.visit ? `${t.visit.plan.title} · day ${(t.visit.progress.daysUsed ?? 0) + 1} of ${t.visit.progress.daysTotal}` : `${t.paid!.plan.title} · paid, not started`}
                        </span>
                      </span>
                    </MenuItem>
                  ))}
                </MenuSection>
              ) : null}
              {actions.length ? (
                <MenuSection>
                  <Header className="px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3">Actions</Header>
                  {actions.map((a) => (
                    <MenuItem key={a.id} id={a.id} textValue={a.label} className={itemClass}>
                      <IconTile icon={a.icon} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{a.label}</span>
                        {a.sub ? <span className="block text-xs text-fg-3">{a.sub}</span> : null}
                      </span>
                    </MenuItem>
                  ))}
                </MenuSection>
              ) : null}
            </Menu>
          </Autocomplete>
          <div className={cn('flex items-center gap-4 border-t border-line bg-surface-2 px-4 py-2.5 text-xs text-fg-3 touch:hidden')}>
            <span className="flex items-center gap-1.5"><Kbd>↑ ↓</Kbd> move</span>
            <span className="flex items-center gap-1.5"><Kbd>enter</Kbd> open</span>
            <span className="flex items-center gap-1.5"><Kbd>esc</Kbd> close</span>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
