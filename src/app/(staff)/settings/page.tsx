'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Calendar, Check, Lock, MessageSquareText, Save, ShieldCheck, SlidersHorizontal, TriangleAlert, Undo2 } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import {
  activeAccount,
  badDays,
  changedSections,
  digitsOnly,
  fromConfig,
  SECTION_LABELS,
  SECTION_TAB,
  toPatch,
  validAccountNumber,
  validEmail,
  type Draft,
  type Override,
  type SectionId,
} from '@/components/settings/draft';
import { Appearance, BankAccount, DayCounting, LatePolicy, Overrides, SupportContacts, TodayCard, WeeklyHours } from '@/components/settings/sections';
import { StaffManagement, isSuperAdminEmail } from '@/components/settings/staff-management';
import { AnonymousMessages } from '@/components/settings/anonymous-messages';
import { actionsClass } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Notice, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { useMe } from '@/lib/auth';
import { useConfig } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { StorageCleanup } from '@/components/settings/storage-cleanup';

const TABS = ['schedule', 'policies', 'anonymous', 'staff'] as const;
type TabId = (typeof TABS)[number];

const tabClass = cn(
  '-mb-px flex h-11 cursor-default items-center gap-2 border-b-2 border-transparent px-0.5 text-sm font-medium text-fg-2 outline-none transition-colors',
  'data-hovered:text-fg data-selected:border-accent data-selected:font-semibold data-selected:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent',
);

const withoutToday = (list: Override[], today: string) => list.filter((o) => o.date !== today);

/** Things that stop a save, each with the tab where it's fixed. */
function problems(draft: Draft, saved: Draft, again: string, changed: SectionId[]): { tab: TabId; text: string }[] {
  const out: { tab: TabId; text: string }[] = [];
  if (badDays(draft).length) out.push({ tab: 'schedule', text: 'Some days close before they open.' });
  if (!validEmail(draft.support.email)) out.push({ tab: 'policies', text: "The support email doesn't look right." });
  if (changed.includes('bank')) {
    const a = activeAccount(draft);
    if (!a || a.bankName.trim().length < 2 || a.accountName.trim().length < 2 || !validAccountNumber(a.accountNumber)) {
      out.push({ tab: 'policies', text: 'The bank account needs a bank name, an account name and a 10-digit account number.' });
    } else if (digitsOnly(a.accountNumber) !== digitsOnly(activeAccount(saved)?.accountNumber ?? '') && digitsOnly(again) !== digitsOnly(a.accountNumber)) {
      out.push({ tab: 'policies', text: 'Type the new account number a second time to confirm it.' });
    }
  }
  return out;
}

/** One line per changed section for the confirmation, like his summary box. */
function summary(id: SectionId, draft: Draft): string {
  switch (id) {
    case 'hours': {
      const upcoming = draft.overrides.length;
      return `Weekly hours and ${upcoming} holiday override${upcoming === 1 ? '' : 's'}`;
    }
    case 'rules':
      return draft.lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK' ? 'Allow late check-in with agreement' : 'Block late check-in';
    case 'bank': {
      const a = activeAccount(draft);
      return a ? `${a.bankName.trim()} · ${digitsOnly(a.accountNumber)} · ${a.accountName.trim()}` : 'No account';
    }
    case 'support':
      return [draft.support.email, draft.support.phone, draft.support.whatsapp].map((v) => v.trim()).filter(Boolean).join(' · ') || 'No contacts';
  }
}

