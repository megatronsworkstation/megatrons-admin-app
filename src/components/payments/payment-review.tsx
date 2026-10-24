'use client';

import { CircleCheck, CircleX, Clock4, Copy, Info, LogIn, RefreshCw, TriangleAlert, UserX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { actionsClass } from '@/components/ui/actions';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmCheckbox } from '@/components/ui/checkbox';
import { TextField } from '@/components/ui/field';
import { DetailRow, DetailRows, Notice, SectionLabel } from '@/components/ui/misc';
import { notifyDone, notifyError, useStaffActions } from '@/lib/actions';
import { describeError, isCode } from '@/lib/api/errors';
import { dayTime, firstName, naira, since, span, time } from '@/lib/format';
import { useCheckInDetails, useCustomer, type Order } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { ReceiptViewer } from './receipt-viewer';
import { RejectDialog } from './reject-dialog';

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <IconButton
      icon={Copy}
      label={`Copy ${label}`}
      size="sm"
      onPress={async () => {
        await navigator.clipboard.writeText(value);
        toast(`${label} copied`, { duration: 1500 });
      }}
    />
  );
}

const last4 = (n: string) => `••• ${n.slice(-4)}`;

/**
 * Review one customer payment against the bank app, then verify or reject it.
 * `desk`: the customer is at the counter, so verifying can also check them in.
 * `queue`: remote review from the Payments page.
 */
