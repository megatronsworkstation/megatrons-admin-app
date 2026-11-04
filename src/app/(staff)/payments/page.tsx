'use client';

import { ArrowLeft, CircleCheck, CircleX, Clock4, Copy, Download, Eye, FilterX, Hourglass, Loader2, LogIn, MessageCircle, RefreshCw, Search, ShoppingBag, UserCheck, X, type LucideIcon } from 'lucide-react';
import { parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo, useState, useEffect } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { Button as AriaButton, Input, SearchField } from 'react-aria-components';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Avatar } from '@/components/ui/avatar';
import { useCheckLater } from '@/components/payments/check-later';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, type Tone } from '@/components/ui/chip';
import { inputClass } from '@/components/ui/field';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Select } from '@/components/ui/select';
import { ALL_TIME, inRange, Timeframe, type Range } from '@/components/ui/timeframe';
import { $api } from '@/lib/api/client';
import { dayTime, displayPhone, firstName, maskPhone, naira, time, wat } from '@/lib/format';
import { receiptNumber } from '@/lib/receipts/format';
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

function OrderTimeline({ order }: { order: Order }) {
  const p = order.purchases[0];
  const sessionQuery = $api.useQuery(
    'get',
    '/v1/admin/sessions/{id}',
    { params: { path: { id: p.usageSessionId ?? '' } } },
    { enabled: !!p.usageSessionId },
  );

  const isVerified = order.status === 'VERIFIED';
  const isPending = order.status === 'PENDING_VERIFICATION';
  const isRejected = order.status === 'REJECTED';
  const isCheckedIn = !!p.usageSessionId;

  const checkedInTime = sessionQuery.data?.startedAt;

  const steps = [
    {
      id: 'ordered',
      label: 'Ordered',
      status: 'done' as const,
      time: dayTime(order.createdAt),
      subtext: `Ref: ${order.reference}`,
      icon: ShoppingBag,
    },
    {
      id: 'verified',
      label: 'Verified',
      status: isVerified ? ('done' as const) : isPending ? ('current' as const) : isRejected ? ('error' as const) : ('upcoming' as const),
      time: p.reviewedAt ? dayTime(p.reviewedAt) : isVerified ? 'Automated (Nomba)' : null,
      subtext: isVerified ? 'Payment confirmed' : isPending ? 'Awaiting bank confirmation' : isRejected ? 'Payment rejected' : 'Pending transfer',
      icon: isVerified ? CircleCheck : isRejected ? CircleX : Clock4,
    },
    {
      id: 'checked_in',
      label: 'Checked in',
      status: isCheckedIn ? ('done' as const) : isVerified ? ('current' as const) : ('upcoming' as const),
      time: checkedInTime ? dayTime(checkedInTime) : null,
      subtext: isCheckedIn ? 'Pass in use' : isVerified ? 'Ready for check-in at desk' : 'Pending verification',
      icon: isCheckedIn ? UserCheck : LogIn,
    },
  ];

  return (
    <div className="rounded-xl border border-line bg-surface-2/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-fg-3">
          Order Timeline
        </span>
        <span className="font-mono text-xs font-semibold text-fg">
          {naira(order.totalKobo)}
        </span>
      </div>

      <div className="relative space-y-3.5">
        {steps.map((step, idx) => (
          <div key={step.id} className="relative flex items-start gap-3">
            {idx < steps.length - 1 && (
              <div
                className={cn(
                  'absolute left-3.5 top-6 bottom-0 w-0.5 -mb-3.5',
                  step.status === 'done' ? 'bg-accent' : 'bg-line',
                )}
              />
            )}
            <div
              className={cn(
                'z-10 flex size-7 shrink-0 items-center justify-center rounded-full text-xs transition-colors',
                step.status === 'done' && 'bg-accent text-on-accent',
                step.status === 'current' && 'bg-accent/20 text-accent ring-2 ring-accent/30',
                step.status === 'error' && 'bg-danger text-on-danger',
                step.status === 'upcoming' && 'border border-line bg-surface-3 text-fg-3',
              )}
            >
              <step.icon className="size-3.5" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">{step.label}</span>
                {step.time ? <span className="text-xs text-fg-2">{step.time}</span> : null}
              </div>
              <p className="mt-0.5 truncate text-xs text-fg-3">{step.subtext}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PaymentDetailPanel({ order, onClose, onVerified }: { order: Order; onClose: () => void; onVerified?: () => void }) {
  const p = order.purchases[0];
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [receiptNo, setReceiptNo] = useState<number | null>(p?.receiptNo ?? null);
  const [loadError, setLoadError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const actions = useStaffActions();

  useEffect(() => {
    if (!p) return;
    let live = true;
    let url: string | null = null;
    fetch(`/api/receipts/${encodeURIComponent(p.id)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const noHeader = res.headers.get('X-Receipt-No');
        const no = noHeader ? Number(noHeader) : p.receiptNo ?? null;
        const blob = await res.blob();
        if (!live) return;
        const f = new File([blob], `${receiptNumber(no || 1)}.png`, { type: 'image/png' });
        url = URL.createObjectURL(blob);
        setReceiptNo(no);
        setFile(f);
        setPreview(url);
      })
      .catch(() => live && setLoadError(true));

    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [p]);

  async function copyImage() {
    if (!file) return;
    setCopyError(null);
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
      setCopied(true);
      toast.success('Receipt copied to clipboard');
      setTimeout(() => setCopied(false), 3000);
    } catch {
      setCopyError("Couldn't copy directly to clipboard. Use Download instead.");
    }
  }

  function download() {
    if (!preview || !file) return;
    const a = document.createElement('a');
    a.href = preview;
    a.download = file.name;
    a.click();
  }

  const handleManualVerify = async () => {
    if (!p) return;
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

  const status = STATUS_CHIP[order.status];
  const isVerified = order.status === 'VERIFIED';
  const c = order.customer;
  const custName = c.name ?? c.email;
  const phone = c.phone;
  const whatsappUrl = phone
    ? `https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(`Hi ${firstName(c.name)}, regarding your Megatron's Workstation payment (${order.reference}).`)}`
    : null;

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
                label="Close review"
                size="sm"
                onPress={onClose}
                className="-ml-1 size-7 text-fg-3 hover:text-fg"
              />
              <Avatar name={custName} size="lg" highlight />
            </div>

            {/* Stack 2: Name, Phone Number, then Email */}
            <div className="flex flex-col justify-center min-w-0 flex-1 py-0.5">
              <h2 className="truncate font-display text-[17px] font-semibold text-fg leading-tight">
                {custName}
              </h2>
              <p className="truncate text-xs text-fg-2 mt-1">
                {phone ? displayPhone(phone) : 'No phone'}
              </p>
              <p className="truncate text-xs text-fg-3 mt-0.5">
                {c.email}
              </p>
            </div>
          </div>

          {/* Right Column: Stamp-like badge */}
          <div className="w-[28%] min-w-[100px] flex flex-col items-end justify-center self-stretch text-right shrink-0">
            {isVerified ? (
              <div className="inline-flex items-center justify-center rounded-lg border-2 border-emerald-400 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-black uppercase tracking-widest text-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.35)] -rotate-6 select-none">
                VERIFIED
              </div>
            ) : order.status === 'REJECTED' ? (
              <div className="inline-flex items-center justify-center rounded-lg border-2 border-danger bg-danger/15 px-3 py-1.5 font-mono text-xs font-black uppercase tracking-widest text-danger shadow-[0_0_12px_rgba(239,68,68,0.25)] -rotate-6 select-none">
                REJECTED
              </div>
            ) : (
              <div className="inline-flex items-center justify-center rounded-lg border-2 border-amber-400 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-black uppercase tracking-widest text-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.25)] -rotate-6 select-none">
                PENDING
              </div>
            )}
          </div>
        </div>

        {/* Regular divider (no progress bar) */}
        <div className="h-px w-full bg-line" />

        {/* Details under divider: date and time ordered, payment reference, and MW-xxxxxx from left to right */}
        <div className="flex items-center justify-between px-5 py-2 text-xs border-b border-line bg-surface-2/30">
          <span className="font-mono text-[11px] text-fg-2 shrink-0">
            {dayTime(order.submittedAt ?? order.createdAt)}
          </span>
          <span className="font-mono text-xs font-semibold text-fg truncate px-2 text-center flex-1">
            {order.reference}
          </span>
          <span className="font-mono text-[11px] text-fg-2 shrink-0">
            {receiptNo ? receiptNumber(receiptNo) : (p?.receiptNo ? receiptNumber(p.receiptNo) : 'MW-—')}
          </span>
        </div>
      </header>

      {/* Body: Action Buttons, then Receipt Display */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Action Buttons at the Top */}
        <div className="flex items-center gap-2 p-5 pb-3">
          <Button
            variant="primary"
            size="sm"
            icon={Download}
            isDisabled={!file}
            onPress={download}
            className="flex-1"
          >
            Download
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon={Copy}
            isDisabled={!file}
            onPress={copyImage}
            className="flex-1"
          >
            {copied ? 'Copied' : 'Copy image'}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            icon={MessageCircle}
            isDisabled={!phone}
            onPress={() => {
              if (whatsappUrl) window.open(whatsappUrl, '_blank', 'noopener');
            }}
            className="flex-1"
          >
            Message
          </Button>
        </div>

        {/* Status / Notices if pending or rejected */}
        {order.status === 'REJECTED' && p?.rejectionReason ? (
          <div className="px-5 pb-3">
            <Notice tone="danger" icon={CircleX} title="Reason sent to the customer">
              “{p.rejectionReason}”
            </Notice>
          </div>
        ) : null}

        {order.status === 'PENDING_VERIFICATION' ? (
          <div className="space-y-2 px-5 pb-3">
            <Notice tone="warning" icon={Clock4} title="Awaiting transfer verification">
              Nomba automatically verifies once confirmed. Staff can manually verify if needed.
            </Notice>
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
        ) : null}

        {copyError ? (
          <div className="px-5 pb-3">
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">
              {copyError}
            </p>
          </div>
        ) : null}

        {/* Official Receipt Image Display (In place of activity) */}
        <div className="px-5 pb-6">
          <div className="flex justify-center overflow-hidden rounded-xl border border-line bg-surface-2 p-2 shadow-inner">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt={`Receipt ${receiptNo ? receiptNumber(receiptNo) : ''} for ${custName}`}
                className="h-auto w-full max-w-sm rounded-lg shadow-sm"
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-24 gap-2 text-fg-3">
                {loadError ? (
                  <p className="text-sm text-danger">Couldn&apos;t generate receipt image.</p>
                ) : (
                  <>
                    <Loader2 className="size-5 animate-spin text-accent-fg" />
                    <p className="text-xs">Generating official receipt…</p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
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
          <PaymentDetailPanel order={selected} onClose={close} onVerified={query.refetch} />
        </aside>
      ) : null}
      {!wide && selected ? (
        <ResponsiveDialog isOpen onOpenChange={(open) => !open && close()} title={selected.customer.name ?? 'Payment'} description={`Order ${selected.reference}`} width={640} bare>
          <PaymentDetailPanel order={selected} onClose={close} onVerified={query.refetch} />
        </ResponsiveDialog>
      ) : null}
    </div>
  );
}
