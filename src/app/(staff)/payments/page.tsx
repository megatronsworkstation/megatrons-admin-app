'use client';

import { CheckCheck, CircleCheck, CircleX, Clock4, Copy, Download, Hourglass, RefreshCw, type LucideIcon } from 'lucide-react';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { ListBox, ListBoxItem } from 'react-aria-components';
import { useCheckLater } from '@/components/payments/check-later';
import { PaymentReview } from '@/components/payments/payment-review';
import { ReceiptViewer } from '@/components/payments/receipt-viewer';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Chip, type Tone } from '@/components/ui/chip';
import { DetailRow, DetailRows, EmptyState, Kbd, Notice, SkeletonRows } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import { $api } from '@/lib/api/client';
import { dayTime, naira, since, time } from '@/lib/format';
import { useMediaQuery } from '@/lib/device';
import { groupOrders, usePaymentsToReview, type Order } from '@/lib/queries';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';

const TABS = ['review', 'awaiting', 'verified', 'rejected', 'all'] as const;
type Tab = (typeof TABS)[number];

const STATUS: Record<Tab, 'PENDING_VERIFICATION' | 'AWAITING_RECEIPT' | 'VERIFIED' | 'REJECTED' | undefined> = {
  review: 'PENDING_VERIFICATION',
  awaiting: 'AWAITING_RECEIPT',
  verified: 'VERIFIED',
  rejected: 'REJECTED',
  all: undefined,
};

const STATUS_CHIP: Record<string, { label: string; tone: Tone; icon: LucideIcon }> = {
  PENDING_VERIFICATION: { label: 'To review', tone: 'accent', icon: Clock4 },
  AWAITING_RECEIPT: { label: 'No receipt yet', tone: 'warning', icon: Hourglass },
  VERIFIED: { label: 'Verified', tone: 'success', icon: CircleCheck },
  REJECTED: { label: 'Rejected', tone: 'danger', icon: CircleX },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: CircleX },
};

function useOrders(tab: Tab) {
  const review = usePaymentsToReview();
  const other = $api.useQuery(
    'get',
    '/v1/admin/purchases',
    { params: { query: { ...(STATUS[tab] ? { status: STATUS[tab] } : {}), order: 'desc', limit: 100 } } },
    { enabled: tab !== 'review' },
  );
  const otherOrders = useMemo(() => groupOrders(other.data?.items ?? []), [other.data]);
  return tab === 'review' ? { orders: review.orders, isPending: review.isPending, isError: review.isError } : { orders: otherOrders, isPending: other.isPending, isError: other.isError };
}

