'use client';

import { parseDate, type CalendarDate } from '@internationalized/date';
import { format, parse } from 'date-fns';
import { CalendarCheck, DoorClosed, DoorOpen, Landmark, Lock, Palette, Plus, RotateCcw, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Switch } from 'react-aria-components';
import { ThemePicker } from '@/components/shell/me-menu';
import { actionsClass } from '@/components/ui/actions';
import { Button, IconButton } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/field';
import { Notice } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import type { Schemas } from '@/lib/api/client';
import { time } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DatePicker } from '@/components/ui/date-picker';
import { activeAccount, badDays, clock, DAYS, digitsOnly, validAccountNumber, validEmail, type DayKey, type Draft, type Override } from './draft';

export interface SectionProps {
  draft: Draft;
  update: (fn: (d: Draft) => Draft) => void;
}

export function SectionTitle({ title, children, right }: { title: React.ReactNode; children?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="min-w-0 flex-1 space-y-1">
        <h2 className="flex flex-wrap items-center gap-2 font-display text-base font-semibold">{title}</h2>
        {children ? <p className="max-w-2xl text-[13px] leading-relaxed text-fg-2">{children}</p> : null}
      </div>
      {right}
    </div>
  );
}

const timeInput =
  'h-9 w-[124px] rounded-lg border border-line bg-surface-2 px-2.5 text-sm font-medium text-fg outline-none [color-scheme:inherit] focus:border-accent focus:ring-1 focus:ring-accent touch:h-11';

export function ToggleSwitch({ isSelected, onChange, label }: { isSelected: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <Switch isSelected={isSelected} onChange={onChange} aria-label={label} className="group flex shrink-0 cursor-default items-center outline-none">
      {({ isSelected: on, isFocusVisible }) => (
        <span
          className={cn(
            'flex h-6 w-11 items-center rounded-full p-[3px] transition-colors touch:h-7 touch:w-12',
            on ? 'justify-end bg-accent' : 'justify-start bg-surface-3',
            isFocusVisible && 'ring-2 ring-accent ring-offset-2 ring-offset-bg',
          )}
        >
          <span className={cn('size-[18px] rounded-full shadow-sm touch:size-[22px]', on ? 'bg-on-accent' : 'bg-fg-3')} />
        </span>
      )}
    </Switch>
  );
}

const dateLabel = (iso: string) => format(parse(iso, 'yyyy-MM-dd', new Date()), 'EEE d MMM yyyy');

// ---------------------------------------------------------------- Schedule tab

