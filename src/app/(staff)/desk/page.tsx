'use client';

import { Check, LogOut, RefreshCw, Search, Timer, TriangleAlert, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button as AriaButton, Input, SearchField, ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { toast } from 'sonner';
import { ENDING_SOON_MS, type FloorEntry } from '@/components/desk/floor';
import { useFloor } from '@/components/desk/use-floor';
import { actionsClass } from '@/components/ui/actions';
import { Button, IconButton } from '@/components/ui/button';
import { Count } from '@/components/ui/chip';
import { inputClass } from '@/components/ui/field';
import { EmptyState, Notice, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError, useStaffActions } from '@/lib/actions';
import { api, type Schemas } from '@/lib/api/client';
import { firstName, span, time } from '@/lib/format';
import { useActiveSessions, usePendingCheckIns, type PendingPurchase, type Session } from '@/lib/queries';
import { useCustomerParam, useSellParam } from '@/lib/ui-state';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { PlanIcon } from '@/components/catalogue/plan-icon';

type Customer = Schemas['UserRef'];
type Access = Schemas['ProposedAccess'];

/** One row of the Front Desk table. Pending covers new payers and day-pass holders who haven't come in today. */
type Row =
  | { key: string; tab: 'active'; customer: Customer; plan: Session['plan']; entry: FloorEntry }
  | { key: string; tab: 'pending'; customer: Customer; plan: Session['plan']; purchase: PendingPurchase }
  | { key: string; tab: 'pending'; customer: Customer; plan: Session['plan']; visit: Session };

const TIME_UP_SHOWN_MS = 60 * 60_000;
const name = (c: Customer) => c.name ?? c.email;

function whatsapp(phone: string | null | undefined, text: string) {
  if (!phone) return;
  window.open(`https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

/** HH:MM format (e.g. 01:45). */
function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getReference(row: Row): string {
  if (row.tab === 'pending') {
    if ('purchase' in row) return row.purchase.paymentReference;
    if ('visit' in row) return row.visit.paymentReference ?? '';
  }
  return row.entry.session?.paymentReference ?? row.entry.checkIn.paymentReference ?? '';
}

/** Toasts once when an hourly pass gets close to ending, and again when it ends. */
function useEndingAlerts(floor: FloorEntry[]) {
  const [, setCustomer] = useCustomerParam();
  const seen = useRef(new Map<string, 'soon' | 'ended'>());
  const first = useRef(true);
  useEffect(() => {
    for (const e of floor) {
      if (!e.hourly) continue;
      const id = e.checkIn.usageSessionId;
      const prev = seen.current.get(id);
      const who = firstName(e.checkIn.customer.name);
      // Don't replay alerts for passes that were already in that state when the page opened.
      if (e.ended && prev !== 'ended') {
        seen.current.set(id, 'ended');
        // Staff just checked them out: they know, no alert.
        if (!first.current && e.checkIn.sessionStatus !== 'TERMINATED') toast(`${who}'s ${e.checkIn.plan.title} has ended`, { action: { label: 'Open', onClick: () => setCustomer(e.checkIn.customer.id) }, duration: 10_000 });
      } else if (!e.ended && e.msLeft <= ENDING_SOON_MS && !prev) {
        seen.current.set(id, 'soon');
        if (!first.current) toast(`${who}'s pass ends in ${span(e.msLeft)}`, { description: `Ends ${time(e.checkIn.accessEndsAt)}`, action: { label: 'Open', onClick: () => setCustomer(e.checkIn.customer.id) }, duration: 10_000 });
      }
    }
    first.current = false;
  }, [floor, setCustomer]);
}

/** Live countdown for hourly passes: amber in the last 30 minutes, red in the last 5, then TIME UP. */
function HourlyTimer({ endsAt }: { endsAt: string }) {
  const now = useNow(1000);
  const left = new Date(endsAt).getTime() - now;
  const tone = left <= 0 ? 'text-danger' : left <= 5 * 60_000 ? 'text-danger' : left <= 30 * 60_000 ? 'text-warning' : 'text-fg';
  return (
    <span className={cn('flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums', tone, left <= 0 && 'animate-pulse')}>
      <Timer className="size-3.5 opacity-70" aria-hidden />
      {left <= 0 ? 'TIME UP' : clock(left)}
    </span>
  );
}

function DaysLeft({ left, total }: { left: number; total: number }) {
  return (
    <span className="text-sm font-semibold tabular-nums text-fg">
      {left}/{total} days
    </span>
  );
}

