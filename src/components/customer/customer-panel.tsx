'use client';

import {
  ArrowLeft,
  Ban,
  Check,
  CircleCheck,
  CircleSlash,
  CircleX,
  Clock4,
  CreditCard,
  Flag,
  Info,
  Layers,
  LogIn,
  LogOut,
  MessageCircle,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Sparkles,
  TriangleAlert,
  UserRound,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { useMemo, useState } from 'react';
import { actionsClass } from '@/components/ui/actions';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmCheckbox } from '@/components/ui/checkbox';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/field';
import { DetailRow, DetailRows, Notice, Progress, SectionLabel, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { PaymentReview } from '@/components/payments/payment-review';
import { notifyDone, notifyError, useStaffActions } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { derivePanel, stateLabel, type PanelModel } from '@/lib/customer-state';
import { dayTime, displayPhone, firstName, maskPhone, naira, span, time, wat } from '@/lib/format';
import {
  useActiveSessions,
  useCheckInDetails,
  useCustomer,
  useCustomerPurchases,
  useCustomerSessions,
  type Customer,
  type Purchase,
  type Session,
} from '@/lib/queries';
import { useAdminEvents } from '@/lib/realtime';
import { useSellParam } from '@/lib/ui-state';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

const CUSTOMER_APP_URL = process.env.NEXT_PUBLIC_CUSTOMER_APP_URL;

function whatsapp(phone: string | null | undefined, text: string) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '').replace(/^0/, '234');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function formatHoursMinutes(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function DayProgress({ session, title }: { session: Session; title: string }) {
  const { daysUsed, daysTotal, daysRemaining } = session.progress;
  return (
    <div className="space-y-2">
      <div className="flex items-end justify-between gap-3">
        <p className="font-display text-base font-semibold">{title}</p>
        <p className="text-[13px] text-fg-2">{daysRemaining ?? 0} left</p>
      </div>
      <Progress value={daysUsed ?? 0} max={daysTotal ?? 1} />
    </div>
  );
}

/** Ends a pass early. Rare and destructive, so it asks for a reason. */
function EndSessionDialog({ session, customer, isOpen, onOpenChange }: { session: Session; customer: Customer; isOpen: boolean; onOpenChange: (o: boolean) => void }) {
  const [reason, setReason] = useState('');
  const { endSession } = useStaffActions();
  const name = firstName(customer.name);
  const multiDay = session.progress.kind !== 'HOURLY';
  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={multiDay ? `End ${name}'s ${session.plan.title}?` : `End ${name}'s session now?`}
      description={multiDay ? `${session.progress.daysRemaining ?? 0} unused days will be lost. This can't be undone.` : "Their remaining time is lost. This can't be undone."}
      width={520}
      footer={
        <div className={actionsClass}>
          <Button onPress={() => onOpenChange(false)}>Keep it running</Button>
          <Button
            variant="danger-solid"
            icon={CircleSlash}
            isDisabled={reason.trim().length < 3}
            isPending={endSession.isPending}
            onPress={async () => {
              try {
                await endSession.mutateAsync({ params: { path: { id: session.id } }, body: { reason: reason.trim() } });
                notifyDone(`${name}'s pass has ended`);
                onOpenChange(false);
              } catch (e) {
                notifyError("Couldn't end the pass", e as never);
              }
            }}
          >
            End pass
          </Button>
        </div>
      }
    >
      <div className="px-6 py-5">
        <TextField label="Why? (saved with the pass)" value={reason} onChange={setReason} placeholder="e.g. Customer asked to cancel" autoFocus isRequired />
      </div>
    </ResponsiveDialog>
  );
}

function ReactivateButton({ customer }: { customer: Customer }) {
  const { reactivate } = useStaffActions();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  return (
    <>
      <Button variant="primary" icon={RotateCcw} onPress={() => setOpen(true)}>
        Reactivate…
      </Button>
      <ResponsiveDialog
        isOpen={open}
        onOpenChange={setOpen}
        title={`Reactivate ${firstName(customer.name)}'s account?`}
        description="They can sign in, buy and check in again."
        width={520}
        footer={
          <div className={actionsClass}>
            <Button onPress={() => setOpen(false)}>Cancel</Button>
            <Button
              variant="primary"
              icon={RotateCcw}
              isDisabled={reason.trim().length < 3}
              isPending={reactivate.isPending}
              onPress={async () => {
                try {
                  await reactivate.mutateAsync({ params: { path: { id: customer.id } }, body: { reason: reason.trim() } });
                  notifyDone(`${firstName(customer.name)}'s account is active again`);
                  setOpen(false);
                } catch (e) {
                  notifyError("Couldn't reactivate the account", e as never);
                }
              }}
            >
              Reactivate
            </Button>
          </div>
        }
      >
        <div className="px-6 py-5">
          <TextField label="Why? (saved with the account)" value={reason} onChange={setReason} placeholder="e.g. Dispute resolved with the manager" autoFocus isRequired />
        </div>
      </ResponsiveDialog>
    </>
  );
}

