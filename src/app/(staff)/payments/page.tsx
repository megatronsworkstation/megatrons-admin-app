'use client';

import { CircleCheck, CircleX, Clock4, Copy, Download, Eye, FilterX, Hourglass, RefreshCw, Search, X, type LucideIcon } from 'lucide-react';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { Button as AriaButton, Input, SearchField } from 'react-aria-components';
import { useCheckLater } from '@/components/payments/check-later';
import { PaymentReview } from '@/components/payments/payment-review';
import { ReceiptViewer } from '@/components/payments/receipt-viewer';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, type Tone } from '@/components/ui/chip';
import { inputClass } from '@/components/ui/field';
import { DetailRow, DetailRows, EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Select } from '@/components/ui/select';
import { ALL_TIME, inRange, Timeframe, type Range } from '@/components/ui/timeframe';
import { $api } from '@/lib/api/client';
import { dayTime, naira, time } from '@/lib/format';
import { useMediaQuery } from '@/lib/device';
import { groupOrders, type Order } from '@/lib/queries';
import { notifyDone, notifyError, useStaffActions } from '@/lib/actions';
import { cn } from '@/lib/utils';
import { PlanIcon } from '@/components/catalogue/plan-icon';

const STATUSES = [
  { id: 'all', label: 'All Statuses' },
  { id: 'PENDING_VERIFICATION', label: 'Pending Review' },
  { id: 'VERIFIED', label: 'Verified' },
  { id: 'REJECTED', label: 'Rejected' },
  { id: 'AWAITING_RECEIPT', label: 'Awaiting Receipt' },
] as const;
type StatusFilter = (typeof STATUSES)[number]['id'];

const STATUS_CHIP: Record<string, { label: string; tone: Tone; icon: LucideIcon }> = {
  PENDING_VERIFICATION: { label: 'Pending Review', tone: 'warning', icon: Clock4 },
  AWAITING_RECEIPT: { label: 'Awaiting Receipt', tone: 'neutral', icon: Hourglass },
  VERIFIED: { label: 'Verified', tone: 'success', icon: CircleCheck },
  REJECTED: { label: 'Rejected', tone: 'danger', icon: CircleX },
  CANCELLED: { label: 'Cancelled', tone: 'neutral', icon: CircleX },
};