function Usage({ row }: { row: Row }) {
  if (row.tab === 'active') {
    const { entry } = row;
    if (entry.hourly) return <HourlyTimer endsAt={entry.session?.currentAccessEndsAt ?? entry.checkIn.accessEndsAt} />;
    const p = entry.session?.progress;
    return <DaysLeft left={p?.daysRemaining ?? 0} total={p?.daysTotal ?? row.plan.durationValue} />;
  }
  if ('visit' in row) {
    const p = row.visit.progress;
    return <DaysLeft left={p.daysRemaining ?? 0} total={p.daysTotal ?? row.plan.durationValue} />;
  }
  return row.plan.durationUnit === 'HOURS' ? (
    <span className="flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums text-fg-2">
      <Timer className="size-3.5 opacity-70" aria-hidden />
      {clock(row.plan.durationValue * 3_600_000)}
    </span>
  ) : (
    <DaysLeft left={row.plan.durationValue} total={row.plan.durationValue} />
  );
}

export default function DeskPage() {
  const [customerParam, setCustomer] = useCustomerParam();
  const isSidebarOpen = Boolean(customerParam);
  const [, setWalkIn] = useSellParam();
  const [tab, setTab] = useState<'active' | 'pending'>('active');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState<Extract<Row, { tab: 'active' }> | null>(null);
  const [shortened, setShortened] = useState<{ row: Extract<Row, { purchase: PendingPurchase }>; access: Access } | null>(null);
  const actions = useStaffActions();

  const { floor, now, isPending: floorPending } = useFloor();
  useEndingAlerts(floor);
  const active = useActiveSessions();
  const pending = usePendingCheckIns();

  const rows = useMemo(() => {
    const onFloor: Row[] = floor
      .filter((e) => !e.ended || (e.hourly && e.checkIn.sessionStatus !== 'TERMINATED' && -e.msLeft < TIME_UP_SHOWN_MS))
      .map((e) => ({ key: e.checkIn.usageSessionId, tab: 'active', customer: e.checkIn.customer, plan: e.checkIn.plan, entry: e }));
    const paid: Row[] = pending.pending.map((p) => ({ key: p.purchaseId, tab: 'pending', customer: p.customer, plan: p.plan, purchase: p }));
    // Day-pass holders who haven't come in yet today are checked in from Pending too.
    const visits: Row[] = (active.data?.items ?? [])
      .filter((s) => s.status === 'ACTIVE' && s.progress.kind !== 'HOURLY' && !s.progress.attendingToday && (s.progress.daysRemaining ?? 0) > 0)
      .map((s) => ({ key: s.id, tab: 'pending', customer: s.customer, plan: s.plan, visit: s }));
    return { active: onFloor, pending: [...paid, ...visits] };
  }, [floor, pending.pending, active.data]);

  const term = query.trim().toLowerCase();
  const shown = rows[tab].filter((r) => {
    if (!term) return true;
    const ref = getReference(r).toLowerCase();
    return (
      name(r.customer).toLowerCase().includes(term) ||
      (r.customer.phone ?? '').replace(/\D/g, '').includes(term.replace(/\D/g, '') || '\u0000') ||
      r.plan.title.toLowerCase().includes(term) ||
      ref.includes(term)
    );
  });
  const loading = tab === 'active' ? floorPending : pending.isPending || active.isPending;
  const failed = tab === 'active' ? active.isError : pending.isError || active.isError;
  const refreshing = active.isFetching || pending.isFetching;

  async function checkIn(row: Extract<Row, { tab: 'pending' }>) {
    const who = firstName(row.customer.name);
    setBusy(row.key);
    try {
      if ('visit' in row) {
        await actions.recordVisit.mutateAsync({ params: { path: { id: row.visit.id } } });
        const used = (row.visit.progress.daysUsed ?? 0) + 1;
        notifyDone(`${who} is checked in`, `Day ${used} of ${row.visit.progress.daysTotal}`);
        return;
      }
      const { data, error } = await api.GET('/v1/admin/check-in/{purchaseId}', { params: { path: { purchaseId: row.purchase.purchaseId } } });
      if (error) throw error;
      const blocker = data.eligibility.blockers[0];
      if (blocker) {
        notifyError(`Can't check ${who} in`, blocker as never);
        return;
      }
      // A late hourly check-in gets less time; the customer has to agree first.
      if (data.proposedAccess?.shortened) {
        setShortened({ row, access: data.proposedAccess });
        return;
      }
      await actions.checkIn.mutateAsync({ body: { purchaseId: row.purchase.purchaseId } });
      notifyDone(`${who} is checked in`, data.proposedAccess?.expiresAt ? `${row.plan.title} ends ${time(data.proposedAccess.expiresAt)}` : row.plan.title);
    } catch (e) {
      notifyError(`Couldn't check ${who} in`, e as never);
    } finally {
      setBusy(null);
    }
  }

  async function checkInShortened() {
    if (!shortened) return;
    const { row } = shortened;
    const who = firstName(row.customer.name);
    setBusy(row.key);
    try {
      // Minutes left tick down while staff ask; acknowledge the current figure.
      const { data } = await api.GET('/v1/admin/check-in/{purchaseId}', { params: { path: { purchaseId: row.purchase.purchaseId } } });
      const minutes = data?.proposedAccess?.grantedMinutes ?? shortened.access.grantedMinutes ?? undefined;
      await actions.checkIn.mutateAsync({ body: { purchaseId: row.purchase.purchaseId, acknowledgedShortenedMinutes: minutes } });
      notifyDone(`${who} is checked in`, `${row.plan.title} ends ${time(data?.proposedAccess?.expiresAt ?? shortened.access.expiresAt)}`);
      setShortened(null);
    } catch (e) {
      notifyError(`Couldn't check ${who} in`, e as never);
    } finally {
      setBusy(null);
    }
  }

  async function checkOut() {
    if (!checkingOut) return;
    const who = firstName(checkingOut.customer.name);
    try {
      await actions.endSession.mutateAsync({ params: { path: { id: checkingOut.key } }, body: { reason: 'Checked out by front desk' } });
      notifyDone(`${who} is checked out`);
      setCheckingOut(null);
    } catch (e) {
      notifyError(`Couldn't check ${who} out`, e as never);
    }
  }

  const checkoutLeft = checkingOut ? new Date(checkingOut.entry.session?.currentAccessEndsAt ?? checkingOut.entry.checkIn.accessEndsAt).getTime() - now : 0;
  const shortBy = shortened ? (shortened.access.requestedMinutes ?? 0) - (shortened.access.grantedMinutes ?? 0) : 0;

  return (
    <div className="mx-auto max-w-[1180px] space-y-4 px-4 pb-8 pt-[max(16px,env(safe-area-inset-top))] md:px-6 md:pt-6">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight">Front Desk</h1>
          <p className="mt-0.5 hidden text-sm text-fg-3 sm:block">Monitor active sessions and check-in customers</p>
        </div>
        <Button variant="primary" icon={UserPlus} onPress={() => setWalkIn(true)} className="touch:h-12">
          <span className="sm:hidden">Walk-in</span>
          <span className="hidden sm:inline">Walk-In Registration</span>
        </Button>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ToggleButtonGroup
          aria-label="Show"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[tab]}
          onSelectionChange={(keys) => setTab([...keys][0] as 'active' | 'pending')}
          className="flex gap-2"
        >
          {(['active', 'pending'] as const).map((id) => (
            <ToggleButton
              key={id}
              id={id}
              className={cn(
                'flex h-9 cursor-default items-center gap-2 rounded-full border px-4 text-sm font-medium outline-none transition-colors touch:h-11',
                'data-focus-visible:ring-2 data-focus-visible:ring-accent',
                'border-line bg-surface text-fg-2 data-hovered:text-fg data-selected:border-accent/40 data-selected:bg-accent-soft data-selected:text-accent-fg',
              )}
            >
              {id === 'active' ? 'Active' : 'Pending'}
              <Count value={rows[id].length} tone={tab === id ? 'accent' : 'neutral'} />
            </ToggleButton>
          ))}
        </ToggleButtonGroup>

        <div className="flex items-center gap-2">
          <SearchField aria-label="Search customer, phone, plan or reference" value={query} onChange={setQuery} className="relative flex-1 sm:w-72 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
            <Input placeholder="Search customer, plan or ref..." className={cn(inputClass, 'h-9 pl-9 pr-8 touch:h-11 [&::-webkit-search-cancel-button]:hidden')} />
            {query ? (
              <AriaButton aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-fg-3 outline-none data-hovered:text-fg">
                <X className="size-4" aria-hidden />
              </AriaButton>
            ) : null}
          </SearchField>
          <IconButton icon={RefreshCw} label="Refresh sessions" onPress={() => actions.refresh()} isDisabled={refreshing} className={cn(refreshing && '[&_svg]:animate-spin')} />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {failed ? (
          <div className="p-4">
            <Notice tone="danger" icon={TriangleAlert} title="Couldn't load sessions" action={<Button size="sm" onPress={() => actions.refresh()}>Retry</Button>}>
              Check your connection and try again.
            </Notice>
          </div>
        ) : loading ? (
          <div className="divide-y divide-line">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-8 w-24" />
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState icon={Users} title={term ? `No ${tab} sessions matching "${query.trim()}"` : `No ${tab} sessions right now`}>
            {tab === 'pending' ? 'Paid passes waiting to start, and day-pass holders who haven’t come in today, show up here.' : 'Checked-in customers show up here live.'}
          </EmptyState>
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden border-b border-line bg-surface-2 md:table-header-group">
              <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3">
                <th className="px-5 py-3 font-semibold">Customer</th>
                <th className="px-5 py-3 font-semibold">Reference</th>
                <th className="px-5 py-3 font-semibold">Plan</th>
                {!isSidebarOpen && <th className="px-5 py-3 font-semibold transition-all duration-200">Usage</th>}
                {!isSidebarOpen && <th className="px-5 py-3 text-right font-semibold transition-all duration-200">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((row) => {
                const hourly = row.plan.durationUnit === 'HOURS';
                const ref = getReference(row);
                return (
                  <tr
                    key={row.key}
                    onClick={() => setCustomer(row.customer.id)}
                    className={cn(
                      'cursor-pointer border-l-[3px] transition-colors hover:bg-surface-2/60',
                      hourly ? 'border-l-warning/50' : 'border-l-info/50',
                      customerParam === row.customer.id && 'bg-surface-2/80',
                    )}
                  >
                    <td className="py-3.5 pl-3 pr-2 md:px-5">
                      <span className="block text-[15px] font-semibold">{name(row.customer)}</span>
                      <span className="block text-[13px] text-fg-3">{row.customer.phone ?? 'No phone provided'}</span>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 md:hidden">
                        <span className="flex items-center gap-1 text-[13px] text-fg-2">
                          <PlanIcon plan={row.plan} className="size-3.5" />
                          {row.plan.title}
                        </span>
                        {ref ? (
                          <span className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-fg-2">
                            {ref}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="hidden px-5 py-3.5 md:table-cell">
                      {ref ? (
                        <span className="inline-block rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-xs text-fg-2">
                          {ref}
                        </span>
                      ) : (
                        <span className="text-xs text-fg-3">—</span>
                      )}
                    </td>
                    <td className="hidden px-5 py-3.5 md:table-cell">
                      <span className="flex items-center gap-1.5 font-medium">
                        <PlanIcon plan={row.plan} className="text-fg-3" />
                        {row.plan.title}
                      </span>
                      <span className="block text-xs text-fg-3">{hourly ? 'Hourly' : 'Counts visit days'}</span>
                    </td>
                    {!isSidebarOpen && (
                      <td className="px-2 py-3.5 md:px-5 transition-all duration-200">
                        <Usage row={row} />
                      </td>
                    )}
                    {!isSidebarOpen && (
                      <td className="py-3.5 pl-1 pr-3 md:px-5 transition-all duration-200">
                        <div className="flex items-center justify-end gap-1.5">
                          {row.tab === 'pending' ? (
                            <Button
                              size="sm"
                              variant="primary"
                              icon={Check}
                              isPending={busy === row.key}
                              onPress={() => checkIn(row)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Check in ${name(row.customer)}`}
                              className="size-8 min-w-8 p-0 touch:size-11"
                            />
                          ) : row.entry.hourly && !row.entry.ended ? (
                            <Button
                              size="sm"
                              variant="danger-soft"
                              icon={LogOut}
                              onPress={() => setCheckingOut(row)}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={`Check out ${name(row.customer)}`}
                              className="size-8 min-w-8 p-0 touch:size-11"
                            />
                          ) : null}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <ResponsiveDialog
        isOpen={!!checkingOut}
        onOpenChange={(open) => !open && setCheckingOut(null)}
        title={checkingOut ? `Check out ${firstName(checkingOut.customer.name)}?` : 'Check out'}
        width={460}
        footer={
          <div className={actionsClass}>
            <Button onPress={() => setCheckingOut(null)}>Cancel</Button>
            <Button variant="danger-solid" icon={LogOut} isPending={actions.endSession.isPending} onPress={checkOut}>
              Check Out
            </Button>
          </div>
        }
      >
        {checkingOut ? (
          <p className="px-6 py-5 text-sm text-fg-2">
            Their {checkingOut.plan.title} ends now{checkoutLeft > 60_000 ? `, ${span(checkoutLeft)} early` : ''}. This can&apos;t be undone.
          </p>
        ) : null}
      </ResponsiveDialog>

      <ResponsiveDialog
        isOpen={!!shortened}
        onOpenChange={(open) => !open && setShortened(null)}
        title={shortened ? `Only ${span((shortened.access.grantedMinutes ?? 0) * 60_000)} before closing` : 'Shorter time'}
        width={480}
        footer={
          <div className={actionsClass}>
            <Button onPress={() => setShortened(null)}>Not now</Button>
            <Button variant="primary" icon={Check} isPending={busy === shortened?.row.key} onPress={checkInShortened}>
              Customer agrees, check in
            </Button>
          </div>
        }
      >
        {shortened ? (
          <p className="px-6 py-5 text-sm text-fg-2">
            {firstName(shortened.row.customer.name)}&apos;s {shortened.row.plan.title} would be cut by {span(shortBy * 60_000)} and end at{' '}
            {time(shortened.access.expiresAt)}. Unstarted passes don&apos;t expire, so they can come back another day.
          </p>
        ) : null}
      </ResponsiveDialog>
    </div>
  );
}
