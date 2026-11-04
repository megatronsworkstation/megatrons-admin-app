'use client';

import { useQueries, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Ban,
  CircleCheck,
  Copy,
  LogIn,
  MessageCircle,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  TriangleAlert,
  UserX,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { toast } from 'sonner';
import { EditCustomerDialog, ReasonDialog } from '@/components/customers/dialogs';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, type Tone } from '@/components/ui/chip';
import { DetailRow, DetailRows, EmptyState, Notice, SectionLabel, Skeleton, SkeletonRows } from '@/components/ui/misc';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api, type Schemas } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { day, dayTime, displayPhone, firstName, naira, wat } from '@/lib/format';
import { useActiveSessions, useCustomer, useCustomerPurchases, useCustomerSessions } from '@/lib/queries';
import { useAdminEvents } from '@/lib/realtime';
import { useCustomerParam, useSellParam } from '@/lib/ui-state';
import { cn } from '@/lib/utils';

type Customer = Schemas['AdminUser'] & {
  sessionsCount?: number;
  totalSpendKobo?: number;
  lastVisitAt?: string | null;
};
type Session = Schemas['AdminSession'];
type Purchase = Schemas['AdminPurchase'];
type CheckIn = Schemas['CheckIn'];

const TABS = ['sessions', 'payments'] as const;

function visitsIn(s: Session) {
  if (s.progress.kind === 'HOURLY' || s.progress.kind === 'SINGLE_DAY') return 1;
  return s.progress.daysUsed ?? 0;
}

const SESSION_TONE: Record<Session['effectiveStatus'], Tone> = { ACTIVE: 'success', EXPIRED: 'neutral', TERMINATED: 'danger' };
const SESSION_LABEL: Record<Session['effectiveStatus'], string> = { ACTIVE: 'Active', EXPIRED: 'Finished', TERMINATED: 'Ended early' };

const PURCHASE_CHIP: Record<Purchase['status'], { label: string; tone: Tone }> = {
  AWAITING_RECEIPT: { label: 'Waiting for receipt', tone: 'warning' },
  PENDING_VERIFICATION: { label: 'Receipt to review', tone: 'accent' },
  VERIFIED: { label: 'Verified', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <IconButton
      icon={Copy}
      label={`Copy ${label.toLowerCase()}`}
      size="sm"
      onPress={async () => {
        await navigator.clipboard.writeText(value);
        toast(`${label} copied`, { duration: 1500 });
      }}
    />
  );
}

function Stat({ label, value, loading }: { label: string; value: string; loading?: boolean }) {
  return (
    <div className="min-w-0 flex-1 rounded-xl bg-surface-2 p-3">
      <p className="text-xs text-fg-3">{label}</p>
      {loading ? <Skeleton className="mt-1.5 h-5 w-16" /> : <p className="mt-0.5 truncate font-display text-lg font-semibold">{value}</p>}
    </div>
  );
}