/** The customer's current state and what staff can do next. `children` (their activity) scrolls with it. */
function StateBody({ model, customer, children }: { model: PanelModel; customer: Customer; children?: React.ReactNode }) {
  const { state } = model;
  const [, setSell] = useSellParam();
  const todayCheckIns = $api.useQuery('get', '/v1/admin/check-ins/today', { params: { query: { userId: customer.id, limit: 5 } } }).data?.items ?? [];

  const sellAction = (label = 'Sell a pass') => (
    <Button variant="primary" icon={Plus} onPress={() => setSell(true)}>
      {label}
    </Button>
  );

  let body: React.ReactNode = null;

  switch (state.kind) {
    case 'receipt-waiting':
      return <PaymentReview key={state.order.key} order={state.order} context="desk" />;
    case 'ready':
      return (
        <div className="space-y-4">
          {state.purchases.length > 1 ? (
            <div className="divide-y divide-line rounded-xl border border-line m-5 mb-0">
              {state.purchases.map((p, i) => (
                <div key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{p.plan.title}</p>
                    <p className="text-xs text-fg-3">Paid {dayTime(p.reviewedAt ?? p.createdAt)}</p>
                  </div>
                  {i === 0 ? <Chip tone="info" icon={LogIn}>Starts first</Chip> : <Chip icon={Clock4}>Queued</Chip>}
                </div>
              ))}
            </div>
          ) : null}
          {children}
        </div>
      );
    case 'suspended':
      body = (
        <>
          <Notice tone="danger" icon={Ban} title={customer.status === 'DEACTIVATED' ? 'Account deactivated' : 'Account suspended'}>
            {customer.suspendedAt ? `Since ${dayTime(customer.suspendedAt)}. ` : ''}
            {customer.suspensionReason ? `“${customer.suspensionReason}”` : null}
          </Notice>
          <p className="text-xs text-fg-3">Nobody can check in or sell to this account until it&apos;s reactivated.</p>
          {customer.status === 'SUSPENDED' ? <div className="pt-2"><ReactivateButton customer={customer} /></div> : null}
        </>
      );
      break;
    case 'hourly-running': {
      body = null;
      break;
    }
    case 'in-today':
      body = (
        <>
          <Notice tone="success" icon={CircleCheck} title={todayCheckIns[0] ? `Checked in at ${time(todayCheckIns[0].checkedInAt)}` : 'Already checked in today'}>
            Nothing to do. Coming back in doesn&apos;t use another day.
          </Notice>
          <DayProgress session={state.session} title={state.session.progress.displayText} />
        </>
      );
      break;
    case 'visit-due': {
      const { daysUsed = 0, daysTotal = 0 } = state.session.progress;
      body = (
        <>
          <DayProgress session={state.session} title={`Today will be day ${(daysUsed ?? 0) + 1} of ${daysTotal}`} />
          {state.lastDay ? (
            <Notice tone="info" icon={Flag} title="This is their last day">
              The pass ends at closing tonight. Offer the next pass before they leave.
            </Notice>
          ) : null}
        </>
      );
      break;
    }
    case 'awaiting-receipt': {
      const pi = state.purchase.paymentInstructions;
      body = (
        <>
          <p className="text-[13px] text-fg-2">
            Bought {state.purchase.plan.title} {dayTime(state.purchase.createdAt).toLowerCase()} but hasn&apos;t sent a receipt. Read these out if they still need to pay:
          </p>
          <DetailRows>
            <DetailRow label="Pay to">{pi.bankName} · {pi.accountNumber}</DetailRow>
            <DetailRow label="Account name">{pi.accountName}</DetailRow>
            <DetailRow label="Amount">{naira(pi.amountKobo)}</DetailRow>
            <DetailRow label="Reference" mono>{pi.paymentReference}</DetailRow>
          </DetailRows>
          <Notice tone="info" icon={Smartphone} title="Paid already?">
            Ask them to upload the receipt in the app. It appears here as soon as they send it.
          </Notice>
          <div className="pt-2">
            <Button icon={CreditCard} onPress={() => setSell(true)}>
              Sell for cash instead
            </Button>
          </div>
        </>
      );
      break;
    }
    case 'hourly-ended':
      body = null;
      break;
    case 'pass-finished':
      body = null;
      break;
    case 'ended-by-staff':
      body = null;
      break;
    case 'rejected':
      body = (
        <>
          <Notice tone="danger" icon={CircleX} title="Payment rejected">
            {state.purchase.rejectionReason ? `“${state.purchase.rejectionReason}”. ` : ''}
            {state.purchase.reviewedAt ? `${dayTime(state.purchase.reviewedAt)}.` : ''}
          </Notice>
          <p className="text-xs text-fg-3">
            They can send a new receipt for this order from the customer app. It comes back to Payments as Pending Review.
          </p>
        </>
      );
      break;
    case 'no-pass':
      body = null;
      break;
      break;
  }

  return (
    <div className="space-y-4">
      {body ? <div className="space-y-4 px-5 pt-3 pb-2">{body}</div> : null}
      {model.queued.length ? (
        <div className="space-y-2 px-5">
          <SectionLabel>Waiting to start</SectionLabel>
          <div className="divide-y divide-line rounded-xl border border-line">
            {model.queued.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                <Layers className="size-4 text-fg-3" aria-hidden />
                <p className="flex-1 text-sm">{p.plan.title}</p>
                <Chip icon={Clock4}>Queued</Chip>
              </div>
            ))}
          </div>
          <p className="text-xs text-fg-3">Passes start one at a time, after the current one ends.</p>
        </div>
      ) : null}
      {model.pendingOrders.length ? (
        <div className="px-5">
          <Notice tone="accent" icon={Receipt} title={`Payment to review · ${naira(model.pendingOrders[0].totalKobo)}`}>
            {model.pendingOrders[0].purchases.map((p) => p.plan.title).join(', ')}. Review it in Payments.
          </Notice>
        </div>
      ) : null}
      {children}
    </div>
  );
}

