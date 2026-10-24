'use client';

import { parseDate, type CalendarDate } from '@internationalized/date';
import { format, parse } from 'date-fns';
import { CalendarCheck, CalendarPlus, Ellipsis, Landmark, Palette, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Radio, RadioGroup, Switch } from 'react-aria-components';
import { ThemePicker } from '@/components/shell/me-menu';
import { Button, IconButton } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ActionItem, ActionMenu } from '@/components/ui/menu';
import { DetailRow, DetailRows, Notice } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { DatePicker } from './date-picker';
import { badDays, clock, DAYS, validEmail, type DayKey, type Destination, type Draft, type LatePolicy, type Override } from './draft';

export interface SectionProps {
  draft: Draft;
  update: (fn: (d: Draft) => Draft) => void;
}

export function SectionTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <h2 className="font-display text-base font-semibold">{title}</h2>
      {children ? <p className="text-[13px] leading-relaxed text-fg-2">{children}</p> : null}
    </div>
  );
}

const timeInput =
  'h-9 w-[124px] rounded-lg border border-line bg-surface-2 px-2.5 text-sm font-medium text-fg outline-none [color-scheme:inherit] focus:border-accent focus:ring-1 focus:ring-accent touch:h-11';

function OpenSwitch({ isOpen, onChange, label }: { isOpen: boolean; onChange: (open: boolean) => void; label: string }) {
  return (
    <Switch isSelected={isOpen} onChange={onChange} aria-label={label} className="group flex cursor-default items-center outline-none">
      {({ isSelected, isFocusVisible }) => (
        <span
          className={cn(
            'flex h-6 w-10 items-center rounded-full p-[3px] transition-colors touch:h-7 touch:w-12',
            isSelected ? 'justify-end bg-accent' : 'justify-start bg-surface-3',
            isFocusVisible && 'ring-2 ring-accent ring-offset-2 ring-offset-bg',
          )}
        >
          <span className={cn('size-[18px] rounded-full touch:size-[22px]', isSelected ? 'bg-on-accent' : 'bg-fg-3')} />
        </span>
      )}
    </Switch>
  );
}

const dateLabel = (iso: string) => format(parse(iso, 'yyyy-MM-dd', new Date()), 'EEE d MMM yyyy');

function HolidayDialog({ isOpen, onOpenChange, today, existing, onAdd }: { isOpen: boolean; onOpenChange: (o: boolean) => void; today: string; existing: string[]; onAdd: (o: Override) => void }) {
  const [date, setDate] = useState<CalendarDate | null>(null);
  const [mode, setMode] = useState<'closed' | 'hours'>('closed');
  const [open, setOpen] = useState('10:00');
  const [close, setClose] = useState('16:00');
  const [note, setNote] = useState('');
  const iso = date?.toString() ?? '';
  const duplicate = !!iso && existing.includes(iso);
  const hoursBad = mode === 'hours' && close <= open;
  const ready = !!iso && !duplicate && !hoursBad;

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Add a holiday or special day"
      description="It replaces the normal weekly hours for that date only."
      width={520}
      footer={
        <div className="flex justify-end gap-2">
          <Button onPress={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            icon={CalendarPlus}
            isDisabled={!ready}
            onPress={() => {
              onAdd(mode === 'closed' ? { date: iso, closed: true, note: note.trim() || undefined } : { date: iso, open, close, note: note.trim() || undefined });
              onOpenChange(false);
            }}
          >
            Add date
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 py-5">
        <DatePicker label="Date" value={date} onChange={setDate} minValue={parseDate(today)} isInvalid={duplicate} errorMessage="That date already has its own hours. Remove it first to change it." />
        <Segmented
          label="That day"
          value={mode}
          onChange={setMode}
          options={[
            { id: 'closed', label: 'Closed all day' },
            { id: 'hours', label: 'Different hours' },
          ]}
        />
        {mode === 'hours' ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 text-[13px] text-fg-2">
              Opens <input type="time" step={900} value={open} onChange={(e) => setOpen(e.target.value)} className={timeInput} />
            </label>
            <label className="flex items-center gap-2 text-[13px] text-fg-2">
              Closes <input type="time" step={900} value={close} onChange={(e) => setClose(e.target.value)} className={timeInput} />
            </label>
            {hoursBad ? <p className="w-full text-xs text-danger">Closing has to be after opening.</p> : null}
          </div>
        ) : null}
        <TextField label="Note (optional)" value={note} onChange={setNote} placeholder="e.g. Easter Monday, maintenance" />
      </div>
    </ResponsiveDialog>
  );
}

