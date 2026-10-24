'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarClock, ChevronLeft, ChevronRight, DoorClosed, DoorOpen, LifeBuoy, Palette, RotateCcw, ShieldCheck, TriangleAlert, Landmark, Check, type LucideIcon } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { AppearanceSection, BankSection, HoursSection, RulesSection, SupportSection } from '@/components/settings/sections';
import { badDays, changedSections, fromConfig, SECTION_LABELS, toPatch, validEmail, type Draft, type Override, type SectionId } from '@/components/settings/draft';
import { Button } from '@/components/ui/button';
import { Notice, SectionLabel, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api, type Schemas } from '@/lib/api/client';
import { useShell } from '@/lib/device';
import { time } from '@/lib/format';
import { useConfig } from '@/lib/queries';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const SECTIONS = ['hours', 'rules', 'bank', 'support', 'appearance'] as const;
const ICONS: Record<SectionId, LucideIcon> = { hours: CalendarClock, rules: ShieldCheck, bank: Landmark, support: LifeBuoy, appearance: Palette };

function withoutToday(list: Override[], today: string) {
  return list.filter((o) => o.date !== today);
}

function TodayCard({
  config,
  onClose,
  onReopen,
  pending,
}: {
  config: Schemas['AdminConfig'];
  onClose: () => void;
  onReopen: () => void;
  pending: boolean;
}) {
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
          <div className="flex justify-end gap-2">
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

function SectionContent({ id, draft, update, config, onCloseToday, onReopenToday, todayPending }: {
  id: SectionId;
  draft: Draft;
  update: (fn: (d: Draft) => Draft) => void;
  config: Schemas['AdminConfig'];
  onCloseToday: () => void;
  onReopenToday: () => void;
  todayPending: boolean;
}) {
  switch (id) {
    case 'hours':
      return (
        <div className="space-y-8">
          <TodayCard config={config} onClose={onCloseToday} onReopen={onReopenToday} pending={todayPending} />
          <HoursSection draft={draft} update={update} today={config.today.date} />
        </div>
      );
    case 'rules':
      return <RulesSection draft={draft} update={update} />;
    case 'bank':
      return <BankSection draft={draft} update={update} />;
    case 'support':
      return <SupportSection draft={draft} update={update} />;
    case 'appearance':
      return <AppearanceSection />;
  }
}

function UnsavedBar({ changed, blocked, saving, onDiscard, onSave }: { changed: SectionId[]; blocked: string | null; saving: boolean; onDiscard: () => void; onSave: () => void }) {
  return (
    <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 mt-6 md:bottom-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-line-strong bg-surface-3 py-2.5 pl-4 pr-2.5 shadow-xl">
        <span className="size-2 rounded-full bg-accent" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold">Unsaved changes:</span> <span className="text-fg-2">{changed.map((c) => SECTION_LABELS[c]).join(', ')}</span>
          {blocked ? <span className="block text-xs text-danger">{blocked}</span> : null}
        </p>
        <Button variant="ghost" onPress={onDiscard} isDisabled={saving}>
          Discard
        </Button>
        <Button variant="primary" icon={Check} onPress={onSave} isPending={saving} isDisabled={!!blocked}>
          Save changes
        </Button>
      </div>
    </div>
  );
}

function ListRow({ icon: Icon, label, value, onPress, highlight }: { icon: LucideIcon; label: string; value?: string; onPress: () => void; highlight?: boolean }) {
  return (
    <AriaButton
      onPress={onPress}
      className="flex min-h-[56px] w-full cursor-default items-center gap-3 px-3.5 text-left outline-none data-focus-visible:bg-surface-2 data-pressed:bg-surface-2"
    >
      <span className={cn('flex size-[30px] items-center justify-center rounded-lg', highlight ? 'bg-accent' : 'bg-surface-3')}>
        <Icon className={cn('size-[17px]', highlight ? 'text-on-accent' : 'text-fg-2')} aria-hidden />
      </span>
      <span className="flex-1 text-[15px] font-medium">{label}</span>
      {value ? <span className="max-w-[45%] truncate text-sm text-fg-3">{value}</span> : null}
      <ChevronRight className="size-[18px] text-fg-3" aria-hidden />
    </AriaButton>
  );
}

export default function SettingsPage() {
  const client = useQueryClient();
  const configQuery = useConfig();
  const config = configQuery.data;
  const shell = useShell();
  const { theme } = useTheme();
  const [section, setSection] = useQueryState('section', parseAsStringLiteral(SECTIONS).withOptions({ history: 'push' }));
  const [draft, setDraft] = useState<Draft | null>(null);
  const save = $api.useMutation('patch', '/v1/admin/config');
  const configKey = $api.queryOptions('get', '/v1/admin/config', {}).queryKey;

  const saved = useMemo(() => (config ? fromConfig(config) : null), [config]);
  const current = draft ?? saved;
  const changed = saved && current ? changedSections(saved, current) : [];
  const dirty = changed.length > 0;
  const blocked = current
    ? badDays(current).length
      ? 'Some days close before they open.'
      : !validEmail(current.support.email)
        ? 'The support email needs fixing.'
        : null
    : null;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const update = (fn: (d: Draft) => Draft) =>
    setDraft((d) => {
      const base = d ?? saved;
      return base ? fn(base) : d;
    });

  async function saveAll() {
    if (!saved || !current || !config) return;
    try {
      const next = await save.mutateAsync({ body: toPatch(saved, current, config.support) });
      client.setQueryData(configKey, next);
      setDraft(null);
      notifyDone('Settings saved', 'Live now for staff and customers.');
    } catch (e) {
      notifyError("Couldn't save the settings", e as never);
    }
  }

  /** Close/reopen today saves straight away, on top of what's saved, without the draft. */
  async function setToday(closed: boolean) {
    if (!saved || !config) return;
    const today = config.today.date;
    const apply = (list: Override[]) =>
      closed ? [...withoutToday(list, today), { date: today, closed: true, note: 'Closed early' }].sort((a, b) => a.date.localeCompare(b.date)) : withoutToday(list, today);
    try {
      const next = await save.mutateAsync({ body: { schedule: { weekly: saved.weekly, overrides: apply(saved.overrides) } } });
      client.setQueryData(configKey, next);
      setDraft((d) => (d ? { ...d, overrides: apply(d.overrides) } : d));
      client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'get' && String(q.queryKey[1]).startsWith('/v1/admin/check-in') });
      notifyDone(closed ? 'Closed for the rest of today' : 'Open again today', closed ? 'Check-in is off until tomorrow.' : undefined);
    } catch (e) {
      notifyError(closed ? "Couldn't close today" : "Couldn't reopen today", e as never);
    }
  }

  if (configQuery.isError) {
    return (
      <div className="mx-auto max-w-[760px] px-4 py-6 md:px-7">
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't load the settings" action={<Button size="sm" onPress={() => configQuery.refetch()}>Retry</Button>}>
          Check your connection and try again.
        </Notice>
      </div>
    );
  }

  if (!config || !current) {
    return (
      <div className="mx-auto max-w-[960px] space-y-4 px-4 py-6 md:px-7">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const content = (id: SectionId) => (
    <SectionContent id={id} draft={current} update={update} config={config} onCloseToday={() => setToday(true)} onReopenToday={() => setToday(false)} todayPending={save.isPending} />
  );
  const bar = dirty ? <UnsavedBar changed={changed} blocked={blocked} saving={save.isPending} onDiscard={() => setDraft(null)} onSave={saveAll} /> : null;

  if (shell === 'desktop') {
    const active: SectionId = section ?? 'hours';
    return (
      <div className="mx-auto flex max-w-[1080px] gap-8 px-7 pb-8 pt-6">
        <nav aria-label="Settings sections" className="w-56 shrink-0 space-y-0.5">
          <h1 className="mb-4 font-display text-[26px] font-semibold tracking-tight">Settings</h1>
          {SECTIONS.map((id) => {
            const Icon = ICONS[id];
            const on = id === active;
            return (
              <AriaButton
                key={id}
                onPress={() => setSection(id)}
                aria-current={on ? 'page' : undefined}
                className={cn(
                  'flex h-9 w-full cursor-default items-center gap-2.5 rounded-lg px-2.5 text-left text-sm outline-none data-focus-visible:ring-2 data-focus-visible:ring-accent',
                  on ? 'bg-surface-2 font-semibold text-fg' : 'font-medium text-fg-2 data-hovered:bg-surface-2/60 data-hovered:text-fg',
                )}
              >
                <Icon className={cn('size-[17px]', on ? 'text-accent-fg' : 'text-fg-3')} aria-hidden />
                <span className="flex-1">{SECTION_LABELS[id]}</span>
                {changed.includes(id) ? <span className="size-1.5 rounded-full bg-accent" aria-label="Unsaved" /> : null}
              </AriaButton>
            );
          })}
        </nav>
        <div className="min-w-0 max-w-[760px] flex-1 pt-[52px]">
          {content(active)}
          {bar}
        </div>
      </div>
    );
  }

  if (section) {
    return (
      <div className="mx-auto max-w-[760px] px-4 pb-8 pt-[max(8px,env(safe-area-inset-top))] md:px-7 md:pt-5">
        <AriaButton
          onPress={() => setSection(null)}
          className="-ml-1.5 flex h-11 cursor-default items-center gap-0.5 rounded-lg pr-2 text-base text-accent-fg outline-none data-focus-visible:ring-2 data-focus-visible:ring-accent"
        >
          <ChevronLeft className="size-6" aria-hidden /> Settings
        </AriaButton>
        <h1 className="mb-5 mt-1 font-display text-[26px] font-semibold tracking-tight">{SECTION_LABELS[section]}</h1>
        {content(section)}
        {bar}
      </div>
    );
  }

  const today = config.today;
  const closedToday = (config.schedule.overrides ?? []).some((o) => o.date === today.date && o.closed === true);
  const activeAccount = current.destinations.find((d) => d.active);
  const groups: { title: string; rows: { id: SectionId; value?: string }[] }[] = [
    {
      title: 'Workspace',
      rows: [
        { id: 'hours', value: closedToday || !today.open ? 'Closed today' : `Open till ${time(today.closesAt)}` },
        { id: 'rules', value: current.lateHourlyPolicy === 'BLOCK_LATE_ACTIVATION' ? "Late: don't start" : 'Late: less time' },
        { id: 'bank', value: activeAccount ? `${activeAccount.bankName} ••• ${activeAccount.accountNumber.slice(-4)}` : 'Not set' },
        { id: 'support', value: current.support.email || current.support.phone || 'Not set' },
      ],
    },
    { title: 'This device', rows: [{ id: 'appearance', value: theme.charAt(0).toUpperCase() + theme.slice(1) }] },
  ];

  return (
    <div className="mx-auto max-w-[760px] space-y-6 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Settings</h1>
      {groups.map((g) => (
        <section key={g.title} className="space-y-2">
          <SectionLabel className="px-1">{g.title}</SectionLabel>
          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {g.rows.map((r) => (
              <ListRow key={r.id} icon={ICONS[r.id]} label={SECTION_LABELS[r.id]} value={changed.includes(r.id) ? 'Unsaved' : r.value} onPress={() => setSection(r.id)} highlight={r.id === 'hours'} />
            ))}
          </div>
        </section>
      ))}
      {bar}
    </div>
  );
}
