'use client';

import {
  Ban,
  CircleCheck,
  CircleSlash,
  CircleX,
  Clock4,
  CreditCard,
  Flag,
  Info,
  Layers,
  LogIn,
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
  Users,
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
import { dayTime, firstName, maskPhone, naira, span, time, wat } from '@/lib/format';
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
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

const CUSTOMER_APP_URL = process.env.NEXT_PUBLIC_CUSTOMER_APP_URL;

function whatsapp(phone: string | null | undefined, text: string) {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '').replace(/^0/, '234');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function Footer({ children }: { children: React.ReactNode }) {
  return <div className={cn(actionsClass, 'border-t border-line px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]')}>{children}</div>;
}

function MessageButton({ customer, text }: { customer: Customer; text: string }) {
  const href = whatsapp(customer.phone, text);
  if (!href) return null;
  return (
    <Button icon={MessageCircle} onPress={() => window.open(href, '_blank', 'noopener')}>
      Message
    </Button>
  );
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

function ReadyToStart({ customer, purchases }: { customer: Customer; purchases: Purchase[] }) {
  const first = purchases[0];
  const { data: details, isPending } = useCheckInDetails(first.id);
  const { checkIn } = useStaffActions();
  const [agree, setAgree] = useState(false);
  const name = firstName(customer.name);
  const access = details?.proposedAccess;
  const blockers = details?.eligibility.blockers ?? [];
  const shortenedBy = access?.shortened ? (access.requestedMinutes ?? 0) - (access.grantedMinutes ?? 0) : 0;
  const blocked = blockers.find((b) => b.code !== 'INVALID_STATE');

  return (
    <>
      <div className="space-y-4 p-5">
        {purchases.length > 1 ? (
          <div className="divide-y divide-line rounded-xl border border-line">
            {purchases.map((p, i) => (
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
        {isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <DetailRows>
            <DetailRow label="Pass">{first.plan.title}</DetailRow>
            {access ? (
              <>
                <DetailRow label="Starts">Now, {time(access.startsAt)}</DetailRow>
                <DetailRow label={access.kind === 'HOURLY' ? 'Ends' : 'Days'}>
                  {access.kind === 'HOURLY' ? time(access.expiresAt) : `Day 1 of ${access.daysTotal ?? first.plan.durationValue} · counts days they come in`}
                </DetailRow>
              </>
            ) : null}
            <DetailRow label="Paid">{dayTime(first.reviewedAt ?? first.createdAt)}</DetailRow>
          </DetailRows>
        )}
        {access?.shortened ? (
          <>
            <Notice tone="warning" icon={TriangleAlert} title={`Only ${span((access.grantedMinutes ?? 0) * 60_000)} before closing at ${time(access.closesAt)}`}>
              Their {first.plan.title} would be cut by {span(shortenedBy * 60_000)}. Unstarted passes don&apos;t expire, so they can come back another day.
            </Notice>
            <ConfirmCheckbox isSelected={agree} onChange={setAgree}>
              Customer agrees to the shorter time
            </ConfirmCheckbox>
          </>
        ) : null}
        {blocked ? (
          <Notice tone="neutral" icon={Info} title={blocked.message}>
            {blocked.code === 'OUTSIDE_OPENING_HOURS' ? 'Check-in is off until we open.' : null}
          </Notice>
        ) : (
          <p className="text-xs text-fg-3">Unstarted passes don&apos;t expire. They can start any open day.</p>
        )}
      </div>
      <Footer>
        <div className="flex-1" />
        <Button
          variant="primary"
          icon={LogIn}
          isDisabled={!!blocked || (access?.shortened && !agree)}
          isPending={checkIn.isPending}
          onPress={async () => {
            try {
              await checkIn.mutateAsync({ body: { purchaseId: first.id, acknowledgedShortenedMinutes: access?.shortened ? (access.grantedMinutes ?? undefined) : undefined } });
              notifyDone(`${name} is checked in`, access?.expiresAt ? `${first.plan.title} ends ${time(access.expiresAt)}` : first.plan.title);
            } catch (e) {
              notifyError(`Couldn't check ${name} in`, e as never);
            }
          }}
        >
          {access?.shortened ? `Start · ends ${time(access.expiresAt)}` : `Check in ${customer.name ?? name}`}
        </Button>
      </Footer>
    </>
  );
}

/** The customer's current state and what staff can do next. `children` (their activity) scrolls with it; the buttons stay below. */
function StateBody({ model, customer, children }: { model: PanelModel; customer: Customer; children?: React.ReactNode }) {
  const { state } = model;
  const name = firstName(customer.name);
  const [, setSell] = useSellParam();
  const { recordVisit } = useStaffActions();
  const [ending, setEnding] = useState<Session | null>(null);
  const todayCheckIns = $api.useQuery('get', '/v1/admin/check-ins/today', { params: { query: { userId: customer.id, limit: 5 } } }).data?.items ?? [];

  const record = async (session: Session) => {
    try {
      const res = await recordVisit.mutateAsync({ params: { path: { id: session.id } } });
      notifyDone(`${name} is checked in`, res.created ? res.session.progress.displayText : 'Already in today. No extra day used.');
    } catch (e) {
      notifyError(`Couldn't record ${name}'s visit`, e as never);
    }
  };

  const sellAction = (label = 'Sell a pass') => (
    <Button variant="primary" icon={Plus} onPress={() => setSell(true)}>
      {label}
    </Button>
  );

  let body: React.ReactNode = null;
  let footer: React.ReactNode = null;

  switch (state.kind) {
    case 'receipt-waiting':
      return <PaymentReview key={state.order.key} order={state.order} context="desk" />;
    case 'ready':
      return <ReadyToStart customer={customer} purchases={state.purchases} />;
    case 'suspended':
      body = (
        <>
          <Notice tone="danger" icon={Ban} title={customer.status === 'DEACTIVATED' ? 'Account deactivated' : 'Account suspended'}>
            {customer.suspendedAt ? `Since ${dayTime(customer.suspendedAt)}. ` : ''}
            {customer.suspensionReason ? `“${customer.suspensionReason}”` : null}
          </Notice>
          <p className="text-xs text-fg-3">Nobody can check in or sell to this account until it&apos;s reactivated.</p>
        </>
      );
      footer = customer.status === 'SUSPENDED' ? <ReactivateButton customer={customer} /> : null;
      break;
    case 'hourly-running': {
      const left = (state.session.progress.remainingSeconds ?? 0) * 1000;
      body = (
        <>
          <div>
            <p className="font-display text-[34px] font-semibold leading-tight tracking-tight">{span(left)} left</p>
            <p className="mt-1 text-[13px] text-fg-2">
              {state.session.plan.title} · started {time(state.session.startedAt)} · ends {time(state.session.currentAccessEndsAt ?? state.session.expiresAt)}
            </p>
          </div>
          <Progress value={(state.session.plan.durationValue * 3600_000 - left) / 1000} max={state.session.plan.durationValue * 3600} />
          <p className="text-xs text-fg-3">Today shows an alert 15 minutes before it ends.</p>
        </>
      );
      footer = (
        <>
          <Button variant="danger" icon={CircleSlash} onPress={() => setEnding(state.session)}>
            End session…
          </Button>
          <div className="flex-1" />
          <MessageButton customer={customer} text={`Hi ${name}, a quick note from Megatron's Workstation.`} />
        </>
      );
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
      footer = <MessageButton customer={customer} text={`Hi ${name}, a quick note from Megatron's Workstation.`} />;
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
          ) : (
            <DetailRows>
              <DetailRow label="Pass">{state.session.plan.title}</DetailRow>
              <DetailRow label="Started">{dayTime(state.session.startedAt)}</DetailRow>
            </DetailRows>
          )}
          <p className="text-xs text-fg-3">Only days they come in are counted.</p>
        </>
      );
      footer = (
        <>
          <Button variant="danger" icon={CircleSlash} onPress={() => setEnding(state.session)}>
            End pass…
          </Button>
          <div className="flex-1" />
          {state.lastDay ? (
            <Button icon={Plus} onPress={() => setSell(true)}>
              Sell next pass
            </Button>
          ) : null}
          <Button variant="primary" icon={LogIn} isPending={recordVisit.isPending} onPress={() => record(state.session)}>
            Record today&apos;s visit
          </Button>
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
        </>
      );
      footer = (
        <>
          <div className="flex-1" />
          <Button icon={CreditCard} onPress={() => setSell(true)}>
            Sell for cash instead
          </Button>
        </>
      );
      break;
    }
    case 'hourly-ended':
      body = (
        <Notice tone="neutral" icon={Clock4} title={`${state.session.plan.title} ended at ${time(state.session.terminatedAt ?? state.session.expiresAt)}`}>
          They&apos;re welcome to stay with a new pass.
        </Notice>
      );
      footer = (
        <>
          <MessageButton customer={customer} text={`Hi ${name}, your ${state.session.plan.title} at Megatron's Workstation has ended. Want more time?`} />
          <div className="flex-1" />
          {sellAction(`Sell another ${state.session.plan.title}`)}
        </>
      );
      break;
    case 'pass-finished':
      body = (
        <Notice tone="neutral" icon={Flag} title={`${state.session.plan.title} finished`}>
          All {state.session.progress.daysTotal ?? ''} days used.
        </Notice>
      );
      footer = sellAction('Sell next pass');
      break;
    case 'ended-by-staff':
      body = (
        <Notice tone="neutral" icon={CircleSlash} title={`${state.session.plan.title} ended early`}>
          {state.session.terminatedAt ? `${dayTime(state.session.terminatedAt)}. ` : ''}
          {state.session.terminationReason ? `“${state.session.terminationReason}”` : null}
        </Notice>
      );
      footer = sellAction();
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
      footer = sellAction();
      break;
    case 'no-pass':
      body = (
        <>
          <Notice tone="neutral" icon={Sparkles} title={state.isNew ? 'No passes yet' : 'No active pass'}>
            Sell one now and take payment here, or let them buy on their own phone.
          </Notice>
          {CUSTOMER_APP_URL ? (
            <div className="flex items-center gap-3.5 rounded-xl border border-line p-3.5">
              <div className="rounded-lg bg-white p-1.5">
                <QRCodeSVG value={`${CUSTOMER_APP_URL}/plans`} size={64} bgColor="#FFFFFF" fgColor="#001E12" />
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-sm font-semibold">
                  <QrCode className="size-4 text-fg-3" aria-hidden /> Buy on your phone
                </p>
                <p className="text-xs text-fg-3">They scan this to open the plans and pay by transfer.</p>
              </div>
            </div>
          ) : null}
        </>
      );
      footer = sellAction();
      break;
  }

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="space-y-4 p-5">
        {body}
        {model.queued.length ? (
          <div className="space-y-2">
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
          <Notice tone="accent" icon={Receipt} title={`Payment to review · ${naira(model.pendingOrders[0].totalKobo)}`}>
            {model.pendingOrders[0].purchases.map((p) => p.plan.title).join(', ')}. Review it in Payments.
          </Notice>
        ) : null}
      </div>
      {children}
      </div>
      {footer ? <Footer>{footer}</Footer> : null}
      {ending ? <EndSessionDialog session={ending} customer={customer} isOpen onOpenChange={(o) => !o && setEnding(null)} /> : null}
    </>
  );
}

interface Event {
  at: string;
  text: string;
  icon: typeof Receipt;
  tone?: string;
}

function Activity({ purchases, sessions }: { purchases: Purchase[]; sessions: Session[] }) {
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

  if (!events.length) return null;
  return (
    <div className="space-y-2 px-5 pb-6">
      <SectionLabel>Activity</SectionLabel>
      <ol>
        {events.map((e, i) => (
          <li key={i} className="flex items-center gap-3 py-1.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-surface-2">
              <e.icon className={`size-3.5 ${e.tone ?? 'text-fg-3'}`} aria-hidden />
            </span>
            <span className="min-w-0 flex-1 text-sm">{e.text}</span>
            <span className="shrink-0 text-xs text-fg-3">{dayTime(e.at)}</span>
          </li>
        ))}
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
  const [notice, setNotice] = useState<string | null>(null);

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
      <header className="space-y-3 border-b border-line py-4 pl-5 pr-3">
        <div className="flex items-center gap-3">
          <Avatar name={c?.name ?? c?.email} size="lg" highlight />
          <div className="min-w-0 flex-1">
            {c ? (
              <>
                <h2 className="truncate font-display text-[19px] font-semibold">{c.name ?? c.email}</h2>
                <p className="truncate text-[13px] text-fg-2">
                  {maskPhone(c.phone)} · {c.email}
                </p>
              </>
            ) : (
              <>
                <Skeleton className="h-5 w-40" />
                <Skeleton className="mt-2 h-3 w-52" />
              </>
            )}
          </div>
          <IconButton icon={Users} label="Open full profile" onPress={() => router.push(`/customers?customer=${customerId}`)} />
          <IconButton icon={X} label="Close" onPress={onClose} />
        </div>
        {c ? (
          <div className="flex flex-wrap items-center gap-2">
            {chip ? <Chip tone={chip.tone}>{chip.label}</Chip> : <Skeleton className="h-5 w-24 rounded-full" />}
            <span className="text-xs text-fg-3">Customer since {format(wat(c.createdAt), 'MMMM yyyy')}</span>
          </div>
        ) : null}
      </header>
      {notice ? (
        <div className="px-5 pt-4">
          <Notice tone="info" icon={RefreshCw} title={notice} action={<IconButton icon={X} label="Dismiss" size="sm" onPress={() => setNotice(null)} />} />
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1 flex-col">
        {model && c ? (
          <StateBody model={model} customer={c}>
            <Activity purchases={purchases.data?.items ?? []} sessions={[...(active.data?.items ?? []), ...(recent.data?.items ?? [])]} />
          </StateBody>
        ) : (
          <div className="space-y-3 p-5">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
      </div>
    </div>
  );
}