function ManagerActions({ customer }: { customer: Customer }) {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ predicate: (q) => String(q.queryKey[1]).startsWith('/v1/admin/') });
  const suspend = $api.useMutation('post', '/v1/admin/users/{id}/suspend', { onSettled: refresh });
  const reactivate = $api.useMutation('post', '/v1/admin/users/{id}/reactivate', { onSettled: refresh });
  const deactivate = $api.useMutation('post', '/v1/admin/users/{id}/deactivate', { onSettled: refresh });
  const [dialog, setDialog] = useState<'suspend' | 'reactivate' | 'deactivate' | null>(null);
  const name = firstName(customer.name);

  const run = async (
    mutation: typeof suspend,
    reason: string,
    done: string,
    failed: string,
  ) => {
    try {
      await mutation.mutateAsync({ params: { path: { id: customer.id } }, body: { reason } });
      notifyDone(done);
      setDialog(null);
    } catch (e) {
      notifyError(failed, e as never);
    }
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-2">
        {customer.status === 'ACTIVE' ? (
          <Button variant="danger-soft" size="sm" icon={Ban} onPress={() => setDialog('suspend')} className="flex-1">
            Suspend account…
          </Button>
        ) : null}
        {customer.status === 'SUSPENDED' || customer.status === 'DEACTIVATED' ? (
          <Button size="sm" icon={RotateCcw} onPress={() => setDialog('reactivate')} className="flex-1">
            Reactivate…
          </Button>
        ) : null}
        {customer.status !== 'DEACTIVATED' ? (
          <Button variant="ghost" size="sm" icon={UserX} onPress={() => setDialog('deactivate')} className="flex-1">
            Deactivate…
          </Button>
        ) : null}
      </div>
      <ReasonDialog
        isOpen={dialog === 'suspend'}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Suspend ${name}'s account?`}
        description="They can't sign in, buy or check in until a manager reactivates them."
        label="Why?"
        placeholder="e.g. Repeated payment disputes"
        confirmLabel="Suspend"
        icon={Ban}
        danger
        pending={suspend.isPending}
        onConfirm={(reason) => run(suspend, reason, `${name}'s account is suspended`, "Couldn't suspend the account")}
      />
      <ReasonDialog
        isOpen={dialog === 'reactivate'}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Reactivate ${name}'s account?`}
        description="They can sign in, buy and check in again."
        label="Why?"
        placeholder="e.g. Dispute resolved with the manager"
        confirmLabel="Reactivate"
        icon={RotateCcw}
        pending={reactivate.isPending}
        onConfirm={(reason) => run(reactivate, reason, `${name}'s account is active again`, "Couldn't reactivate the account")}
      />
      <ReasonDialog
        isOpen={dialog === 'deactivate'}
        onOpenChange={(o) => !o && setDialog(null)}
        title={`Deactivate ${name}'s account?`}
        description="Use this when someone asks to close their account. They can't sign in afterwards."
        label="Why?"
        placeholder="e.g. Customer asked to close their account"
        confirmLabel="Deactivate"
        icon={UserX}
        danger
        pending={deactivate.isPending}
        onConfirm={(reason) => run(deactivate, reason, `${name}'s account is deactivated`, "Couldn't deactivate the account")}
      />
    </div>
  );
}

function PassRow({ s }: { s: Session }) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{s.plan.title}</p>
        <p className="truncate text-xs text-fg-3">
          Started {dayTime(s.startedAt)} · {s.progress.displayText}
        </p>
        {s.terminationReason ? <p className="mt-0.5 truncate text-xs text-fg-2">“{s.terminationReason}”</p> : null}
      </div>
      <Chip tone={SESSION_TONE[s.effectiveStatus]}>{SESSION_LABEL[s.effectiveStatus]}</Chip>
    </div>
  );
}

function PurchaseRow({ p }: { p: Purchase }) {
  const chip = PURCHASE_CHIP[p.status];
  return (
    <div className="flex items-center gap-3 px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">
          {p.plan.title} · {naira(p.expectedAmountKobo)}
        </p>
        <p className="truncate text-xs text-fg-3">
          <span className="font-mono">{p.paymentReference}</span> · bought {dayTime(p.createdAt)}
          {p.reviewedAt ? ` · reviewed ${dayTime(p.reviewedAt)}` : ''}
        </p>
        {p.status === 'REJECTED' && p.rejectionReason ? <p className="mt-0.5 text-xs text-danger">“{p.rejectionReason}”</p> : null}
      </div>
      <Chip tone={chip.tone}>{chip.label}</Chip>
    </div>
  );
}

function ListCard({ children }: { children: React.ReactNode }) {
  return <div className="divide-y divide-line overflow-hidden rounded-[14px] border border-line bg-surface">{children}</div>;
}

const tabClass = cn(
  'flex h-9 cursor-default items-center rounded-lg px-3 text-sm font-medium text-fg-3 outline-none transition-colors touch:h-11',
  'data-hovered:text-fg data-selected:bg-surface-3 data-selected:font-semibold data-selected:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent',
);