export function HoursSection({ draft, update, today }: SectionProps & { today: string }) {
  const [adding, setAdding] = useState(false);
  const bad = badDays(draft);
  const upcoming = draft.overrides.filter((o) => o.date >= today);
  const setDay = (key: DayKey, value: Draft['weekly'][DayKey]) => update((d) => ({ ...d, weekly: { ...d.weekly, [key]: value } }));

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <SectionTitle title="Weekly hours">Normal opening hours, in Lagos time. Check-in only works while you&apos;re open.</SectionTitle>
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {DAYS.map(({ key, label }) => {
            const h = draft.weekly[key];
            const open = h !== 'closed';
            return (
              <div key={key} className="flex min-h-[56px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
                <span className="w-24 text-sm font-medium">{label}</span>
                <OpenSwitch isOpen={open} label={`${label} open`} onChange={(v) => setDay(key, v ? { open: '09:00', close: '20:00' } : 'closed')} />
                {open ? (
                  <div className="flex items-center gap-2">
                    <input type="time" step={900} aria-label={`${label} opens`} value={h.open} onChange={(e) => setDay(key, { ...h, open: e.target.value })} className={timeInput} />
                    <span className="text-xs text-fg-3">to</span>
                    <input type="time" step={900} aria-label={`${label} closes`} value={h.close} onChange={(e) => setDay(key, { ...h, close: e.target.value })} className={cn(timeInput, bad.includes(key) && 'border-danger')} />
                  </div>
                ) : (
                  <span className="text-sm text-fg-3">Closed all day</span>
                )}
                {bad.includes(key) ? <span className="w-full text-xs text-danger">Closing has to be after opening.</span> : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <SectionTitle title="Holidays & special days">Dates that don&apos;t follow the weekly hours.</SectionTitle>
          <Button icon={Plus} size="sm" onPress={() => setAdding(true)}>
            Add date
          </Button>
        </div>
        {upcoming.length ? (
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {upcoming.map((o) => (
              <div key={o.date} className="flex min-h-[52px] items-center gap-3 py-2 pl-4 pr-2">
                <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                  <p className="text-sm font-semibold sm:w-44">
                    {dateLabel(o.date)}
                    {o.date === today ? <span className="ml-1.5 text-xs font-medium text-accent-fg">Today</span> : null}
                  </p>
                  <p className={cn('text-sm sm:w-40', o.closed ? 'text-danger' : 'text-fg')}>{o.closed ? 'Closed' : `${clock(o.open)} – ${clock(o.close)}`}</p>
                  {o.note ? <p className="truncate text-[13px] text-fg-3 sm:flex-1">{o.note}</p> : null}
                </div>
                <ActionMenu label={`Actions for ${dateLabel(o.date)}`} trigger={<IconButton icon={Ellipsis} label="More actions" size="sm" />}>
                  <ActionItem id="remove" icon={Trash2} danger onAction={() => update((d) => ({ ...d, overrides: d.overrides.filter((x) => x.date !== o.date) }))}>
                    Remove this date
                  </ActionItem>
                </ActionMenu>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-fg-3">No holidays coming up. Add one so check-in is off that day.</div>
        )}
      </section>
      {adding ? (
        <HolidayDialog
          isOpen
          onOpenChange={setAdding}
          today={today}
          existing={draft.overrides.map((o) => o.date)}
          onAdd={(o) => update((d) => ({ ...d, overrides: [...d.overrides, o].sort((a, b) => a.date.localeCompare(b.date)) }))}
        />
      ) : null}
    </div>
  );
}

const POLICIES: { id: LatePolicy; title: string; body: string }[] = [
  {
    id: 'ALLOW_SHORTENED_WITH_ACK',
    title: 'Let them start, with less time',
    body: "If an hourly pass would run past closing, they can still start it. Their time ends at closing, and staff must confirm the customer agrees first.",
  },
  {
    id: 'BLOCK_LATE_ACTIVATION',
    title: "Don't start it today",
    body: "If an hourly pass would run past closing, it can't be started today. It stays unused for another day.",
  },
];

export function RulesSection({ draft, update }: SectionProps) {
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <SectionTitle title="Arriving late on an hourly pass">What happens when there isn&apos;t enough time left before closing.</SectionTitle>
        <RadioGroup
          aria-label="Late arrival on an hourly pass"
          value={draft.lateHourlyPolicy}
          onChange={(v) => update((d) => ({ ...d, lateHourlyPolicy: v as LatePolicy }))}
          className="grid gap-3 md:grid-cols-2"
        >
          {POLICIES.map((p) => (
            <Radio
              key={p.id}
              value={p.id}
              className={cn(
                'flex cursor-default items-start gap-3 rounded-2xl border p-4 outline-none transition-colors',
                'border-line bg-surface data-hovered:border-line-strong data-focus-visible:ring-2 data-focus-visible:ring-accent',
                'data-selected:border-accent data-selected:bg-accent-soft',
              )}
            >
              {({ isSelected }) => (
                <>
                  <span className={cn('mt-0.5 size-[18px] shrink-0 rounded-full border', isSelected ? 'border-[5px] border-accent' : 'border-line-strong')} />
                  <span>
                    <span className="block text-sm font-semibold">{p.title}</span>
                    <span className="mt-1 block text-[13px] leading-relaxed text-fg-2">{p.body}</span>
                  </span>
                </>
              )}
            </Radio>
          ))}
        </RadioGroup>
      </section>
      <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface-2 p-4">
        <CalendarCheck className="mt-px size-[18px] shrink-0 text-accent-fg" aria-hidden />
        <p className="text-[13px] leading-relaxed text-fg-2">
          <span className="font-semibold text-fg">Multi-day passes count only the days customers come in.</span> A 10-Day Pass is 10 visits, whenever they come. Coming back on the same day doesn&apos;t use another.
        </p>
      </div>
    </div>
  );
}

function BankDialog({ current, isOpen, onOpenChange, onUse }: { current: Destination | undefined; isOpen: boolean; onOpenChange: (o: boolean) => void; onUse: (d: Pick<Destination, 'bankName' | 'accountName' | 'accountNumber'>) => void }) {
  const [bankName, setBankName] = useState(current?.bankName ?? '');
  const [accountName, setAccountName] = useState(current?.accountName ?? '');
  const [number, setNumber] = useState('');
  const [again, setAgain] = useState('');
  const [confirming, setConfirming] = useState(false);
  const digits = number.replace(/\s/g, '');
  const numberOk = /^\d{10}$/.test(digits);
  const match = digits === again.replace(/\s/g, '');
  const ready = bankName.trim().length >= 2 && accountName.trim().length >= 2 && numberOk && match;

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={confirming ? 'Use this account?' : current ? 'Change the bank account' : 'Add a bank account'}
      description={confirming ? undefined : 'Type the account number twice so a typo can’t send payments to the wrong account.'}
      width={540}
      footer={
        <div className="flex justify-end gap-2">
          <Button onPress={() => (confirming ? setConfirming(false) : onOpenChange(false))}>{confirming ? 'Back' : 'Cancel'}</Button>
          {confirming ? (
            <Button
              variant="primary"
              icon={Landmark}
              onPress={() => {
                onUse({ bankName: bankName.trim(), accountName: accountName.trim(), accountNumber: digits });
                onOpenChange(false);
              }}
            >
              Use this account
            </Button>
          ) : (
            <Button variant="primary" isDisabled={!ready} onPress={() => setConfirming(true)}>
              Continue
            </Button>
          )}
        </div>
      }
    >
      {confirming ? (
        <div className="space-y-4 px-6 py-5">
          <DetailRows>
            <DetailRow label="Bank">{bankName.trim()}</DetailRow>
            <DetailRow label="Account">{digits}</DetailRow>
            <DetailRow label="Name">{accountName.trim()}</DetailRow>
          </DetailRows>
          <Notice tone="warning" icon={TriangleAlert} title="Customers see this account at checkout">
            Once you save, every new order tells customers to pay into this account. Orders placed before keep the account they were given.
          </Notice>
        </div>
      ) : (
        <div className="space-y-4 px-6 py-5">
          <TextField label="Bank" value={bankName} onChange={setBankName} placeholder="e.g. Zenith Bank" />
          <TextField label="Account name" value={accountName} onChange={setAccountName} placeholder="As it appears on the account" />
          <TextField
            label="Account number"
            value={number}
            onChange={setNumber}
            inputMode="numeric"
            mono
            placeholder="10 digits"
            isInvalid={!!digits && !numberOk}
            errorMessage="Nigerian account numbers have 10 digits."
          />
          <TextField
            label="Account number again"
            value={again}
            onChange={setAgain}
            inputMode="numeric"
            mono
            isInvalid={!!again && !match}
            errorMessage="The two numbers don't match."
          />
        </div>
      )}
    </ResponsiveDialog>
  );
}

export function BankSection({ draft, update }: SectionProps) {
  const [editing, setEditing] = useState(false);
  const active = draft.destinations.find((d) => d.active);
  const inactive = draft.destinations.filter((d) => !d.active);

  return (
    <div className="space-y-4">
      <SectionTitle title="Receiving bank account">Customers are told to pay into this account when they buy a pass in the app.</SectionTitle>
      {active ? (
        <DetailRows className="bg-surface">
          <DetailRow label="Bank">{active.bankName}</DetailRow>
          <DetailRow label="Account" mono>
            {active.accountNumber}
          </DetailRow>
          <DetailRow label="Name">{active.accountName}</DetailRow>
        </DetailRows>
      ) : (
        <Notice tone="warning" icon={TriangleAlert} title="No account set">
          Customers can&apos;t pay by transfer until you add one.
        </Notice>
      )}
      <Button icon={Landmark} onPress={() => setEditing(true)}>
        {active ? 'Change account…' : 'Add account…'}
      </Button>
      {inactive.length ? (
        <p className="text-xs text-fg-3">
          {inactive.length} older account{inactive.length > 1 ? 's are' : ' is'} kept for past orders and not shown to customers.
        </p>
      ) : null}
      {editing ? (
        <BankDialog
          current={active}
          isOpen
          onOpenChange={setEditing}
          onUse={(details) =>
            update((d) => {
              const target = d.destinations.find((x) => x.active);
              if (target) return { ...d, destinations: d.destinations.map((x) => (x.id === target.id ? { ...x, ...details } : x)) };
              return { ...d, destinations: [...d.destinations, { id: 'primary', active: true, ...details }] };
            })
          }
        />
      ) : null}
    </div>
  );
}

export function SupportSection({ draft, update }: SectionProps) {
  const set = (key: keyof Draft['support']) => (v: string) => update((d) => ({ ...d, support: { ...d.support, [key]: v } }));
  return (
    <div className="space-y-4">
      <SectionTitle title="Support contacts">Shown to customers in the app when they need help.</SectionTitle>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          value={draft.support.email}
          onChange={set('email')}
          placeholder="help@…"
          isInvalid={!validEmail(draft.support.email)}
          errorMessage="That doesn't look like an email address."
          className="md:col-span-2"
        />
        <TextField label="Phone" type="tel" inputMode="tel" value={draft.support.phone} onChange={set('phone')} placeholder="0800 000 0000" />
        <TextField label="WhatsApp" type="tel" inputMode="tel" value={draft.support.whatsapp} onChange={set('whatsapp')} placeholder="0800 000 0000" />
      </div>
    </div>
  );
}

export function AppearanceSection() {
  return (
    <div className="space-y-4">
      <SectionTitle title="Appearance">Brand uses Megatron&apos;s greens. Device follows this device&apos;s light or dark setting.</SectionTitle>
      <ThemePicker block />
      <p className="flex items-center gap-2 text-xs text-fg-3">
        <Palette className="size-3.5" aria-hidden /> Only changes this device. Nothing to save.
      </p>
    </div>
  );
}