export function PaymentReview({ order, context, onDone, onCheckLater }: { order: Order; context: 'desk' | 'queue'; onDone?: () => void; onCheckLater?: () => void }) {
  const purchase = order.purchases[0];
  const receipt = order.latestReceipt;
  const name = firstName(order.customer.name);
  const actions = useStaffActions();
  const details = useCheckInDetails(context === 'desk' ? purchase.id : null).data;
  const account = useCustomer(order.customer.id).data;
  const inactive = account && account.status !== 'ACTIVE' ? account : null;

  const [txn, setTxn] = useState('');
  const [noTxn, setNoTxn] = useState(false);
  const [agreeShort, setAgreeShort] = useState(false);
  const [txnError, setTxnError] = useState<string>();
  const [rejectOpen, setRejectOpen] = useState(false);
  const pendingReject = useRef<number | null>(null);

  // A new receipt while reviewing: say so instead of failing on submit.
  const [firstReceiptId] = useState(receipt?.id);
  const receiptReplaced = !!firstReceiptId && receipt?.id !== firstReceiptId;
  useEffect(() => () => {
    if (pendingReject.current) window.clearTimeout(pendingReject.current);
  }, []);

  const pi = purchase.paymentInstructions;
  const access = details?.proposedAccess;
  const blockers = details?.eligibility.blockers ?? [];
  const closed = blockers.some((b) => b.code === 'OUTSIDE_OPENING_HOURS' || b.code === 'INSUFFICIENT_TIME_BEFORE_CLOSING');
  // Anything else that stops check-in (a pass already running, a suspended account…), in staff words.
  const otherBlocker = closed ? undefined : blockers.find((b) => b.code !== 'INVALID_STATE');
  const shortenedBy = access?.shortened ? (access.requestedMinutes ?? 0) - (access.grantedMinutes ?? 0) : 0;
  const reference = noTxn ? undefined : txn.trim();
  const txnReady = noTxn || (reference?.length ?? 0) >= 4;
  const duplicates = receipt?.duplicateOf ?? [];

  function fail(title: string, error: unknown) {
    if (isCode(error as never, 'PAYMENT_ALREADY_USED')) setTxnError(describeError(error as never));
    notifyError(title, error as never);
  }

  async function verify(checkIn: boolean) {
    setTxnError(undefined);
    if (!receipt) return;
    // The API wants the minutes the customer will get, confirming staff saw the shorter time.
    const ack = access?.shortened ? (access.grantedMinutes ?? undefined) : undefined;
    try {
      if (checkIn && order.purchases.length === 1) {
        await actions.confirmAndCheckIn.mutateAsync({
          body: {
            purchaseId: purchase.id,
            reviewedReceiptId: receipt.id,
            verifiedPaymentReference: reference ?? `MANUAL-${order.reference}`,
            paymentDestinationId: pi.destinationId,
            receivedAmountKobo: order.totalKobo,
            acknowledgedShortenedMinutes: ack,
          },
        });
      } else {
        await actions.verify.mutateAsync({
          params: { path: { id: purchase.id } },
          body: { reviewedReceiptId: receipt.id, verifiedPaymentReference: reference },
        });
        if (checkIn) await actions.checkIn.mutateAsync({ body: { purchaseId: purchase.id, acknowledgedShortenedMinutes: ack } });
      }
      notifyDone(
        checkIn ? `${name} is checked in` : `${name}'s payment is verified`,
        checkIn && access?.expiresAt ? `${purchase.plan.title} ends ${time(access.expiresAt)}` : `${naira(order.totalKobo)} · ${order.reference}`,
      );
      onDone?.();
    } catch (error) {
      fail(checkIn ? `Couldn't check ${name} in` : "Couldn't verify the payment", error);
    }
  }

  function reject(reason: string) {
    const id = window.setTimeout(async () => {
      pendingReject.current = null;
      try {
        await actions.reject.mutateAsync({ params: { path: { id: purchase.id } }, body: { reviewedReceiptId: receipt?.id, reason } });
      } catch (error) {
        notifyError(`Couldn't reject ${name}'s payment`, error as never);
      }
    }, 5000);
    pendingReject.current = id;
    toast(`Rejected ${name}'s payment`, {
      description: 'The email goes out in 5 seconds.',
      duration: 5000,
      icon: <CircleX className="size-4 text-danger" />,
      action: {
        label: 'Undo',
        onClick: () => {
          window.clearTimeout(id);
          pendingReject.current = null;
          toast('Rejection undone', { duration: 2000 });
        },
      },
    });
    onDone?.();
  }

  const busy = actions.confirmAndCheckIn.isPending || actions.verify.isPending || actions.checkIn.isPending;
  const closedBy = blockers.find((b) => b.code === 'OUTSIDE_OPENING_HOURS' || b.code === 'INSUFFICIENT_TIME_BEFORE_CLOSING');
  const checkInBlockedReason = closedBy
    ? describeError(closedBy as never)
    : otherBlocker
      ? describeError(otherBlocker as never)
      : shortenedBy > 0 && !agreeShort
        ? 'Tick the box once the customer agrees to the shorter time.'
        : undefined;

  return (
    // Sized by its container: side panels and sheets stack the receipt above the details.
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
        {receiptReplaced ? (
          <Notice tone="info" icon={RefreshCw} title={`${name} sent a new receipt ${receipt ? since(receipt.uploadedAt) : ''} ago.`}>
            You&apos;re looking at the new one.
          </Notice>
        ) : null}
        {order.hasDuplicateReceipt || duplicates.length ? (
          <Notice tone="danger" icon={Copy} title="This receipt image is also on another order">
            The same file was uploaded for {duplicates.length > 1 ? `${duplicates.length} other orders` : 'another order'}. Check the bank app carefully before verifying.
          </Notice>
        ) : null}
        {inactive ? (
          <Notice tone="danger" icon={UserX} title={`${name}'s account is ${inactive.status === 'SUSPENDED' ? 'suspended' : 'closed'}`}>
            {inactive.suspensionReason ? `Reason: ${inactive.suspensionReason}. ` : ''}You can still verify or reject this payment, but they can&apos;t check in until the account is reactivated.
          </Notice>
        ) : null}

        <div className={cn('grid gap-4', context === 'queue' && '@3xl:grid-cols-[minmax(240px,300px)_1fr]')}>
          <ReceiptViewer purchaseId={purchase.id} receipt={receipt} height={context === 'queue' ? 420 : 300} />

          <div className="space-y-4">
            <SectionLabel>Check these in your bank app</SectionLabel>
            <DetailRows>
              <DetailRow label="Amount" action={<CopyButton value={String(order.totalKobo / 100)} label="Amount" />}>
                {naira(order.totalKobo)}
                {order.purchases.length > 1 ? <span className="text-fg-3"> · {order.purchases.length} passes</span> : null}
              </DetailRow>
              <DetailRow label="Paid to">
                {pi.bankName} {last4(pi.accountNumber)} · {pi.accountName}
              </DetailRow>
              <DetailRow label="Reference" mono action={<CopyButton value={order.reference} label="Reference" />}>
                {order.reference}
              </DetailRow>
              <DetailRow label="Order placed">{dayTime(order.createdAt)}</DetailRow>
            </DetailRows>

            {order.purchases.length > 1 ? (
              <div className="space-y-1.5 px-0.5 text-[13px]">
                {order.purchases.map((p) => (
                  <div key={p.id} className="flex justify-between">
                    <span>{p.plan.title}</span>
                    <span className="font-medium">{naira(p.expectedAmountKobo)}</span>
                  </div>
                ))}
                <div className="flex justify-between font-semibold text-fg-2">
                  <span>One decision covers all {order.purchases.length} passes</span>
                  <span className="text-fg">{naira(order.totalKobo)}</span>
                </div>
              </div>
            ) : null}

            {noTxn ? (
              <Notice tone="warning" icon={Info} title="Verifying without a transaction ID" action={<Button size="sm" variant="ghost" onPress={() => setNoTxn(false)}>Add ID</Button>}>
                It&apos;s recorded as a manual check. Only do this if you&apos;ve seen the money arrive.
              </Notice>
            ) : (
              <TextField
                label="Bank transaction ID"
                value={txn}
                onChange={(v) => {
                  setTxn(v);
                  setTxnError(undefined);
                }}
                placeholder="Paste from your bank app"
                mono
                isInvalid={!!txnError}
                errorMessage={txnError}
                description={
                  <>
                    Stops one transfer unlocking two orders ·{' '}
                    <button type="button" className="font-medium text-accent-fg" onClick={() => setNoTxn(true)}>
                      Can&apos;t find it?
                    </button>
                  </>
                }
              />
            )}

            {context === 'desk' && access ? (
              access.shortened ? (
                <div className="space-y-2.5">
                  <Notice tone="warning" icon={TriangleAlert} title={`Only ${span((access.grantedMinutes ?? 0) * 60_000)} before closing at ${time(access.closesAt)}`}>
                    {name}&apos;s {purchase.plan.title} would be cut by {span(shortenedBy * 60_000)}. Unstarted passes don&apos;t expire, so they can come back another day.
                  </Notice>
                  <ConfirmCheckbox isSelected={agreeShort} onChange={setAgreeShort}>
                    Customer agrees to the shorter time
                  </ConfirmCheckbox>
                </div>
              ) : (
                <Notice tone="accent" icon={Clock4} title={access.kind === 'HOURLY' ? `Checking in starts ${purchase.plan.title} now` : `Checking in starts ${purchase.plan.title}`}>
                  {access.kind === 'HOURLY' ? `It ends at ${time(access.expiresAt)}, before closing.` : `Today is day 1 of ${access.daysTotal ?? purchase.plan.durationValue}.`}
                </Notice>
              )
            ) : null}
            {context === 'desk' && otherBlocker && otherBlocker.code !== 'ACCOUNT_INACTIVE' ? (
              <Notice tone="neutral" icon={Info} title={describeError(otherBlocker as never)}>
                You can still verify the payment now.
              </Notice>
            ) : null}
            {context === 'desk' && closedBy ? (
              <Notice tone="neutral" icon={Info} title={describeError(closedBy as never)}>
                You can still verify the payment now. They can check in when we&apos;re open.
              </Notice>
            ) : null}
          </div>
        </div>
      </div>

      <div className={cn(actionsClass, 'border-t border-line px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]')}>
        <Button variant="danger" icon={CircleX} onPress={() => setRejectOpen(true)} isDisabled={busy}>
          Reject…
        </Button>
        <div className="flex-1" />
        {context === 'queue' ? (
          <>
            {onCheckLater ? (
              <Button icon={Clock4} onPress={onCheckLater} isDisabled={busy}>
                Check later
              </Button>
            ) : null}
            <Button variant="primary" icon={CircleCheck} onPress={() => verify(false)} isDisabled={!txnReady || !receipt} isPending={actions.verify.isPending}>
              Verify {naira(order.totalKobo)}
            </Button>
          </>
        ) : (
          <>
            <Button onPress={() => verify(false)} isDisabled={!txnReady || !receipt || busy} isPending={actions.verify.isPending && !actions.checkIn.isPending}>
              Verify only
            </Button>
            <Button
              variant="primary"
              icon={LogIn}
              onPress={() => verify(true)}
              isDisabled={!txnReady || !receipt || !!checkInBlockedReason || busy}
              isPending={actions.confirmAndCheckIn.isPending || actions.checkIn.isPending}
            >
              Verify & check in
            </Button>
          </>
        )}
        {checkInBlockedReason && context === 'desk' && txnReady ? <p className="w-full text-right text-xs text-fg-3 compact:order-last compact:text-center">{checkInBlockedReason}</p> : null}
      </div>
      <RejectDialog order={order} isOpen={rejectOpen} onOpenChange={setRejectOpen} onConfirm={reject} />
    </div>
  );
}