/** Extra: close for the rest of today in one step (power cut, emergency). Saved straight away. */
export function TodayCard({ config, onClose, onReopen, pending }: { config: Schemas['AdminConfig']; onClose: () => void; onReopen: () => void; pending: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const today = config.today;
  const closedOverride = (config.schedule.overrides ?? []).find((o) => o.date === today.date && o.closed === true);

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-surface p-4">
      {closedOverride ? <DoorClosed className="size-5 text-danger" aria-hidden /> : <DoorOpen className={cn('size-5', today.open ? 'text-success' : 'text-fg-3')} aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">
          {closedOverride ? 'Closed today' : today.open ? `Open today · ${time(today.opensAt)} – ${time(today.closesAt)}` : 'Closed today (weekly hours)'}
        </p>
        <p className="text-[13px] text-fg-2">
          {closedOverride
            ? `Check-in is off for the rest of today${typeof closedOverride.note === 'string' && closedOverride.note ? `: ${closedOverride.note}` : '.'}`
            : today.open
              ? 'Power cut or emergency? Close now and check-in stops straight away.'
              : 'Change the weekly hours below if that’s wrong.'}
        </p>
      </div>
      {closedOverride ? (
        <Button icon={RotateCcw} isPending={pending} onPress={onReopen}>
          Reopen today
        </Button>
      ) : today.open ? (
        <Button variant="danger-soft" icon={DoorClosed} onPress={() => setConfirm(true)}>
          Close today now…
        </Button>
      ) : null}
      <ResponsiveDialog
        isOpen={confirm}
        onOpenChange={setConfirm}
        title="Close for the rest of today?"
        width={500}
        footer={
          <div className={actionsClass}>
            <Button onPress={() => setConfirm(false)}>Stay open</Button>
            <Button
              variant="danger-solid"
              icon={DoorClosed}
              isPending={pending}
              onPress={() => {
                onClose();
                setConfirm(false);
              }}
            >
              Close today
            </Button>
          </div>
        }
      >
        <div className="space-y-3 px-6 py-5 text-sm leading-relaxed text-fg-2">
          <p>Check-in stops straight away and the app shows you&apos;re closed today. This is saved right now, separately from any other changes.</p>
          <p>Passes that already started keep the end times they were given. You can reopen later today.</p>
        </div>
      </ResponsiveDialog>
    </div>
  );
}

export function WeeklyHours({ draft, update }: SectionProps) {
  const bad = badDays(draft);
  const setDay = (key: DayKey, value: Draft['weekly'][DayKey]) => update((d) => ({ ...d, weekly: { ...d.weekly, [key]: value } }));

  return (
    <section className="space-y-4">
      <SectionTitle title="Weekly operating hours">Normal open and close hours for each day, in Lagos time. Check-in only works while you&apos;re open.</SectionTitle>
      <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {DAYS.map(({ key, label }) => {
          const h = draft.weekly[key];
          const open = h !== 'closed';
          return (
            <div key={key} className="flex min-h-[56px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
              <span className="w-28 text-sm font-medium">{label}</span>
              <div className="flex items-center gap-2.5">
                <ToggleSwitch isSelected={open} label={`${label} open`} onChange={(v) => setDay(key, v ? { open: '09:00', close: '20:00' } : 'closed')} />
                <span className={cn('w-[104px] text-[13px] font-medium', open ? 'text-success' : 'text-danger')}>{open ? 'Open' : 'Closed all day'}</span>
              </div>
              {open ? (
                <div className="flex items-center gap-2 sm:ml-auto">
                  <input type="time" step={900} aria-label={`${label} opens`} value={h.open} onChange={(e) => setDay(key, { ...h, open: e.target.value })} className={timeInput} />
                  <span className="text-xs text-fg-3">to</span>
                  <input
                    type="time"
                    step={900}
                    aria-label={`${label} closes`}
                    value={h.close}
                    onChange={(e) => setDay(key, { ...h, close: e.target.value })}
                    className={cn(timeInput, bad.includes(key) && 'border-danger')}
                  />
                </div>
              ) : null}
              {bad.includes(key) ? <span className="w-full text-xs text-danger sm:text-right">Closing has to be after opening.</span> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** His inline "New date override" form: date, closed or custom hours, optional note. */
function AddOverrideForm({ today, existing, onAdd, onCancel }: { today: string; existing: string[]; onAdd: (o: Override) => void; onCancel: () => void }) {
  const [date, setDate] = useState<CalendarDate | null>(null);
  const [mode, setMode] = useState<'closed' | 'hours'>('closed');
  const [open, setOpen] = useState('09:00');
  const [close, setClose] = useState('16:00');
  const [note, setNote] = useState('');
  const iso = date?.toString() ?? '';
  const duplicate = !!iso && existing.includes(iso);
  const hoursBad = mode === 'hours' && close <= open;
  const ready = !!iso && !duplicate && !hoursBad;

  return (
    <div className="space-y-4 rounded-2xl border border-line-strong bg-surface-2 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.06em] text-accent-fg">New date override</h3>
        <Button size="sm" variant="ghost" onPress={onCancel}>
          Cancel
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <DatePicker label="Date" value={date} onChange={setDate} minValue={parseDate(today)} isInvalid={duplicate} errorMessage="That date already has an override. Remove it first to change it." />
        <div className="space-y-1.5">
          <p className="text-[13px] font-medium text-fg-2">Operating status</p>
          <Segmented
            label="Operating status"
            value={mode}
            onChange={setMode}
            block
            options={[
              { id: 'closed', label: 'Closed all day' },
              { id: 'hours', label: 'Custom hours' },
            ]}
          />
        </div>
      </div>
      {mode === 'hours' ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 text-[13px] text-fg-2">
            Open <input type="time" step={900} value={open} onChange={(e) => setOpen(e.target.value)} className={timeInput} />
          </label>
          <label className="flex items-center gap-2 text-[13px] text-fg-2">
            Close <input type="time" step={900} value={close} onChange={(e) => setClose(e.target.value)} className={cn(timeInput, hoursBad && 'border-danger')} />
          </label>
          {hoursBad ? <p className="w-full text-xs text-danger">Closing has to be after opening.</p> : null}
        </div>
      ) : null}
      <TextField label="Reason / note (optional)" value={note} onChange={setNote} placeholder="e.g. Easter holiday, facility maintenance" />
      <div className={cn(actionsClass, 'border-t border-line pt-3')}>
        <Button variant="ghost" onPress={onCancel}>
          Cancel
        </Button>
        <Button
          variant="primary"
          icon={CalendarCheck}
          isDisabled={!ready}
          onPress={() => onAdd(mode === 'closed' ? { date: iso, closed: true, note: note.trim() || undefined } : { date: iso, open, close, note: note.trim() || undefined })}
        >
          Confirm override
        </Button>
      </div>
    </div>
  );
}

export function Overrides({ draft, update, today }: SectionProps & { today: string }) {
  const [adding, setAdding] = useState(false);
  const remove = (date: string) => update((d) => ({ ...d, overrides: d.overrides.filter((x) => x.date !== date) }));

  return (
    <section className="space-y-4">
      <SectionTitle
        title="Holiday & special date overrides"
        right={
          adding ? null : (
            <Button icon={Plus} size="sm" onPress={() => setAdding(true)}>
              Add override
            </Button>
          )
        }
      >
        One-off exceptions, like public holidays or early closures, for specific dates.
      </SectionTitle>

      {adding ? (
        <AddOverrideForm
          today={today}
          existing={draft.overrides.map((o) => o.date)}
          onCancel={() => setAdding(false)}
          onAdd={(o) => {
            update((d) => ({ ...d, overrides: [...d.overrides, o].sort((a, b) => a.date.localeCompare(b.date)) }));
            setAdding(false);
          }}
        />
      ) : null}

      {draft.overrides.length ? (
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {draft.overrides.map((o) => {
            const past = o.date < today;
            return (
              <div key={o.date} className={cn('flex min-h-[52px] items-center gap-3 py-2 pl-4 pr-2', past && 'opacity-60')}>
                <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                  <p className="text-sm font-semibold sm:w-44">
                    {dateLabel(o.date)}
                    {o.date === today ? <span className="ml-1.5 text-xs font-medium text-accent-fg">Today</span> : past ? <span className="ml-1.5 text-xs font-medium text-fg-3">Past</span> : null}
                  </p>
                  <p className={cn('text-sm sm:w-44', o.closed ? 'font-semibold text-danger' : 'text-success')}>{o.closed ? 'Closed' : `Open ${clock(o.open)} – ${clock(o.close)}`}</p>
                  {o.note ? <p className="truncate text-[13px] text-fg-3 sm:flex-1">{o.note}</p> : null}
                </div>
                <IconButton icon={Trash2} label={`Remove the override for ${dateLabel(o.date)}`} size="sm" onPress={() => remove(o.date)} className="text-fg-3 data-hovered:text-danger" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-[13px] text-fg-3">
          No holiday overrides. The normal weekly hours apply every day.
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Policies tab

/** Multi-day passes count only the days customers come in. It's how the business works, not a setting. */
export function DayCounting() {
  return (
    <section className="space-y-3">
      <SectionTitle
        title={
          <>
            Day counting <Chip tone="accent" icon={Lock}>Attendance days</Chip>
          </>
        }
      >
        A multi-day pass only uses a day when the customer checks in. A 10-Day Pass is 10 visits, whenever they come, and unused days wait for them. Coming back on the
        same day doesn&apos;t use another.
      </SectionTitle>
    </section>
  );
}

export function LatePolicy({ draft, update }: SectionProps) {
  const allow = draft.lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK';
  return (
    <section className="space-y-3">
      <SectionTitle
        title={
          <>
            Late arrival on an hourly pass
            <Chip tone={allow ? 'success' : 'danger'}>{allow ? 'Allow with agreement' : 'Block late check-in'}</Chip>
          </>
        }
        right={
          <ToggleSwitch
            isSelected={allow}
            label="Allow late check-in with a shorter time"
            onChange={(on) => update((d) => ({ ...d, lateHourlyPolicy: on ? 'ALLOW_SHORTENED_WITH_ACK' : 'BLOCK_LATE_ACTIVATION' }))}
          />
        }
      >
        {allow
          ? 'If an hourly pass would run past closing, the customer can still start it. Their time ends at closing, and staff confirm the customer agrees first.'
          : "If an hourly pass would run past closing, it can't be started today. It stays unused for another day."}
      </SectionTitle>
    </section>
  );
}

/**
 * His three fields. Extra: when the account number changes, it has to be typed twice,
 * so a typo can't send customers' payments to the wrong account.
 */
export function BankAccount({ draft, update, savedNumber, again, setAgain }: SectionProps & { savedNumber: string; again: string; setAgain: (v: string) => void }) {
  const account = activeAccount(draft);
  const number = account?.accountNumber ?? '';
  const changedNumber = digitsOnly(number) !== digitsOnly(savedNumber);
  const set = (key: 'bankName' | 'accountName' | 'accountNumber') => (value: string) =>
    update((d) => {
      const target = activeAccount(d);
      if (target) return { ...d, destinations: d.destinations.map((x) => (x.id === target.id ? { ...x, [key]: value } : x)) };
      return { ...d, destinations: [...d.destinations, { id: 'primary', active: true, bankName: '', accountName: '', accountNumber: '', [key]: value }] };
    });

  return (
    <section className="space-y-4">
      <SectionTitle
        title={
          <>
            <Landmark className="size-4 text-accent-fg" aria-hidden /> Receiving bank account
          </>
        }
      >
        The account customers are told to pay into when they buy a pass in the app.
      </SectionTitle>
      {!account ? (
        <Notice tone="warning" icon={TriangleAlert} title="No account set">
          Customers can&apos;t pay by transfer until you add one.
        </Notice>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField label="Bank name" value={account?.bankName ?? ''} onChange={set('bankName')} placeholder="e.g. Zenith Bank" />
        <TextField label="Account name" value={account?.accountName ?? ''} onChange={set('accountName')} placeholder="As it appears on the account" />
        <TextField
          label="Account number"
          value={number}
          onChange={set('accountNumber')}
          inputMode="numeric"
          mono
          placeholder="10 digits"
          isInvalid={!!number && !validAccountNumber(number)}
          errorMessage="Nigerian account numbers have 10 digits."
        />
      </div>
      {changedNumber && number ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="Account number again"
            value={again}
            onChange={setAgain}
            inputMode="numeric"
            mono
            className="sm:col-start-3"
            isInvalid={!!again && digitsOnly(again) !== digitsOnly(number)}
            errorMessage="The two numbers don't match."
            description="Type it once more to confirm."
          />
          <Notice tone="warning" icon={TriangleAlert} title="Customers see this account at checkout" className="sm:col-span-2 sm:row-start-1">
            Once you save, every new order tells customers to pay into this account. Orders placed before keep the account they were given.
          </Notice>
        </div>
      ) : null}
    </section>
  );
}

export function SupportContacts({ draft, update }: SectionProps) {
  const set = (key: keyof Draft['support']) => (v: string) => update((d) => ({ ...d, support: { ...d.support, [key]: v } }));
  return (
    <section className="space-y-4">
      <SectionTitle title="Customer support contacts">Shown to customers in the app and in emails when they need help.</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label="Support email"
          type="email"
          inputMode="email"
          value={draft.support.email}
          onChange={set('email')}
          placeholder="help@…"
          isInvalid={!validEmail(draft.support.email)}
          errorMessage="That doesn't look like an email address."
        />
        <TextField label="Phone number" type="tel" inputMode="tel" value={draft.support.phone} onChange={set('phone')} placeholder="0800 000 0000" />
        <TextField label="WhatsApp line" type="tel" inputMode="tel" value={draft.support.whatsapp} onChange={set('whatsapp')} placeholder="0800 000 0000" />
      </div>
    </section>
  );
}

/** Extra: this device's theme. Not part of Save. */
export function Appearance() {
  return (
    <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
      <SectionTitle
        title={
          <>
            <Palette className="size-4 text-accent-fg" aria-hidden /> Appearance (this device)
          </>
        }
      >
        Light is white with Megatron green. Brand uses Megatron&apos;s dark greens. Device follows this device&apos;s light or dark setting. Applies straight away, nothing to save.
      </SectionTitle>
      <ThemePicker block />
    </section>
  );
}