export function CustomerProfilePanel({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const router = useRouter();
  const [, setDeskCustomer] = useCustomerParam();
  const [, setSell] = useSellParam();
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('sessions'));
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const customer = useCustomer(customerId);
  const purchases = useCustomerPurchases(customerId);
  const sessions = useCustomerSessions(customerId);
  const active = useActiveSessions(customerId);

  // Close on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Live admin events for real-time sync
  useAdminEvents((e) => {
    const id = (e.payload.userId ?? e.payload.customerId) as string | undefined;
    if (id !== customerId) return;
    if (e.type === 'CHECK_IN_RECORDED' || e.type === 'SESSION_STARTED') setNotice('Someone just checked them in. This panel has updated.');
    else if (e.type === 'PURCHASE_VERIFIED') setNotice('Someone just verified their payment. This panel has updated.');
    else if (e.type === 'RECEIPT_REPLACED') setNotice('They just sent a new receipt.');
  });

  const allSessions = useMemo(() => {
    const map = new Map<string, Session>();
    for (const s of [...(active.data?.items ?? []), ...(sessions.data?.items ?? [])]) if (!map.has(s.id)) map.set(s.id, s);
    return [...map.values()].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }, [active.data, sessions.data]);

  const verifiedSpend = (purchases.data?.items ?? []).filter((p) => p.status === 'VERIFIED').reduce((sum, p) => sum + p.expectedAmountKobo, 0);
  const moreSessions = !!sessions.data?.nextCursor;
  const morePurchases = !!purchases.data?.nextCursor;
  const current = allSessions.find((s) => s.effectiveStatus === 'ACTIVE');

  const c = customer.data as Customer | undefined;
  const name = c ? (c.name ?? c.email) : '';
  const whatsapp = c?.phone ? `https://wa.me/${c.phone.replace(/\D/g, '').replace(/^0/, '234')}` : null;

  const firstSession = allSessions.length > 0 ? allSessions[allSessions.length - 1] : null;
  const lastSession = allSessions.length > 0 ? allSessions[0] : null;

  const firstSessionDateStr = firstSession
    ? format(wat(firstSession.startedAt), 'dd MMMM yy')
    : c
      ? format(wat(c.createdAt), 'dd MMMM yy')
      : '—';
  const visitCountStr = `${allSessions.length} ${allSessions.length === 1 ? 'session' : 'sessions'}`;
  const lastSessionDateStr = lastSession
    ? format(wat(lastSession.startedAt), 'dd MMMM yy')
    : '—';

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col outline-none">
      {/* Header */}
      <header className="relative bg-surface">
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          {/* Left & Center: Stacks on same row and height */}
          <div className="flex items-stretch gap-3.5 min-w-0 flex-1">
            {/* Stack 1: Back Arrow button above Avatar */}
            <div className="flex flex-col items-center justify-between shrink-0">
              <IconButton
                icon={ArrowLeft}
                label="Close customer profile"
                size="sm"
                onPress={onClose}
                className="-ml-1 size-7 text-fg-3 hover:text-fg"
              />
              <Avatar name={name} size="lg" highlight />
            </div>

            {/* Stack 2: Name, Phone Number, then Email */}
            <div className="flex flex-col justify-center min-w-0 flex-1 py-0.5">
              {c ? (
                <>
                  <h2 className="truncate font-display text-[17px] font-semibold text-fg leading-tight">
                    {name}
                  </h2>
                  <p className="truncate text-xs text-fg-2 mt-1">
                    {c.phone ? displayPhone(c.phone) : 'No phone'}
                  </p>
                  <p className="truncate text-xs text-fg-3 mt-0.5">
                    {c.email}
                  </p>
                </>
              ) : (
                <div className="space-y-1.5">
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-44" />
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Total spent (~28% of horizontal space) */}
          <div className="w-[28%] min-w-[100px] flex flex-col items-end justify-center self-stretch text-right shrink-0">
            <span className="font-mono font-bold tracking-tight tabular-nums leading-none text-2xl sm:text-[24px] text-fg">
              {naira(verifiedSpend)}
            </span>
            <span className="text-[11px] font-semibold text-fg-3 uppercase tracking-wider mt-1">
              spent
            </span>
          </div>
        </div>

        {/* Regular divider (no progress bar) */}
        <div className="h-px w-full bg-line" />

        {/* Section just after divider: Date joined - first session (DD MMMM YY), visit count (sessions had), last visit - last session (DD MMMM YY) */}
        <div className="flex items-center justify-between px-5 py-2 text-xs border-b border-line bg-surface-2/30">
          <span className="font-mono text-[11px] text-fg-2 shrink-0">
            {firstSessionDateStr}
          </span>
          <span className="font-medium text-xs text-fg truncate px-2 text-center flex-1">
            {visitCountStr}
          </span>
          <span className="font-mono text-[11px] text-fg-2 shrink-0">
            {lastSessionDateStr}
          </span>
        </div>
      </header>

      {notice ? (
        <div className="px-5 pt-3">
          <Notice tone="info" icon={RotateCcw} title={notice} action={<IconButton icon={X} label="Dismiss" size="sm" onPress={() => setNotice(null)} />} />
        </div>
      ) : null}

      {/* Body: Action Buttons, then Tabs */}
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Action buttons immediately after divider row */}
        {c ? (
          <div className="flex items-center gap-2 p-5 pb-3">
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onPress={() => setSell(true)}
              className="flex-1"
            >
              + Sell pass
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={Pencil}
              onPress={() => setEditing(true)}
              className="flex-1"
            >
              Edit
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={MessageCircle}
              isDisabled={!c.phone}
              onPress={() => {
                if (whatsapp) window.open(whatsapp, '_blank', 'noopener');
              }}
              className="flex-1"
            >
              Message
            </Button>
          </div>
        ) : null}

        {/* Tabs: Switch between Sessions and Payments */}
        {customer.isError ? (
          <div className="p-6">
            <Notice tone="danger" icon={TriangleAlert} title="Couldn't load customer details">
              {describeError(customer.error)}
            </Notice>
          </div>
        ) : (
          <Tabs
            selectedKey={tab}
            onSelectionChange={(k) => setTab(k === 'sessions' ? null : (String(k) as (typeof TABS)[number]))}
            className="flex min-h-0 flex-1 flex-col"
          >
            <div className="border-b border-line px-5">
              <TabList aria-label="Customer sections" className="flex gap-1 pb-2">
                <Tab id="sessions" className={tabClass}>Sessions</Tab>
                <Tab id="payments" className={tabClass}>Payments</Tab>
              </TabList>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 overscroll-contain">
              <TabPanel id="sessions" className="space-y-3 outline-none">
                {sessions.isPending || active.isPending ? (
                  <ListCard><SkeletonRows rows={3} /></ListCard>
                ) : allSessions.length ? (
                  <div className="space-y-3">
                    <ListCard>
                      {allSessions.map((s) => (
                        <PassRow key={s.id} s={s} />
                      ))}
                    </ListCard>
                    {moreSessions ? <p className="text-xs text-fg-3">Showing the {allSessions.length} most recent passes.</p> : null}
                  </div>
                ) : (
                  <ListCard>
                    <EmptyState icon={LogIn} title="No sessions yet">Passes appear here once they check in.</EmptyState>
                  </ListCard>
                )}
              </TabPanel>

              <TabPanel id="payments" className="space-y-3 outline-none">
                {purchases.isPending ? (
                  <ListCard><SkeletonRows rows={3} /></ListCard>
                ) : purchases.data?.items.length ? (
                  <div className="space-y-3">
                    <ListCard>
                      {purchases.data.items.map((p) => (
                        <PurchaseRow key={p.id} p={p} />
                      ))}
                    </ListCard>
                    {morePurchases ? <p className="text-xs text-fg-3">Showing the {purchases.data.items.length} most recent orders.</p> : null}
                  </div>
                ) : (
                  <ListCard>
                    <EmptyState icon={Receipt} title="No payments yet">Orders from the app and the desk appear here.</EmptyState>
                  </ListCard>
                )}
              </TabPanel>
            </div>
          </Tabs>
        )}
      </div>

      {/* Footer: Manager actions pinned at bottom */}
      {c ? (
        <footer className="border-t border-line bg-surface p-4 shrink-0">
          <ManagerActions customer={c} />
        </footer>
      ) : null}

      {c && editing ? <EditCustomerDialog customer={c} isOpen onOpenChange={setEditing} /> : null}
    </div>
  );
}

export { CustomerProfilePanel as CustomerSidebar };
