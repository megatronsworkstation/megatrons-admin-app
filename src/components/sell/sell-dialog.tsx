'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Banknote, Check, Copy, CreditCard, DoorClosed, Info, Landmark, LogIn, TriangleAlert, UserPlus } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmCheckbox } from '@/components/ui/checkbox';
import { NairaField, TextField } from '@/components/ui/field';
import { DetailRow, DetailRows, Notice, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api, api, type Schemas } from '@/lib/api/client';
import { firstName, maskPhone, naira, normalisePhone, span, time } from '@/lib/format';
import { useConfig, useCustomer } from '@/lib/queries';
import { createDeskSale, DESK_SALES_ENABLED, type DeskPaymentMethod, type DeskSale } from '@/lib/sales';
import { useCustomerParam, useSellParam } from '@/lib/ui-state';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { PlanIcon } from '@/components/catalogue/plan-icon';

type Plan = Schemas['AdminPlan'];

function StepLabel({ n, children, hint }: { n: number; children: React.ReactNode; hint?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-5 items-center justify-center rounded-full bg-surface-3 text-[11px] font-bold text-fg-2">{n}</span>
      <span className="text-[13px] font-semibold text-fg-2">{children}</span>
      {hint ? <span className="ml-auto text-xs text-fg-3">{hint}</span> : null}
    </div>
  );
}

function planMeta(p: Plan) {
  if (p.durationUnit === 'HOURS') return `${p.durationValue} hour${p.durationValue > 1 ? 's' : ''} · starts at check-in`;
  return `${p.durationValue} visit day${p.durationValue > 1 ? 's' : ''}`;
}

/** Quick cash amounts: exact, then the next round notes above it. */
function quickAmounts(due: number) {
  const steps = [1000, 5000, 10000, 20000, 50000];
  const out = new Set<number>([due]);
  for (const s of steps) {
    const up = Math.ceil(due / s) * s;
    if (up > due) out.add(up);
    if (out.size >= 4) break;
  }
  return [...out];
}