function exportCsv(orders: Order[], tab: Tab) {
  const rows = [
    ['Customer', 'Email', 'Phone', 'Passes', 'Amount (NGN)', 'Reference', 'Status', 'Ordered', 'Receipt sent'],
    ...orders.map((o) => [
      o.customer.name ?? '',
      o.customer.email,
      o.customer.phone ?? '',
      o.purchases.map((p) => p.plan.title).join(' + '),
      String(o.totalKobo / 100),
      o.reference,
      o.status,
      o.createdAt,
      o.submittedAt ?? '',
    ]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `payments-${tab}-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

function waitTone(ms: number) {
  if (ms > 4 * 3600_000) return 'text-danger';
  if (ms > 3600_000) return 'text-warning';
  return 'text-fg-3';
}

function QueueItem({ order, now, checkedAt, showStatus }: { order: Order; now: number; checkedAt?: number; showStatus: boolean }) {
  const waited = order.submittedAt ? now - new Date(order.submittedAt).getTime() : 0;
  const status = STATUS_CHIP[order.status];
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex items-center gap-3">
        <Avatar name={order.customer.name ?? order.customer.email} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold touch:text-[15px]">{order.customer.name ?? order.customer.email}</p>
          <p className="truncate text-xs text-fg-3 touch:text-[13px]">{order.purchases.map((p) => p.plan.title).join(' + ')}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-sm font-semibold touch:text-[15px]">{naira(order.totalKobo)}</p>
          {order.status === 'PENDING_VERIFICATION' && order.submittedAt ? (
            <p className={cn('flex items-center justify-end gap-1 text-xs', waitTone(waited), waited > 3600_000 && 'font-semibold')}>
              <Hourglass className="size-3" aria-hidden />
              {since(order.submittedAt)}
            </p>
          ) : (
            <p className="text-xs text-fg-3">{dayTime(order.createdAt)}</p>
          )}
        </div>
      </div>
      {showStatus || checkedAt || order.hasDuplicateReceipt || (order.latestReceipt?.version ?? 1) > 1 ? (
        <div className="flex flex-wrap gap-1.5 pl-11">
          {showStatus && status ? <Chip tone={status.tone} icon={status.icon}>{status.label}</Chip> : null}
          {order.hasDuplicateReceipt ? <Chip tone="danger" icon={Copy}>Same image as another order</Chip> : null}
          {(order.latestReceipt?.version ?? 1) > 1 && order.status === 'PENDING_VERIFICATION' ? <Chip tone="info" icon={RefreshCw}>New receipt</Chip> : null}
          {checkedAt ? <Chip icon={Clock4}>Checked {time(new Date(checkedAt))} · not in bank yet</Chip> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Read-only view for orders that aren't waiting for review. */
function OrderSummary({ order }: { order: Order }) {
  const p = order.purchases[0];
  const status = STATUS_CHIP[order.status];
  return (
    <div className="space-y-4 overflow-y-auto p-5">
      <div className="flex items-center gap-2">
        {status ? <Chip tone={status.tone} icon={status.icon}>{status.label}</Chip> : null}
        <span className="text-xs text-fg-3">Order {order.reference}</span>
      </div>
      {order.status === 'REJECTED' && p.rejectionReason ? (
        <Notice tone="danger" icon={CircleX} title="Reason sent to the customer">
          “{p.rejectionReason}”
        </Notice>
      ) : null}
      {order.status === 'AWAITING_RECEIPT' ? (
        <Notice tone="warning" icon={Hourglass} title="Waiting for the customer to send a receipt">
          It moves to “To review” as soon as they upload one.
        </Notice>
      ) : null}
      <DetailRows>
        <DetailRow label="Amount">{naira(order.totalKobo)}</DetailRow>
        <DetailRow label="Passes">{order.purchases.map((x) => x.plan.title).join(', ')}</DetailRow>
        <DetailRow label="Ordered">{dayTime(order.createdAt)}</DetailRow>
        {order.submittedAt ? <DetailRow label="Receipt sent">{dayTime(order.submittedAt)}</DetailRow> : null}
        {p.reviewedAt ? <DetailRow label="Reviewed">{dayTime(p.reviewedAt)}</DetailRow> : null}
        {order.status === 'VERIFIED' ? <DetailRow label="Pass">{p.usageSessionId ? 'Started' : 'Not started yet'}</DetailRow> : null}
      </DetailRows>
      {order.latestReceipt ? <ReceiptViewer purchaseId={p.id} receipt={order.latestReceipt} height={420} /> : null}
    </div>
  );
}

export default function PaymentsPage() {
  const now = useNow(30_000);
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('review'));
  const [selectedKey, setSelectedKey] = useQueryState('order', parseAsString);
  const split = useMediaQuery('(min-width: 1024px)', true);
  const { marks, mark } = useCheckLater();
  const { orders, isPending, isError } = useOrders(tab);
  const reviewCount = usePaymentsToReview().orders.length;
  const awaitingCount = $api.useQuery('get', '/v1/admin/purchases', { params: { query: { status: 'AWAITING_RECEIPT', limit: 100 } } }).data?.items.length;

  // Oldest first, except ones checked recently ("not in the bank yet") go to the end.
  const sorted = useMemo(() => {
    if (tab !== 'review') return orders;
    return [...orders].sort((a, b) => {
      const ca = marks[a.key] ?? 0;
      const cb = marks[b.key] ?? 0;
      if (!!ca !== !!cb) return ca ? 1 : -1;
      return new Date(a.submittedAt ?? 0).getTime() - new Date(b.submittedAt ?? 0).getTime();
    });
  }, [orders, marks, tab]);

  const selected = sorted.find((o) => o.key === selectedKey) ?? (split ? sorted[0] : undefined);
  const index = selected ? sorted.indexOf(selected) : -1;
  const move = (delta: number) => {
    const next = sorted[Math.min(sorted.length - 1, Math.max(0, index + delta))];
    if (next) setSelectedKey(next.key);
  };
  const advance = () => {
    const next = sorted[index + 1] ?? sorted[index - 1];
    setSelectedKey(next && next.key !== selected?.key ? next.key : null);
  };
  const checkLater = (o: Order) => {
    mark(o.key);
    advance();
  };

  useHotkeys('j', () => move(1), [index, sorted]);
  useHotkeys('k', () => move(-1), [index, sorted]);
  useHotkeys('l', () => selected && tab === 'review' && checkLater(selected), [selected, tab]);

  const review = selected ? (
    selected.status === 'PENDING_VERIFICATION' ? (
      <PaymentReview key={selected.key} order={selected} context="queue" onDone={advance} onCheckLater={() => checkLater(selected)} />
    ) : (
      <OrderSummary key={selected.key} order={selected} />
    )
  ) : null;

  return (
    <div className="flex h-full flex-col px-4 pb-6 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-5">
      <header className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Payments</h1>
        <Segmented
          label="Show"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setSelectedKey(null);
          }}
          size="sm"
          className="max-w-full overflow-x-auto"
          options={[
            { id: 'review', label: 'To review', count: reviewCount },
            { id: 'awaiting', label: 'No receipt', count: awaitingCount },
            { id: 'verified', label: 'Verified' },
            { id: 'rejected', label: 'Rejected' },
            { id: 'all', label: 'All' },
          ]}
        />
        <div className="hidden flex-1 md:block" />
        <span className="hidden text-xs text-fg-3 md:inline">{tab === 'review' ? 'Oldest first' : 'Newest first · last 100'}</span>
        <Button size="sm" icon={Download} onPress={() => exportCsv(sorted, tab)} isDisabled={!sorted.length} className="hidden md:inline-flex">
          Export CSV
        </Button>
      </header>

      <div className="flex min-h-0 flex-1 gap-5">
        <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface lg:w-[400px] lg:shrink-0">
          {isPending ? (
            <SkeletonRows rows={5} />
          ) : isError ? (
            <EmptyState icon={CircleX} title="Couldn't load payments">Check your connection. The list retries on its own.</EmptyState>
          ) : sorted.length ? (
            <ListBox
              aria-label="Payments"
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={selected ? [selected.key] : []}
              onSelectionChange={(keys) => {
                const k = [...(keys as Set<string>)][0];
                if (k) setSelectedKey(k);
              }}
              items={sorted}
              className="min-h-0 flex-1 divide-y divide-line overflow-y-auto outline-none"
            >
              {(o) => (
                <ListBoxItem
                  id={o.key}
                  textValue={o.customer.name ?? o.customer.email}
                  className="relative flex cursor-default px-4 py-3.5 outline-none data-focus-visible:bg-surface-2 data-hovered:bg-surface-2/60 data-selected:bg-surface-2 lg:data-selected:before:absolute lg:data-selected:before:inset-y-0 lg:data-selected:before:left-0 lg:data-selected:before:w-[3px] lg:data-selected:before:bg-accent"
                >
                  <QueueItem order={o} now={now} checkedAt={tab === 'review' ? marks[o.key] : undefined} showStatus={tab === 'all'} />
                </ListBoxItem>
              )}
            </ListBox>
          ) : (
            <EmptyState icon={CheckCheck} title={tab === 'review' ? 'All caught up' : 'Nothing here'}>
              {tab === 'review' ? 'No payments to review. New receipts appear here the moment they’re sent.' : 'No payments in this list yet.'}
            </EmptyState>
          )}
          {tab === 'review' && sorted.length ? (
            <div className="hidden items-center gap-3.5 border-t border-line bg-surface-2 px-4 py-2.5 text-xs text-fg-3 fine:flex">
              <span className="flex items-center gap-1.5"><Kbd>J</Kbd><Kbd>K</Kbd> move</span>
              <span className="flex items-center gap-1.5"><Kbd>L</Kbd> check later</span>
            </div>
          ) : null}
        </div>

        {split ? (
          <section aria-label="Review" className="hidden min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface lg:flex">
            {selected ? (
              <>
                <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
                  <Avatar name={selected.customer.name ?? selected.customer.email} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[17px] font-semibold">{selected.customer.name ?? selected.customer.email}</p>
                    <p className="truncate text-[13px] text-fg-2">
                      {selected.customer.email} · Order {selected.reference}
                    </p>
                  </div>
                  <span className="text-xs text-fg-3">
                    {index + 1} of {sorted.length}
                  </span>
                </div>
                {review}
              </>
            ) : (
              <EmptyState icon={CheckCheck} title="Pick a payment">Choose one from the list to review it.</EmptyState>
            )}
          </section>
        ) : null}
      </div>

      {!split && selected ? (
        <ResponsiveDialog
          isOpen
          onOpenChange={(o) => !o && setSelectedKey(null)}
          title={selected.customer.name ?? selected.customer.email}
          description={`Order ${selected.reference} · ${index + 1} of ${sorted.length}`}
        >
          <div className="flex min-h-full flex-col">{review}</div>
        </ResponsiveDialog>
      ) : null}
    </div>
  );
}