export default function SettingsPage() {
  const me = useMe();
  const isSuperAdmin = isSuperAdminEmail(me.data?.email);
  const client = useQueryClient();
  const configQuery = useConfig();
  const config = configQuery.data;
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('schedule'));
  const activeTab = tab === 'staff' && !isSuperAdmin ? 'schedule' : tab;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [again, setAgain] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [showProblems, setShowProblems] = useState(false);
  const save = $api.useMutation('patch', '/v1/admin/config');
  const configKey = $api.queryOptions('get', '/v1/admin/config', {}).queryKey;

  const saved = useMemo(() => (config ? fromConfig(config) : null), [config]);
  const current = draft ?? saved;
  const changed = saved && current ? changedSections(saved, current) : [];
  const dirty = changed.length > 0;
  const blocking = saved && current ? problems(current, saved, again, changed) : [];

  // Extra: warn before leaving the page with unsaved changes.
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

  function discard() {
    setDraft(null);
    setAgain('');
    setShowProblems(false);
  }

  /** His flow: Save Changes checks the form, then asks for confirmation. */
  function requestSave() {
    if (blocking.length) {
      setShowProblems(true);
      setTab(blocking[0].tab === 'schedule' ? null : blocking[0].tab);
      return;
    }
    setShowProblems(false);
    setConfirming(true);
  }

  async function saveAll() {
    if (!saved || !current || !config) return;
    try {
      // Only changed sections go to the API, and never dayCountingMode (see draft.ts).
      const next = await save.mutateAsync({ body: toPatch(saved, current, config.support) });
      client.setQueryData(configKey, next);
      discard();
      setConfirming(false);
      notifyDone('Settings saved', 'Live now for staff and customers.');
    } catch (e) {
      notifyError("Couldn't save the settings", e as never);
    }
  }

  /** Extra: close or reopen today, saved straight away on top of what's saved, without touching the draft. */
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
      <div className="mx-auto max-w-[960px] px-4 py-6 md:px-7">
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't load the settings" action={<Button size="sm" onPress={() => configQuery.refetch()}>Retry</Button>}>
          Check your connection and try again.
        </Notice>
      </div>
    );
  }

  if (!config || !current || !saved) {
    return (
      <div className="mx-auto max-w-[960px] space-y-4 px-4 py-6 md:px-7">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const unsavedIn = (t: TabId) => (t === 'staff' ? false : changed.some((c) => SECTION_TAB[c] === t));
  const dot = <span className="size-1.5 rounded-full bg-accent" aria-label="Unsaved changes" />;

  return (
    <div className="mx-auto max-w-[960px] space-y-5 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Settings</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">Opening hours, check-in policies, the receiving bank account, support details and staff access.</p>
        </div>
        <div className="flex items-center gap-2">
          {dirty ? (
            <>
              <Chip tone="accent">Unsaved changes</Chip>
              <Button variant="ghost" icon={Undo2} onPress={discard} isDisabled={save.isPending} className="max-md:hidden">
                Discard
              </Button>
            </>
          ) : null}
          <Button variant="primary" icon={Save} onPress={requestSave} isDisabled={!dirty} isPending={save.isPending && confirming} className="max-md:h-11">
            Save changes
          </Button>
        </div>
      </header>

      {showProblems && blocking.length ? (
        <Notice tone="danger" icon={TriangleAlert} title="Fix these before saving">
          <ul className="list-disc space-y-0.5 pl-4">
            {blocking.map((p) => (
              <li key={p.text}>{p.text}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <Tabs
        selectedKey={activeTab}
        onSelectionChange={(k) => {
          if (k === 'staff' && !isSuperAdmin) return;
          setTab(k === 'schedule' ? null : (k as TabId));
        }}
      >
        <TabList aria-label="Settings" className="flex gap-6 border-b border-line">
          <Tab id="schedule" className={tabClass}>
            <Calendar className="size-4" aria-hidden />
            Schedule
            {current.overrides.length ? <span className="rounded-full bg-surface-3 px-1.5 text-[11px] font-semibold text-fg-2">{current.overrides.length}</span> : null}
            {unsavedIn('schedule') ? dot : null}
          </Tab>
          <Tab id="policies" className={tabClass}>
            <SlidersHorizontal className="size-4" aria-hidden />
            Policies & support
            {unsavedIn('policies') ? dot : null}
          </Tab>
          <Tab id="anonymous" className={tabClass}>
            <MessageSquareText className="size-4" aria-hidden />
            Anonymous
          </Tab>
          <Tab
            id="staff"
            isDisabled={!isSuperAdmin}
            className={cn(
              tabClass,
              !isSuperAdmin && 'opacity-40 cursor-not-allowed hover:text-fg-2 data-hovered:text-fg-2 select-none'
            )}
          >
            <ShieldCheck className="size-4" aria-hidden />
            Staff
            {!isSuperAdmin ? (
              <span className="flex items-center gap-1 rounded bg-surface-3 px-1.5 py-0.5 text-[10px] font-semibold text-fg-3">
                <Lock className="size-2.5" aria-hidden />
                Superadmin only
              </span>
            ) : null}
          </Tab>
        </TabList>

        <TabPanel id="schedule" className="space-y-10 pt-6 outline-none">
          <TodayCard config={config} onClose={() => setToday(true)} onReopen={() => setToday(false)} pending={save.isPending && !confirming} />
          <WeeklyHours draft={current} update={update} />
          <Overrides draft={current} update={update} today={config.today.date} />
        </TabPanel>

        <TabPanel id="policies" className="space-y-8 pt-6 outline-none">
          <DayCounting />
          <div className="border-t border-line" />
          <LatePolicy draft={current} update={update} />
          <div className="border-t border-line" />
          <BankAccount draft={current} update={update} savedNumber={activeAccount(saved)?.accountNumber ?? ''} again={again} setAgain={setAgain} />
          <div className="border-t border-line" />
          <SupportContacts draft={current} update={update} />
          <div className="border-t border-line" />
          <StorageCleanup />
          <Appearance />
        </TabPanel>

        <TabPanel id="anonymous" className="space-y-8 pt-6 outline-none">
          <AnonymousMessages />
        </TabPanel>

        {isSuperAdmin ? (
          <TabPanel id="staff" className="space-y-8 pt-6 outline-none">
            <StaffManagement />
          </TabPanel>
        ) : null}
      </Tabs>

      {/* Phone: the header scrolls away, so unsaved changes keep a save bar above the tab bar. */}
      {dirty ? (
        <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+92px)] z-30 md:hidden">
          <div className="flex items-center gap-2 rounded-2xl border border-line-strong bg-surface-3 py-2 pl-4 pr-2 shadow-xl">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">Unsaved changes</p>
            <Button variant="ghost" onPress={discard} isDisabled={save.isPending}>
              Discard
            </Button>
            <Button variant="primary" icon={Save} onPress={requestSave}>
              Save
            </Button>
          </div>
        </div>
      ) : null}

      <ResponsiveDialog
        isOpen={confirming}
        onOpenChange={(o) => !save.isPending && setConfirming(o)}
        title="Save these changes?"
        description="They take effect straight away for staff and customers."
        width={520}
        footer={
          <div className={actionsClass}>
            <Button variant="ghost" onPress={() => setConfirming(false)} isDisabled={save.isPending}>
              Cancel
            </Button>
            <Button variant="primary" icon={Check} onPress={saveAll} isPending={save.isPending}>
              Yes, save changes
            </Button>
          </div>
        }
      >
        <div className="space-y-4 px-6 py-5">
          <dl className="divide-y divide-line rounded-xl border border-line">
            {changed.map((id) => (
              <div key={id} className="px-3.5 py-2.5">
                <dt className="text-xs text-fg-3">{SECTION_LABELS[id]}</dt>
                <dd className="mt-0.5 break-words text-sm font-medium">{summary(id, current)}</dd>
              </div>
            ))}
          </dl>
          {changed.includes('bank') ? (
            <Notice tone="warning" icon={TriangleAlert} title="New orders use the new bank account">
              Orders placed before keep the account they were given.
            </Notice>
          ) : null}
        </div>
      </ResponsiveDialog>
    </div>
  );
}