function exportCsv(orders: Order[]) {
  const rows = [
    ['Date', 'Customer', 'Email', 'Phone', 'Reference', 'Plan', 'Amount (NGN)', 'Status'],
    ...orders.map((o) => [
      o.submittedAt ?? o.createdAt,
      o.customer.name ?? '',
      o.customer.email,
      o.customer.phone ?? '',
      o.reference,
      o.purchases.map((p) => p.plan.title).join(' + '),
      String(o.totalKobo / 100),
      o.status,
    ]),
  ];
  const csv = rows.map((r) => r.map((c) => `"${c.replaceAll('"', '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `payments-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

/** Payment history detail view. */
function OrderSummary({ order, onVerified }: { order: Order; onVerified?: () => void }) {
  const p = order.purchases[0];
  const status = STATUS_CHIP[order.status];
  const actions = useStaffActions();
  const [verifying, setVerifying] = useState(false);

  const handleManualVerify = async () => {
    setVerifying(true);
    try {
      await actions.verify.mutateAsync({
        params: { path: { id: p.id }, header: { 'idempotency-key': crypto.randomUUID() } },
        body: { verifiedPaymentReference: `MANUAL-${order.reference}` },
      });
      notifyDone('Payment verified', `Order ${order.reference} moved to desk`);
      onVerified?.();
    } catch (e) {
      notifyError("Couldn't verify payment", e as never);
    } finally {
      setVerifying(false);
    }
  };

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
      {order.status === 'PENDING_VERIFICATION' ? (
        <Notice tone="warning" icon={Clock4} title="Awaiting automated transfer verification">
          Nomba automatically verifies the transaction and moves the order to the front desk pending list once confirmed.
        </Notice>
      ) : null}
      <DetailRows>
        <DetailRow label="Customer">{order.customer.name ? `${order.customer.name} (${order.customer.email})` : order.customer.email}</DetailRow>
        {order.customer.phone ? <DetailRow label="Phone">{order.customer.phone}</DetailRow> : null}
        <DetailRow label="Amount">{naira(order.totalKobo)}</DetailRow>
        <DetailRow label="Plan">{order.purchases.map((x) => x.plan.title).join(', ')}</DetailRow>
        <DetailRow label="Ordered">{dayTime(order.createdAt)}</DetailRow>
        {order.reference ? <DetailRow label="Payment Reference">{order.reference}</DetailRow> : null}
        {p.reviewedAt ? <DetailRow label="Verified">{dayTime(p.reviewedAt)}</DetailRow> : null}
        {order.status === 'VERIFIED' ? <DetailRow label="Pass">{p.usageSessionId ? 'Started' : 'Ready for Check-in at Desk'}</DetailRow> : null}
      </DetailRows>
      {order.status === 'PENDING_VERIFICATION' && (
        <div className="pt-2">
          <Button
            size="sm"
            variant="secondary"
            icon={CircleCheck}
            isPending={verifying}
            onPress={handleManualVerify}
            className="w-full"
          >
            Manual Verify Override
          </Button>
        </div>
      )}
      {order.latestReceipt ? <ReceiptViewer purchaseId={p.id} receipt={order.latestReceipt} height={420} /> : null}
    </div>
  );
}

function ReviewHeader({ order, onClose }: { order: Order; onClose: () => void }) {
  return (
    <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[17px] font-semibold">{order.customer.name ?? order.customer.email}</p>
        <p className="truncate text-xs text-fg-3">
          {order.customer.email} · Order {order.reference}
        </p>
      </div>
      <IconButton icon={X} label="Close review" onPress={onClose} />
    </div>
  );
}

export default function PaymentsPage() {
  const [status, setStatus] = useQueryState('status', parseAsStringLiteral(STATUSES.map((s) => s.id)).withDefault('all'));
  const [selectedKey, setSelectedKey] = useQueryState('order', parseAsString);
  const [search, setSearch] = useState('');
  const [range, setRange] = useState<Range>(ALL_TIME);
  const wide = useMediaQuery('(min-width: 1024px)', true);
  const { marks, mark } = useCheckLater();

  const term = search.trim();
  const query = $api.useInfiniteQuery(
    'get',
    '/v1/admin/purchases',
    { params: { query: { sort: 'createdAt', order: 'desc', limit: 100, ...(status !== 'all' ? { status } : {}), ...(term.length >= 2 ? { search: term } : {}) } } },
    { initialPageParam: undefined, getNextPageParam: (last) => last.nextCursor ?? undefined },
  );

  // One row per order: passes bought together share one receipt and one decision.
  const orders = useMemo(() => {
    const all = groupOrders(query.data?.pages.flatMap((p) => p.items) ?? []);
    return all
      .filter((o) => inRange(o.submittedAt ?? o.createdAt, range))
      .sort((a, b) => new Date(b.submittedAt ?? b.createdAt).getTime() - new Date(a.submittedAt ?? a.createdAt).getTime());
  }, [query.data, range]);

  const selected = orders.find((o) => o.key === selectedKey || o.reference === selectedKey || o.purchases.some((p) => p.id === selectedKey));
  const index = selected ? orders.indexOf(selected) : -1;
  const filtersOn = !!term || status !== 'all' || range.preset !== 'all-time';
  const reset = () => {
    setSearch('');
    setStatus('all');
    setRange(ALL_TIME);
  };
  const move = (delta: number) => {
    const next = orders[Math.min(orders.length - 1, Math.max(0, index + delta))];
    if (next) setSelectedKey(next.key);
  };
  // After a decision, go to the next order still waiting for review, or close.
  const advance = () => {
    const next = orders.slice(index + 1).find((o) => o.status === 'PENDING_VERIFICATION') ?? orders.slice(0, index).find((o) => o.status === 'PENDING_VERIFICATION');
    setSelectedKey(next?.key ?? null);
  };
  useHotkeys('j', () => move(1), [index, orders]);
  useHotkeys('k', () => move(-1), [index, orders]);
  useHotkeys('escape', () => setSelectedKey(null), [setSelectedKey]);

  const close = () => setSelectedKey(null);
  const review = selected ? (
    selected.status === 'PENDING_VERIFICATION' ? (
      <PaymentReview
        key={selected.key}
        order={selected}
        context="queue"
        onDone={advance}
        onCheckLater={() => {
          mark(selected.key);
          advance();
        }}
      />
    ) : (
      <OrderSummary key={selected.key} order={selected} />
    )
  ) : null;
  const split = wide && !!selected;

  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1180px] space-y-4 px-4 pb-28 pt-[max(16px,env(safe-area-inset-top))] md:px-6 md:pb-8 md:pt-6">
          <header className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-semibold tracking-tight">Payments</h1>
              <p className="mt-0.5 hidden text-sm text-fg-3 sm:block">Payment history and automated transfer verifications</p>
            </div>
            <div className="flex items-center gap-2">
              <Button icon={Download} onPress={() => exportCsv(orders)} isDisabled={!orders.length} className="max-sm:hidden">
                Export CSV
              </Button>
              <IconButton
                icon={RefreshCw}
                label="Refresh payments"
                onPress={() => query.refetch()}
                isDisabled={query.isFetching}
                className={cn(query.isFetching && '[&_svg]:animate-spin')}
              />
            </div>
          </header>

          <div className="flex flex-wrap items-end gap-2">
            <SearchField aria-label="Search payments" value={search} onChange={setSearch} className="relative min-w-[220px] flex-1 basis-full md:basis-[280px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
              <Input placeholder="Search by customer name, email, or transfer ref..." className={cn(inputClass, 'h-10 pl-9 pr-8 touch:h-11 [&::-webkit-search-cancel-button]:hidden')} />
              {search ? (
                <AriaButton aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-fg-3 outline-none data-hovered:text-fg">
                  <X className="size-4" aria-hidden />
                </AriaButton>
              ) : null}
            </SearchField>
            <Select label="Status" hideLabel options={[...STATUSES]} value={status} onChange={(s: StatusFilter) => setStatus(s)} className="min-w-[160px]" />
            <Timeframe value={range} onChange={setRange} />
            {filtersOn ? <IconButton icon={FilterX} label="Reset all filters" onPress={reset} /> : null}
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            {query.isError ? (
              <div className="p-4">
                <Notice tone="danger" icon={CircleX} title="Couldn't load payments" action={<Button size="sm" onPress={() => query.refetch()}>Retry</Button>}>
                  Check your connection and try again.
                </Notice>
              </div>
            ) : query.isPending ? (
              <SkeletonRows rows={6} />
            ) : orders.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No payments found"
                action={filtersOn ? <Button size="sm" onPress={reset}>Clear all filters</Button> : undefined}
              >
                {filtersOn ? 'Try adjusting your search, status or date range.' : 'No payments have been recorded yet.'}
              </EmptyState>
            ) : (
              <table className="w-full text-sm">
                <thead className="hidden border-b border-line bg-surface-2 md:table-header-group">
                  <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3">
                    <th className={cn('px-5 py-3 font-semibold', split && 'hidden')}>Date</th>
                    <th className="px-5 py-3 font-semibold">Customer</th>
                    <th className={cn('px-5 py-3 font-semibold', split && 'hidden')}>Reference</th>
                    <th className={cn('px-5 py-3 font-semibold', split && 'hidden')}>Plan</th>
                    <th className="px-5 py-3 font-semibold">Amount</th>
                    <th className={cn('px-5 py-3 font-semibold', split && 'hidden')}>Status</th>
                    <th className="px-5 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {orders.map((o) => {
                    const chip = STATUS_CHIP[o.status];
                    const active = o.key === selectedKey;
                    const checked = marks[o.key];
                    return (
                      <tr
                        key={o.key}
                        tabIndex={0}
                        role="button"
                        aria-label={`Review order ${o.reference} for ${o.customer.name ?? o.customer.email}`}
                        onClick={() => setSelectedKey(o.key)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedKey(o.key);
                          }
                        }}
                        className={cn(
                          'cursor-pointer transition-colors outline-none focus-visible:bg-surface-2',
                          active ? 'bg-accent-soft/60' : 'hover:bg-surface-2/60',
                        )}
                      >
                        <td className={cn('hidden whitespace-nowrap px-5 py-3.5 text-fg-2 md:table-cell', split && 'md:hidden')}>{dayTime(o.submittedAt ?? o.createdAt)}</td>
                        {/* On phones this column takes the spare width and truncates, so the row never overflows. */}
                        <td className={cn('w-full max-w-0 py-3.5 pl-3 pr-2 md:px-5', !split && 'md:w-auto md:max-w-none')}>
                          <p className="truncate font-semibold">{o.customer.name ?? 'Unknown customer'}</p>
                          <p className="truncate text-xs text-fg-3">{o.customer.email}</p>
                          <p className={cn('mt-1 truncate text-xs text-fg-2', !split && 'md:hidden')}>
                            {o.purchases.map((p) => p.plan.title).join(' + ')} · {dayTime(o.submittedAt ?? o.createdAt)}
                          </p>
                          {split && status === 'all' && chip ? (
                            <div className="mt-1.5">
                              <Chip tone={chip.tone} icon={chip.icon}>{chip.label}</Chip>
                            </div>
                          ) : null}
                          {o.hasDuplicateReceipt || ((o.latestReceipt?.version ?? 1) > 1 && o.status === 'PENDING_VERIFICATION') || checked ? (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {o.hasDuplicateReceipt ? <Chip tone="danger" icon={Copy}>Same image as another order</Chip> : null}
                              {(o.latestReceipt?.version ?? 1) > 1 && o.status === 'PENDING_VERIFICATION' ? <Chip tone="info" icon={RefreshCw}>New receipt</Chip> : null}
                              {checked && o.status === 'PENDING_VERIFICATION' ? <Chip icon={Clock4}>Checked {time(new Date(checked))} · not in bank yet</Chip> : null}
                            </div>
                          ) : null}
                        </td>
                        <td className={cn('hidden px-5 py-3.5 md:table-cell', split && 'md:hidden')}>
                          <span className="rounded-md border border-line bg-surface-2 px-2 py-1 font-mono text-xs text-fg-2">{o.reference}</span>
                        </td>
                        <td className={cn('hidden px-5 py-3.5 md:table-cell', split && 'md:hidden')}>
                          <div className="flex flex-wrap gap-1">
                            {o.purchases.map((p) => (
                              <Chip key={p.id}>
                                <PlanIcon plan={p.plan} className="size-3.5" />
                                {p.plan.title}
                              </Chip>
                            ))}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-2 py-3.5 font-display font-semibold md:px-5">{naira(o.totalKobo)}</td>
                        <td className={cn('hidden whitespace-nowrap px-5 py-3.5 md:table-cell', split && 'md:hidden')}>
                          {chip ? <Chip tone={chip.tone} icon={chip.icon}>{chip.label}</Chip> : o.status}
                        </td>
                        <td className="py-3.5 pl-1 pr-3 text-right md:px-5" onClick={(e) => e.stopPropagation()}>
                          <Button size="sm" variant="ghost" icon={Eye} onPress={() => setSelectedKey(o.key)} className="touch:h-11">
                            Details
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {query.hasNextPage ? (
            <div className="flex justify-center">
              <Button onPress={() => query.fetchNextPage()} isPending={query.isFetchingNextPage}>
                Load older payments
              </Button>
            </div>
          ) : null}
          {orders.length ? <p className="hidden text-center text-xs text-fg-3 lg:block">J and K move between payments · Esc closes the review</p> : null}
        </div>
      </div>

      {/* The receipt review side panel. On smaller screens it's a sheet instead. */}
      {split && selected ? (
        <aside aria-label="Review payment" className="flex w-[480px] shrink-0 animate-panel-in flex-col border-l border-line bg-surface xl:w-[520px]">
          <ReviewHeader order={selected} onClose={close} />
          {review}
        </aside>
      ) : null}
      {!wide && selected ? (
        <ResponsiveDialog isOpen onOpenChange={(open) => !open && close()} title={selected.customer.name ?? 'Payment'} description={`Order ${selected.reference}`} width={640}>
          {review}
        </ResponsiveDialog>
      ) : null}
    </div>
  );
}