interface Event {
  at: string;
  text: string;
  icon: typeof Receipt;
  tone?: string;
}

function Activity({
  purchases,
  sessions,
  isExpired,
  expiredAt,
}: {
  purchases: Purchase[];
  sessions: Session[];
  isExpired?: boolean;
  expiredAt?: string | null;
}) {
  const events = useMemo(() => {
    const list: Event[] = [];
    for (const p of purchases) {
      list.push({ at: p.createdAt, text: `Bought ${p.plan.title} · ${naira(p.expectedAmountKobo)}`, icon: ShoppingBag });
      if (p.submittedAt) list.push({ at: p.submittedAt, text: `Sent a receipt for ${p.paymentReference}`, icon: Receipt, tone: 'text-accent-fg' });
      if (p.reviewedAt && p.status === 'VERIFIED') list.push({ at: p.reviewedAt, text: 'Payment verified', icon: CircleCheck, tone: 'text-success' });
      if (p.reviewedAt && p.status === 'REJECTED') list.push({ at: p.reviewedAt, text: `Payment rejected${p.rejectionReason ? `: ${p.rejectionReason}` : ''}`, icon: CircleX, tone: 'text-danger' });
    }
    for (const s of sessions) {
      list.push({ at: s.startedAt, text: `Started ${s.plan.title}`, icon: LogIn });
      if (s.terminatedAt) list.push({ at: s.terminatedAt, text: `${s.plan.title} ended by staff`, icon: CircleSlash });
      else if (s.effectiveStatus === 'EXPIRED' && s.expiresAt) list.push({ at: s.expiresAt, text: `${s.plan.title} finished`, icon: Flag });
    }
    return list.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 6);
  }, [purchases, sessions]);

  if (!events.length && !isExpired) return null;
  return (
    <div className="space-y-2 px-5 pb-6">
      <SectionLabel>Activity</SectionLabel>
      <ol className="space-y-1">
        {events.map((e, i) => (
          <li key={i} className="flex items-center gap-3 py-1.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2">
              <e.icon className={`size-3.5 ${e.tone ?? 'text-fg-3'}`} aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm">{e.text}</span>
            <span className="shrink-0 text-xs text-fg-3">{dayTime(e.at)}</span>
          </li>
        ))}
        {isExpired ? (
          <li className="flex items-center gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-danger font-medium mt-2 shadow-sm">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-danger/20 text-danger">
              <Clock4 className="size-3.5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm font-semibold">Session has expired</span>
            {expiredAt ? <span className="shrink-0 text-xs text-danger/80">{dayTime(expiredAt)}</span> : null}
          </li>
        ) : null}
      </ol>
    </div>
  );
}