function useSellForm({ onClose }: { onClose: () => void }) {
  const client = useQueryClient();
  const [customerParam] = useCustomerParam();
  const preselected = useCustomer(customerParam).data;
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  // Starts as the customer whose panel is open (if any) until staff pick or clear one.
  const [chosen, setPicked] = useState<Schemas['AdminUser'] | null | undefined>(undefined);
  const picked = chosen === undefined ? (preselected ?? null) : chosen;
  const [planId, setPlanId] = useState<string | null>(null);
  const [method, setMethod] = useState<DeskPaymentMethod>('CASH');
  const [received, setReceived] = useState<number>(NaN);
  const [txn, setTxn] = useState('');
  const [saving, setSaving] = useState(false);

  const e164 = normalisePhone(phone);
  const lookup = $api.useQuery('get', '/v1/admin/users', { params: { query: { search: phone.replace(/\D/g, '').slice(-10), role: 'USER', limit: 3 } } }, { enabled: !picked && phone.replace(/\D/g, '').length >= 7 });
  const match = lookup.data?.items[0];
  const plans = $api.useQuery('get', '/v1/admin/plans', { params: { query: { status: 'ACTIVE', limit: 50 } } });
  const sorted = useMemo(
    () => [...(plans.data?.items ?? [])].sort((a, b) => (a.durationUnit === b.durationUnit ? a.priceKobo - b.priceKobo : a.durationUnit === 'HOURS' ? -1 : 1)),
    [plans.data],
  );
  const plan = sorted.find((p) => p.id === planId) ?? null;
  const config = useConfig().data;
  const destination = config?.paymentDestinations.find((d) => d.active);

  // Checking in now: closed means no check-in; an hourly pass near closing gets less time, which
  // the customer must agree to (the API wants the minutes they agreed to).
  const now = useNow(30_000);
  const closesAt = config?.today.closesAt ? new Date(config.today.closesAt).getTime() : null;
  const openNow = !!config?.today.isOpenNow && closesAt != null && closesAt > now;
  const hourly = plan?.durationUnit === 'HOURS';
  const minutesLeft = closesAt != null ? Math.max(0, Math.floor((closesAt - now) / 60_000)) : 0;
  const shortened = !!plan && hourly && openNow && minutesLeft < plan.durationValue * 60;
  const [agreedShort, setAgreedShort] = useState(false);
  const canCheckIn = openNow && (!shortened || agreedShort);
  // One idempotency key per sale attempt, reused on retry, so a timeout can't record the sale twice.
  const attempt = useRef<{ fingerprint: string; sale: DeskSale; key: string } | null>(null);

  const due = plan?.priceKobo ?? 0;
  const receivedKobo = Number.isFinite(received) ? Math.round(received * 100) : 0;
  const change = receivedKobo - due;
  const customerName = picked ? (picked.name ?? picked.email) : name.trim();
  // The API needs an email to create an account (it's also how they sign in to the app).
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const newCustomerReady = !picked && !!e164 && name.trim().length >= 2 && emailValid;
  const paymentReady = method === 'CASH' ? receivedKobo >= due && due > 0 : txn.trim().length >= 4;
  const ready = (!!picked || newCustomerReady) && !!plan && paymentReady;

  async function ensureCustomer(): Promise<Schemas['AdminUser']> {
    if (picked) return picked;
    const { data, error } = await api.POST('/v1/admin/users', {
      body: { name: name.trim(), email: email.trim(), phone: e164!, sendInvitation: true },
    });
    if (error || !data) throw error;
    client.invalidateQueries({ predicate: (q) => String(q.queryKey[1]).startsWith('/v1/admin/users') });
    setPicked(data);
    return data;
  }

  async function saveCustomerOnly() {
    setSaving(true);
    try {
      const c = await ensureCustomer();
      notifyDone(`${firstName(c.name)} is registered`, 'They can buy their plan in the app, or here once desk sales are on.');
      onClose();
    } catch (e) {
      notifyError("Couldn't save the customer", e as never);
    } finally {
      setSaving(false);
    }
  }

  async function sell(checkIn: boolean) {
    if (!plan) return;
    setSaving(true);
    try {
      const c = await ensureCustomer();
      const sale: DeskSale = {
        userId: c.id,
        planId: plan.id,
        paymentMethod: method,
        amountReceivedKobo: method === 'CASH' ? receivedKobo : due,
        transactionReference: method === 'CASH' ? undefined : txn.trim(),
        checkIn,
      };
      const fingerprint = JSON.stringify(sale);
      if (attempt.current?.fingerprint !== fingerprint) {
        const ack = checkIn && shortened ? { acknowledgedShortenedMinutes: minutesLeft } : {};
        attempt.current = { fingerprint, sale: { ...sale, ...ack }, key: crypto.randomUUID() };
      }
      // A retry resends exactly the first attempt (same key, same agreed minutes).
      await createDeskSale(attempt.current.sale, attempt.current.key);
      attempt.current = null;
      client.invalidateQueries({ predicate: (q) => String(q.queryKey[1]).startsWith('/v1/admin/') });
      notifyDone(checkIn ? `${firstName(c.name)} is checked in` : `Sold ${plan.title} to ${firstName(c.name)}`, method === 'CASH' && change > 0 ? `Give ${naira(change)} change` : undefined);
      onClose();
    } catch (e) {
      // A dropped connection may have recorded the sale; the same key makes pressing again safe.
      if (e instanceof Error) notifyError("Couldn't confirm the sale", { message: "Check the connection and press again. It won't be recorded twice." } as never);
      else notifyError("Couldn't complete the sale", e as never);
    } finally {
      setSaving(false);
    }
  }


  return {
    body: (
      <div className="space-y-6 px-6 py-5">
        <section className="space-y-2.5">
          <StepLabel n={1} hint="We'll spot existing customers by phone">Customer</StepLabel>
          {picked ? (
            <div className="flex h-12 items-center gap-3 rounded-xl bg-accent-soft pl-3 pr-2">
              <Avatar name={picked.name ?? picked.email} size="sm" />
              <p className="min-w-0 flex-1 truncate text-sm">
                <span className="font-semibold">{picked.name ?? picked.email}</span> <span className="text-fg-2">{maskPhone(picked.phone)}</span>
              </p>
              <Button size="sm" variant="ghost" onPress={() => setPicked(null)}>
                Change
              </Button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Full name *" value={name} onChange={setName} placeholder="Adaeze Nwosu" autoComplete="off" autoFocus className="sm:col-span-2" />
              <div className="space-y-2">
                <TextField label="Phone *" type="tel" inputMode="tel" autoComplete="off" value={phone} onChange={setPhone} placeholder="080XXXXXXXX" />
                {phone && !e164 && phone.replace(/\D/g, '').length >= 10 ? <p className="text-xs text-danger">That doesn&apos;t look like a Nigerian phone number.</p> : null}
              </div>
              <TextField label="Email *" type="email" inputMode="email" value={email} onChange={setEmail} placeholder="ada@example.com" description="For their account, receipts and app sign-in" />
              {match ? (
                <div className="flex min-h-11 items-center gap-2.5 rounded-[10px] bg-accent-soft pl-2.5 pr-1.5 sm:col-span-2">
                  <Avatar name={match.name ?? match.email} size="xs" />
                  <p className="min-w-0 flex-1 truncate text-[13px]">
                    <span className="font-semibold">{match.name ?? match.email}</span> <span className="text-fg-2">already has this number</span>
                  </p>
                  <Button size="sm" variant="primary" icon={Check} onPress={() => setPicked(match)}>
                    Use
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </section>

        <section className="space-y-2.5">
          <StepLabel n={2}>Initial plan</StepLabel>
          {plans.isPending ? (
            <Skeleton className="h-28 w-full" />
          ) : (
            <RadioGroup aria-label="Pass" value={planId} onChange={setPlanId} className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              {sorted.map((p) => (
                <Radio
                  key={p.id}
                  value={p.id}
                  className={cn(
                    'relative flex cursor-default flex-col gap-1 rounded-[14px] border p-3.5 outline-none transition-colors',
                    'border-line bg-surface-2 data-hovered:border-line-strong data-focus-visible:ring-2 data-focus-visible:ring-accent',
                    'data-selected:border-2 data-selected:border-accent data-selected:bg-accent-soft',
                  )}
                >
                  {({ isSelected }) => (
                    <>
                      {isSelected ? (
                        <span className="absolute right-2.5 top-2.5 flex size-5 items-center justify-center rounded-full bg-accent">
                          <Check className="size-3.5 text-on-accent" aria-hidden />
                        </span>
                      ) : null}
                      <span className="flex items-center gap-1.5 pr-6 text-sm font-semibold">
                        <PlanIcon plan={p} className="text-accent-fg" />
                        {p.title}
                      </span>
                      <span className="font-display text-xl font-semibold">{naira(p.priceKobo)}</span>
                      <span className="text-xs text-fg-3">{planMeta(p)}</span>
                    </>
                  )}
                </Radio>
              ))}
            </RadioGroup>
          )}
        </section>

        <section className="space-y-3">
          <StepLabel n={3}>Payment</StepLabel>
          <Segmented
            label="Payment method"
            value={method}
            onChange={setMethod}
            options={[
              { id: 'CASH', label: 'Cash', icon: Banknote },
              { id: 'TRANSFER', label: 'Transfer to us', icon: Landmark },
              { id: 'POS', label: 'POS card', icon: CreditCard },
            ]}
          />
          {method === 'CASH' ? (
            <div className="flex flex-wrap items-end gap-3">
              <NairaField label="Amount received" value={received} onChange={setReceived} className="w-48" />
              <div className="flex flex-wrap gap-2 pb-1">
                {due > 0
                  ? quickAmounts(due).map((a, i) => (
                      <Button key={a} size="sm" className="rounded-full" onPress={() => setReceived(a / 100)}>
                        {i === 0 ? 'Exact' : naira(a)}
                      </Button>
                    ))
                  : null}
              </div>
              <div className="ml-auto text-right">
                <p className="text-xs text-fg-3">Change to give</p>
                <p className={cn('font-display text-[26px] font-semibold', change < 0 ? 'text-danger' : 'text-accent-fg')}>
                  {due && receivedKobo ? (change < 0 ? `${naira(-change)} short` : naira(change)) : '—'}
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {method === 'TRANSFER' && destination ? (
                <DetailRows>
                  <DetailRow label="Bank">{destination.bankName}</DetailRow>
                  <DetailRow
                    label="Account"
                    action={
                      <IconButton
                        icon={Copy}
                        label="Copy account number"
                        size="sm"
                        onPress={async () => {
                          await navigator.clipboard.writeText(destination.accountNumber);
                          toast('Account number copied', { duration: 1500 });
                        }}
                      />
                    }
                  >
                    {destination.accountNumber}
                  </DetailRow>
                  <DetailRow label="Name">{destination.accountName}</DetailRow>
                  <DetailRow label="Amount">{plan ? naira(due) : '—'}</DetailRow>
                </DetailRows>
              ) : null}
              <TextField
                label={method === 'TRANSFER' ? 'Bank transaction ID (once it arrives)' : 'POS transaction reference'}
                value={txn}
                onChange={setTxn}
                mono
                placeholder={method === 'TRANSFER' ? 'Paste from your bank app' : 'From the POS slip'}
              />
            </div>
          )}
        </section>

        {DESK_SALES_ENABLED && plan && !openNow ? (
          <Notice tone="neutral" icon={DoorClosed} title="We're closed, so check-in is off">
            You can still register and sell. They can check in when we&apos;re open.
          </Notice>
        ) : null}
        {DESK_SALES_ENABLED && plan && shortened ? (
          <div className="space-y-2.5">
            <Notice tone="warning" icon={TriangleAlert} title={`Only ${span(minutesLeft * 60_000)} before closing at ${time(config?.today.closesAt)}`}>
              Checking in now cuts their {plan.title} by {span((plan.durationValue * 60 - minutesLeft) * 60_000)}. Unstarted passes don&apos;t expire, so they can
              also start it another day.
            </Notice>
            <ConfirmCheckbox isSelected={agreedShort} onChange={setAgreedShort}>
              Customer agrees to the shorter time
            </ConfirmCheckbox>
          </div>
        ) : null}
      </div>
    ),
    footer: (
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {!DESK_SALES_ENABLED ? (
          <Notice tone="neutral" icon={Info} title="Taking payment here needs an API update" className="py-2.5 md:flex-1">
            Register them now. They can buy their plan in the app until then.
          </Notice>
        ) : (
          <div className="min-w-0 md:flex-1">
            <p className="truncate text-sm font-semibold">{plan && customerName ? `${plan.title} for ${customerName}` : 'Pick a customer and a pass'}</p>
            <p className="text-xs text-fg-3">{method === 'CASH' ? 'Cash' : method === 'POS' ? 'POS card' : 'Bank transfer'}{plan ? ` · ${naira(due)}` : ''}</p>
          </div>
        )}
        <div className="flex gap-2 max-md:[&>*]:flex-1">
          <Button onPress={onClose}>Cancel</Button>
          {DESK_SALES_ENABLED ? (
            <>
              <Button isDisabled={!ready || saving} onPress={() => sell(false)}>
                {picked ? 'Sell only' : 'Register only'}
              </Button>
              <Button variant="primary" icon={LogIn} isDisabled={!ready || !canCheckIn} isPending={saving} onPress={() => sell(true)}>
                {picked ? 'Sell & Check In' : 'Register & Check In'}
              </Button>
            </>
          ) : (
            <Button variant="primary" icon={UserPlus} isDisabled={!!picked || !newCustomerReady} isPending={saving} onPress={saveCustomerOnly}>
              Register customer
            </Button>
          )}
        </div>
      </div>
    ),
  };
}

function SellContent({ onClose }: { onClose: () => void }) {
  const { body, footer } = useSellForm({ onClose });
  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto">{body}</div>
      <div className="border-t border-line px-6 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))]">{footer}</div>
    </>
  );
}

/** The original Walk-In Registration: register a walk-in, pick their first plan, take payment, check in. */
export function SellDialog() {
  const [open, setOpen] = useSellParam();
  const close = () => setOpen(false);
  return (
    <ResponsiveDialog isOpen={open} onOpenChange={(o) => (o ? setOpen(true) : close())} title="Walk-In Registration" description="Register a new customer at the front desk" width={820}>
      <div className="flex min-h-0 flex-col">{open ? <SellContent onClose={close} /> : null}</div>
    </ResponsiveDialog>
  );
}
