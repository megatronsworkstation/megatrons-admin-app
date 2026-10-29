'use client';

import { useQueries, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  Ban,
  CircleCheck,
  Copy,
  LayoutPanelLeft,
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

const TABS = ['overview', 'passes', 'visits', 'payments'] as const;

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
    <div className="space-y-2">
      <SectionLabel>Manager actions</SectionLabel>
      <div className="flex flex-wrap gap-2">
        {customer.status === 'ACTIVE' ? (
          <Button variant="danger-soft" size="sm" icon={Ban} onPress={() => setDialog('suspend')}>
            Suspend account…
          </Button>
        ) : null}
        {customer.status === 'SUSPENDED' || customer.status === 'DEACTIVATED' ? (
          <Button size="sm" icon={RotateCcw} onPress={() => setDialog('reactivate')}>
            Reactivate…
          </Button>
        ) : null}
        {customer.status !== 'DEACTIVATED' ? (
          <Button variant="ghost" size="sm" icon={UserX} onPress={() => setDialog('deactivate')}>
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
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('overview'));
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

  const details = useQueries({
    queries: allSessions.slice(0, 10).map((s) => $api.queryOptions('get', '/v1/admin/sessions/{id}', { params: { path: { id: s.id } } })),
  });
  const detailsLoading = details.some((d) => d.isPending);
  const visits = useMemo(() => {
    const list: (CheckIn & { plan: string })[] = [];
    for (const d of details) for (const c of d.data?.checkIns ?? []) list.push({ ...c, plan: d.data!.plan.title });
    return list.sort((a, b) => new Date(b.checkedInAt).getTime() - new Date(a.checkedInAt).getTime());
  }, [details]);

  const verifiedSpend = (purchases.data?.items ?? []).filter((p) => p.status === 'VERIFIED').reduce((sum, p) => sum + p.expectedAmountKobo, 0);
  const visitCount = allSessions.reduce((n, s) => n + visitsIn(s), 0);
  const moreSessions = !!sessions.data?.nextCursor;
  const morePurchases = !!purchases.data?.nextCursor;
  const current = allSessions.find((s) => s.effectiveStatus === 'ACTIVE');

  const c = customer.data as Customer | undefined;
  const name = c ? (c.name ?? c.email) : '';
  const whatsapp = c?.phone ? `https://wa.me/${c.phone.replace(/\D/g, '').replace(/^0/, '234')}` : null;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col outline-none">
      {/* Header */}
      <header className="border-b border-line px-5 py-3.5">
        {/* Top action row: Cancel / close button on the right */}
        <div className="flex items-center justify-end gap-2 pb-1.5">
          {c ? (
            <Button size="sm" variant="ghost" icon={Pencil} onPress={() => setEditing(true)}>
              Edit
            </Button>
          ) : null}
          <IconButton icon={X} label="Close customer profile" onPress={onClose} />
        </div>

        {/* Customer details row directly below */}
        <div className="flex items-center gap-3 pt-0.5">
          <Avatar name={name} size="md" highlight className="size-12 shrink-0 text-base" />
          <div className="min-w-0 flex-1">
            {c ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-display text-[20px] font-semibold tracking-tight">{name}</h2>
                  {c.status !== 'ACTIVE' ? (
                    <Chip tone="danger">{c.status === 'SUSPENDED' ? 'Suspended' : 'Deactivated'}</Chip>
                  ) : current ? (
                    <Chip tone="success">Pass active</Chip>
                  ) : null}
                </div>
                <p className="truncate text-xs text-fg-3">
                  {displayPhone(c.phone)} · {c.email}
                </p>
                <p className="mt-0.5 text-[11px] text-fg-3">
                  Customer since {format(wat(c.createdAt), 'MMMM yyyy')}
                </p>
              </>
            ) : (
              <>
                <Skeleton className="h-6 w-44" />
                <Skeleton className="mt-1.5 h-3.5 w-60" />
              </>
            )}
          </div>
        </div>
      </header>

      {notice ? (
        <div className="px-5 pt-3">
          <Notice tone="info" icon={RotateCcw} title={notice} action={<IconButton icon={X} label="Dismiss" size="sm" onPress={() => setNotice(null)} />} />
        </div>
      ) : null}

      {customer.isError ? (
        <div className="p-6">
          <Notice tone="danger" icon={TriangleAlert} title="Couldn't load customer details">
            {describeError(customer.error)}
          </Notice>
        </div>
      ) : (
        <Tabs
          selectedKey={tab}
          onSelectionChange={(k) => setTab(k === 'overview' ? null : (String(k) as (typeof TABS)[number]))}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="border-b border-line px-5 pt-2">
            <TabList aria-label="Customer sections" className="flex gap-1 overflow-x-auto pb-2">
              <Tab id="overview" className={tabClass}>Overview</Tab>
              <Tab id="passes" className={tabClass}>Passes</Tab>
              <Tab id="visits" className={tabClass}>Visits</Tab>
              <Tab id="payments" className={tabClass}>Payments</Tab>
            </TabList>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 overscroll-contain">
            <TabPanel id="overview" className="space-y-5 outline-none">
              <div className="flex gap-2.5">
                <Stat label={moreSessions ? 'Visits (recent)' : 'Visits'} value={String(visitCount)} loading={sessions.isPending || active.isPending} />
                <Stat label={morePurchases ? 'Spent (recent)' : 'Spent'} value={naira(verifiedSpend)} loading={purchases.isPending} />
                <Stat label="Last visit" value={visits[0] ? day(visits[0].checkedInAt) : (c?.lastVisitAt ? day(c.lastVisitAt) : '—')} loading={detailsLoading && allSessions.length > 0} />
              </div>

              {current ? (
                <Notice tone="success" icon={CircleCheck} title={`${current.plan.title} · ${current.progress.displayText}`}>
                  Started {dayTime(current.startedAt)}.
                  {current.progress.attendingToday ? ' In today.' : ''}
                </Notice>
              ) : null}

              {c ? (
                <div className="space-y-2">
                  <SectionLabel>Contact</SectionLabel>
                  <DetailRows>
                    <DetailRow label="Phone" action={c.phone ? <CopyButton value={c.phone} label="Phone" /> : undefined}>
                      {displayPhone(c.phone)}
                    </DetailRow>
                    <DetailRow label="Email" action={<CopyButton value={c.email} label="Email" />}>
                      {c.email}
                      {c.emailVerifiedAt ? null : <span className="text-fg-3"> · not verified</span>}
                    </DetailRow>
                    {c.pendingEmailChange ? <DetailRow label="Changing to">{c.pendingEmailChange}</DetailRow> : null}
                    {c.status !== 'ACTIVE' && c.suspensionReason ? <DetailRow label="Reason">“{c.suspensionReason}”</DetailRow> : null}
                  </DetailRows>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button size="sm" variant="primary" icon={Plus} onPress={() => setSell(true)}>
                      Sell a pass
                    </Button>
                    {whatsapp ? (
                      <Button size="sm" icon={MessageCircle} onPress={() => window.open(whatsapp, '_blank', 'noopener')}>
                        WhatsApp
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      icon={LayoutPanelLeft}
                      onPress={() => {
                        router.push('/desk');
                        setDeskCustomer(customerId);
                      }}
                    >
                      Open desk view
                    </Button>
                  </div>
                </div>
              ) : (
                <Skeleton className="h-28 w-full" />
              )}

              <div className="space-y-2">
                <SectionLabel>Recent visits</SectionLabel>
                {detailsLoading && allSessions.length ? (
                  <Skeleton className="h-24 w-full" />
                ) : visits.length ? (
                  <ol className="divide-y divide-line rounded-[14px] border border-line bg-surface px-3">
                    {visits.slice(0, 5).map((v) => (
                      <li key={v.id} className="flex items-center gap-2.5 py-2">
                        <span className="size-1.5 rounded-full bg-fg-3" />
                        <span className="w-36 text-[13px] font-medium">{dayTime(v.checkedInAt)}</span>
                        <span className="min-w-0 flex-1 truncate text-[13px] text-fg-2">{v.plan}</span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-[13px] text-fg-3">No visits yet.</p>
                )}
              </div>

              {c ? <ManagerActions customer={c} /> : null}
            </TabPanel>

            <TabPanel id="passes" className="space-y-3 outline-none">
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
                  <EmptyState icon={LogIn} title="No passes started yet">Passes appear here once they check in for the first time.</EmptyState>
                </ListCard>
              )}
            </TabPanel>

            <TabPanel id="visits" className="space-y-3 outline-none">
              {detailsLoading && allSessions.length ? (
                <ListCard><SkeletonRows rows={4} /></ListCard>
              ) : visits.length ? (
                <div className="space-y-3">
                  <ListCard>
                    {visits.map((v) => (
                      <div key={v.id} className="flex items-center gap-3 px-3.5 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">{dayTime(v.checkedInAt)}</p>
                          <p className="truncate text-xs text-fg-3">{v.plan}</p>
                        </div>
                      </div>
                    ))}
                  </ListCard>
                  {allSessions.length > 10 ? <p className="text-xs text-fg-3">Visits from the 10 most recent passes.</p> : null}
                </div>
              ) : (
                <ListCard>
                  <EmptyState icon={LogIn} title="No visits yet">Every check-in is listed here.</EmptyState>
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

      {c && editing ? <EditCustomerDialog customer={c} isOpen onOpenChange={setEditing} /> : null}
    </div>
  );
}

export { CustomerProfilePanel as CustomerSidebar };