/** One search opens this panel. It works out the customer's situation and offers one main action. */
export function CustomerPanel({ customerId, onClose }: { customerId: string; onClose: () => void }) {
  const router = useRouter();
  const customer = useCustomer(customerId);
  const purchases = useCustomerPurchases(customerId);
  const active = useActiveSessions(customerId);
  const recent = useCustomerSessions(customerId);
  const { checkIn, recordVisit } = useStaffActions();
  const [, setSell] = useSellParam();
  const [notice, setNotice] = useState<string | null>(null);
  const [ending, setEnding] = useState<Session | null>(null);
  const [agreeShortened, setAgreeShortened] = useState(false);
  const now = useNow(5000);

  // Another staff member acted on this customer: say so instead of surprising them.
  useAdminEvents((e) => {
    const id = (e.payload.userId ?? e.payload.customerId) as string | undefined;
    if (id !== customerId) return;
    if (e.type === 'CHECK_IN_RECORDED' || e.type === 'SESSION_STARTED') setNotice('Someone just checked them in. This panel has updated.');
    else if (e.type === 'PURCHASE_VERIFIED') setNotice('Someone just verified their payment. This panel has updated.');
    else if (e.type === 'RECEIPT_REPLACED') setNotice('They just sent a new receipt.');
  });

  const model = useMemo(() => {
    if (!customer.data || !purchases.data || !active.data || !recent.data) return null;
    return derivePanel({ customer: customer.data, purchases: purchases.data.items, active: active.data.items, recent: recent.data.items });
  }, [customer.data, purchases.data, active.data, recent.data]);

  const activeSession = active.data?.items?.[0] ?? (model?.state && 'session' in model.state ? (model.state as { session: Session }).session : null);
  const firstPending = purchases.data?.items?.find((p) => p.status === 'VERIFIED');
  const checkInDetailsQuery = useCheckInDetails(firstPending?.id ?? '');
  const accessProposed = checkInDetailsQuery.data?.proposedAccess;
  const blockedCheckIn = checkInDetailsQuery.data?.eligibility.blockers.find((b) => b.code !== 'INVALID_STATE');

  let planTitle = 'No active pass';
  let startTimeStr = '—';
  let endTimeStr = '—';
  let timeRemainingText = '—';
  let showLeftLabel = false;
  let progressPct = 0;

  if (activeSession) {
    planTitle = activeSession.plan.title;
    startTimeStr = time(activeSession.startedAt);
    const deadline = activeSession.currentAccessEndsAt ?? activeSession.expiresAt ?? activeSession.todayClosingAt;
    endTimeStr = deadline ? time(deadline) : 'Closing';

    if (activeSession.progress.kind === 'HOURLY') {
      const endsAtMs = deadline ? new Date(deadline).getTime() : new Date(activeSession.startedAt).getTime() + activeSession.plan.durationValue * 3600_000;
      const leftMs = endsAtMs - now;
      if (leftMs <= 0) {
        timeRemainingText = 'TIME UP';
        showLeftLabel = false;
      } else {
        timeRemainingText = formatHoursMinutes(leftMs);
        showLeftLabel = true;
      }
      const totalMs = (activeSession.plan.durationValue || 1) * 3600_000;
      const usedMs = Math.max(0, totalMs - leftMs);
      progressPct = Math.min(100, Math.max(0, Math.round((usedMs / totalMs) * 100)));
    } else {
      const daysRemaining = activeSession.progress.daysRemaining ?? 0;
      const daysTotal = activeSession.progress.daysTotal ?? activeSession.plan.durationValue ?? 1;
      const daysUsed = activeSession.progress.daysUsed ?? 0;
      timeRemainingText = `${daysRemaining}/${daysTotal} days`;
      showLeftLabel = true;
      progressPct = Math.min(100, Math.max(0, Math.round((daysUsed / (daysTotal || 1)) * 100)));
    }
  } else if (firstPending) {
    planTitle = firstPending.plan.title;
    startTimeStr = 'Paid';
    endTimeStr = 'Pending start';
    if (firstPending.plan.durationUnit === 'HOURS') {
      timeRemainingText = formatHoursMinutes(firstPending.plan.durationValue * 3600_000);
    } else {
      timeRemainingText = `${firstPending.plan.durationValue}/${firstPending.plan.durationValue} days`;
    }
    showLeftLabel = true;
    progressPct = 0;
  }

  if (customer.isError) {
    return (
      <div className="p-5">
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't open this customer" action={<IconButton icon={X} label="Close" onPress={onClose} />}>
          They may have been removed, or you&apos;re offline.
        </Notice>
      </div>
    );
  }

  const c = customer.data;
  const chip = model ? stateLabel(model.state) : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <header className="relative bg-surface">
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          {/* Left & Center: Stacks on same row and height */}
          <div className="flex items-stretch gap-3.5 min-w-0 flex-1">
            {/* Stack 1: Back Arrow button above Avatar */}
            <div className="flex flex-col items-center justify-between shrink-0">
              <IconButton
                icon={ArrowLeft}
                label="Close sidebar"
                size="sm"
                onPress={onClose}
                className="-ml-1 size-7 text-fg-3 hover:text-fg"
              />
              <Avatar name={c?.name ?? c?.email} size="lg" highlight />
            </div>

            {/* Stack 2: Name, Phone Number, then Email */}
            <div className="flex flex-col justify-center min-w-0 flex-1 py-0.5">
              {c ? (
                <>
                  <h2 className="truncate font-display text-[17px] font-semibold text-fg leading-tight">
                    {c.name ?? c.email}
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

          {/* Right Column: Big Timer (~25% of horizontal space) */}
          <div className="w-[28%] min-w-[100px] flex flex-col items-end justify-center self-stretch text-right shrink-0">
            <span
              className={cn(
                'font-mono font-bold tracking-tight tabular-nums leading-none',
                timeRemainingText === 'TIME UP'
                  ? 'text-2xl text-danger animate-pulse'
                  : timeRemainingText.length > 7
                    ? 'text-lg sm:text-xl text-fg'
                    : 'text-2xl sm:text-[26px] text-fg',
              )}
            >
              {timeRemainingText}
            </span>
            {showLeftLabel ? (
              <span className="text-[11px] font-semibold text-fg-3 uppercase tracking-wider mt-1">
                left
              </span>
            ) : null}
          </div>
        </div>

        {/* Divider as Progress Bar */}
        <div className="relative h-1 w-full bg-surface-2 overflow-hidden">
          <div
            className="h-full bg-accent transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Details under progress bar: start time, plan name, end time */}
        <div className="flex items-center justify-between px-5 py-2 text-xs border-b border-line bg-surface-2/30">
          <span className="font-mono text-[11px] text-fg-2 shrink-0">{startTimeStr}</span>
          <span className="font-medium text-xs text-fg truncate px-2 text-center flex-1">{planTitle}</span>
          <span className="font-mono text-[11px] text-fg-2 shrink-0">{endTimeStr}</span>
        </div>
      </header>

      {notice ? (
        <div className="px-5 pt-3">
          <Notice tone="info" icon={RefreshCw} title={notice} action={<IconButton icon={X} label="Dismiss" size="sm" onPress={() => setNotice(null)} />} />
        </div>
      ) : null}

      {/* Body: Action Buttons, Notices, Activity highlights */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Action Buttons at the Top */}
        {c ? (
          <div className="flex items-center gap-2 p-5 pb-3">
            {activeSession ? (
              <Button
                variant="danger-soft"
                size="sm"
                icon={LogOut}
                onPress={() => setEnding(activeSession)}
                className="flex-1"
              >
                Check Out
              </Button>
            ) : firstPending ? (
              <Button
                variant="primary"
                size="sm"
                icon={Check}
                isPending={checkIn.isPending}
                isDisabled={!!blockedCheckIn || (accessProposed?.shortened && !agreeShortened)}
                onPress={async () => {
                  try {
                    await checkIn.mutateAsync({
                      body: {
                        purchaseId: firstPending.id,
                        acknowledgedShortenedMinutes: accessProposed?.shortened ? (accessProposed.grantedMinutes ?? undefined) : undefined,
                      },
                    });
                    notifyDone(
                      `${firstName(c.name)} is checked in`,
                      accessProposed?.expiresAt ? `${firstPending.plan.title} ends ${time(accessProposed.expiresAt)}` : firstPending.plan.title,
                    );
                  } catch (e) {
                    notifyError(`Couldn't check ${firstName(c.name)} in`, e as never);
                  }
                }}
                className="flex-1"
              >
                {accessProposed?.shortened ? `Start · ${time(accessProposed.expiresAt)}` : 'Check In'}
              </Button>
            ) : model?.state.kind === 'visit-due' ? (
              <Button
                variant="primary"
                size="sm"
                icon={Check}
                isPending={recordVisit.isPending}
                onPress={async () => {
                  const s = model.state.kind === 'visit-due' ? model.state.session : null;
                  if (!s) return;
                  try {
                    const res = await recordVisit.mutateAsync({ params: { path: { id: s.id } } });
                    notifyDone(`${firstName(c.name)} is checked in`, res.created ? res.session.progress.displayText : 'Already in today.');
                  } catch (e) {
                    notifyError(`Couldn't record visit`, e as never);
                  }
                }}
                className="flex-1"
              >
                Check In
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={Plus}
                onPress={() => setSell(true)}
                className="flex-1"
              >
                + Sell pass
              </Button>
            )}

            <Button
              variant="secondary"
              size="sm"
              icon={UserRound}
              onPress={() => router.push(`/customers?customer=${customerId}`)}
              className="flex-1"
            >
              Customer Profile
            </Button>

            <Button
              variant="secondary"
              size="sm"
              icon={MessageCircle}
              isDisabled={!c.phone}
              onPress={() => {
                const href = whatsapp(c.phone, `Hi ${firstName(c.name)}, a quick note from Megatron's Workstation.`);
                if (href) window.open(href, '_blank', 'noopener');
              }}
              className="flex-1"
            >
              Message
            </Button>
          </div>
        ) : null}

        {/* Shortened time notice & agreement (if pass is ready to start) */}
        {accessProposed?.shortened && firstPending && !activeSession ? (
          <div className="px-5 pb-3">
            <Notice tone="warning" icon={TriangleAlert} title={`Only ${span((accessProposed.grantedMinutes ?? 0) * 60_000)} before closing at ${time(accessProposed.closesAt)}`}>
              Their {firstPending.plan.title} would be cut by {span(((accessProposed.requestedMinutes ?? 0) - (accessProposed.grantedMinutes ?? 0)) * 60_000)}.
            </Notice>
            <div className="mt-2">
              <ConfirmCheckbox isSelected={agreeShortened} onChange={setAgreeShortened}>
                Customer agrees to the shorter time
              </ConfirmCheckbox>
            </div>
          </div>
        ) : null}

        {/* Blocker notice (if check-in is blocked) */}
        {blockedCheckIn && firstPending && !activeSession ? (
          <div className="px-5 pb-3">
            <Notice tone="neutral" icon={Info} title={blockedCheckIn.message}>
              {blockedCheckIn.code === 'OUTSIDE_OPENING_HOURS' ? 'Check-in is off until we open.' : null}
            </Notice>
          </div>
        ) : null}

        {/* State body and activity highlights */}
        {model && c ? (
          <StateBody model={model} customer={c}>
            {(() => {
              const isExpired = !activeSession && (
                (recent.data?.items?.length ?? 0) > 0 ||
                model.state.kind === 'hourly-ended' ||
                model.state.kind === 'pass-finished' ||
                model.state.kind === 'ended-by-staff'
              );
              const latestSession = recent.data?.items?.[0];
              const expiredAt = latestSession?.terminatedAt ?? latestSession?.expiresAt ?? latestSession?.startedAt ?? null;
              return (
                <Activity
                  purchases={purchases.data?.items ?? []}
                  sessions={[...(active.data?.items ?? []), ...(recent.data?.items ?? [])]}
                  isExpired={isExpired}
                  expiredAt={expiredAt}
                />
              );
            })()}
          </StateBody>
        ) : (
          <div className="space-y-3 p-5">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
      </div>

      {ending && c ? (
        <EndSessionDialog
          session={ending}
          customer={c}
          isOpen={true}
          onOpenChange={(o) => !o && setEnding(null)}
        />
      ) : null}
    </div>
  );
}
