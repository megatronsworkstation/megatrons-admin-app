'use client';

import { format } from 'date-fns';
import { DoorClosed, DoorOpen, Ellipsis, Flag, MessageCircle, Plus, Sunrise, Timer, UserRound } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { GridList, GridListItem } from 'react-aria-components';
import { toast } from 'sonner';
import { ENDING_SOON_MS, type FloorEntry } from '@/components/desk/floor';
import { useFloor } from '@/components/desk/use-floor';
import { SearchTrigger } from '@/components/shell/top-bar';
import { Avatar } from '@/components/ui/avatar';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, Count } from '@/components/ui/chip';
import { ActionItem, ActionMenu } from '@/components/ui/menu';
import { EmptyState, Progress, SkeletonRows } from '@/components/ui/misc';
import { firstName, maskPhone, span, time, wat } from '@/lib/format';
import { useConfig } from '@/lib/queries';
import { useCustomerParam, useSellParam } from '@/lib/ui-state';
import { cn } from '@/lib/utils';

function whatsapp(phone: string | null | undefined, text: string) {
  if (!phone) return;
  window.open(`https://wa.me/${phone.replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

/** Toasts once when an hourly pass gets close to ending, and again when it ends. */
function useEndingAlerts(floor: FloorEntry[]) {
  const [, setCustomer] = useCustomerParam();
  const seen = useRef(new Map<string, 'soon' | 'ended'>());
  const first = useRef(true);
  useEffect(() => {
    for (const e of floor) {
      if (!e.hourly) continue;
      const id = e.checkIn.usageSessionId;
      const prev = seen.current.get(id);
      const name = firstName(e.checkIn.customer.name);
      // Don't replay alerts for passes that were already in that state when the page opened.
      if (e.ended && prev !== 'ended') {
        seen.current.set(id, 'ended');
        if (!first.current) toast(`${name}'s ${e.checkIn.plan.title} has ended`, { action: { label: 'Open', onClick: () => setCustomer(e.checkIn.customer.id) }, duration: 10_000 });
      } else if (!e.ended && e.msLeft <= ENDING_SOON_MS && !prev) {
        seen.current.set(id, 'soon');
        if (!first.current) toast(`${name}'s pass ends in ${span(e.msLeft)}`, { description: `Ends ${time(e.checkIn.accessEndsAt)}`, action: { label: 'Open', onClick: () => setCustomer(e.checkIn.customer.id) }, duration: 10_000 });
      }
    }
    first.current = false;
  }, [floor, setCustomer]);
}

function SectionHead({ title, count, right }: { title: string; count?: number; right?: string }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="font-display text-[17px] font-semibold md:text-[15px]">{title}</h2>
      {count != null ? <Count value={count} /> : null}
      {right ? <span className="ml-auto text-xs text-fg-3">{right}</span> : null}
    </div>
  );
}

function TimeCell({ entry }: { entry: FloorEntry }) {
  const { session, hourly, msLeft, ended, checkIn } = entry;
  if (ended) return <Chip icon={Timer}>Ended {time(checkIn.accessEndsAt)}</Chip>;
  if (hourly) {
    const soon = msLeft <= ENDING_SOON_MS;
    return (
      <div>
        <p className={cn('flex items-center gap-1.5 text-sm font-semibold', soon ? 'text-warning' : 'text-fg')}>
          {soon ? <Timer className="size-3.5" aria-hidden /> : null}
          {span(msLeft)} left
        </p>
        <p className="text-xs text-fg-3">ends {time(checkIn.accessEndsAt)}</p>
      </div>
    );
  }
  const p = session?.progress;
  if (p && p.daysRemaining === 0) return <Chip tone="info" icon={Flag}>Last day</Chip>;
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium">{p?.daysUsed != null && p.daysTotal ? `Day ${p.daysUsed} of ${p.daysTotal}` : checkIn.plan.title}</p>
      {p?.daysUsed != null && p.daysTotal ? <Progress value={p.daysUsed} max={p.daysTotal} className="w-28" /> : null}
    </div>
  );
}

function FloorList({ entries, onOpen }: { entries: FloorEntry[]; onOpen: (id: string) => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface md:rounded-[14px]">
      <div aria-hidden className="hidden h-9 items-center gap-3 bg-surface-2 px-3.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3 lg:flex">
        <span className="flex-1">Customer</span>
        <span className="w-32">Pass</span>
        <span className="w-36">Time</span>
        <span className="w-20">Arrived</span>
        <span className="w-9" />
      </div>
      <GridList
        aria-label="On the floor today"
        items={entries}
        onAction={(key) => onOpen(String(key))}
        className="divide-y divide-line outline-none"
      >
        {(e) => (
          <GridListItem
            id={e.checkIn.customer.id}
            textValue={e.checkIn.customer.name ?? e.checkIn.customer.email}
            className="flex min-h-[64px] cursor-default items-center gap-3 px-3.5 py-2 outline-none data-focus-visible:bg-surface-2 data-hovered:bg-surface-2/60 data-pressed:bg-surface-2"
          >
            <Avatar name={e.checkIn.customer.name ?? e.checkIn.customer.email} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold md:text-sm">{e.checkIn.customer.name ?? e.checkIn.customer.email}</p>
              <p className="truncate text-[13px] text-fg-3 lg:font-mono lg:text-xs">
                <span className="lg:hidden">{e.checkIn.plan.title}</span>
                <span className="hidden lg:inline">{maskPhone(e.checkIn.customer.phone)}</span>
              </p>
            </div>
            <div className="hidden w-32 lg:block">
              <p className="text-sm">{e.checkIn.plan.title}</p>
              <p className="text-xs text-fg-3">{e.hourly ? 'Hourly' : 'Counts visit days'}</p>
            </div>
            <div className="lg:w-36">
              <TimeCell entry={e} />
            </div>
            <p className="hidden w-20 text-[13px] text-fg-2 lg:block">{time(e.checkIn.checkedInAt)}</p>
            <ActionMenu label={`Actions for ${e.checkIn.customer.name ?? 'customer'}`} trigger={<IconButton icon={Ellipsis} label="More actions" size="sm" />}>
              <ActionItem id="open" icon={UserRound} onAction={() => onOpen(e.checkIn.customer.id)}>
                Open customer
              </ActionItem>
              <ActionItem
                id="message"
                icon={MessageCircle}
                isDisabled={!e.checkIn.customer.phone}
                onAction={() => whatsapp(e.checkIn.customer.phone, `Hi ${firstName(e.checkIn.customer.name)}, a quick note from Megatron's Workstation.`)}
              >
                Message on WhatsApp
              </ActionItem>
            </ActionMenu>
          </GridListItem>
        )}
      </GridList>
    </div>
  );
}

export default function DeskPage() {
  const [, setCustomer] = useCustomerParam();
  const [, setSell] = useSellParam();
  const config = useConfig().data;
  const { floor, now, isPending } = useFloor();
  useEndingAlerts(floor);

  const today = config?.today;
  const closesIn = today?.closesAt ? new Date(today.closesAt).getTime() - now : null;
  const soonest = floor.find((e) => e.hourly && !e.ended && e.msLeft <= ENDING_SOON_MS);

  return (
    <div className="mx-auto max-w-[1180px] space-y-6 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:space-y-5 md:px-7 md:pt-6">
      <header className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Desk</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-fg-2">
            <span className={cn('size-[7px] rounded-full md:hidden', today?.isOpenNow ? 'bg-success' : 'bg-fg-3')} />
            <span className="hidden md:inline">{format(wat(now), 'EEEE d MMMM · h:mm a')} WAT</span>
            <span className="md:hidden">{today?.isOpenNow && closesIn ? `Open until ${time(today.closesAt)} · ${span(closesIn)} left` : 'Closed now'}</span>
          </p>
        </div>
        <div className="hidden items-center gap-2.5 md:flex">
          {today ? (
            today.isOpenNow ? (
              <>
                <Chip tone="success" icon={DoorOpen}>Open · closes {time(today.closesAt)}</Chip>
                {closesIn ? <span className="text-[13px] text-fg-3">{span(closesIn)} left</span> : null}
              </>
            ) : (
              <Chip icon={DoorClosed}>Closed now</Chip>
            )
          ) : null}
        </div>
        <Button variant="primary" icon={Plus} onPress={() => setSell(true)} className="h-11 md:hidden">
          Sell
        </Button>
      </header>

      <SearchTrigger className="h-12 w-full md:hidden" placeholder="Find customer" />

      {soonest ? (
        <div className="space-y-3 rounded-2xl border border-warning/25 bg-warning-soft p-3.5 md:hidden">
          <div className="flex items-start gap-2.5">
            <Timer className="mt-0.5 size-5 text-warning" aria-hidden />
            <div>
              <p className="text-[15px] font-semibold">
                {firstName(soonest.checkIn.customer.name)}&apos;s {soonest.checkIn.plan.title} ends in {span(soonest.msLeft)}
              </p>
              <p className="text-[13px] text-fg-2">Ends {time(soonest.checkIn.accessEndsAt)}. Let them know, or sell more time.</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button block icon={MessageCircle} isDisabled={!soonest.checkIn.customer.phone} onPress={() => whatsapp(soonest.checkIn.customer.phone, `Hi ${firstName(soonest.checkIn.customer.name)}, your ${soonest.checkIn.plan.title} at Megatron's Workstation ends at ${time(soonest.checkIn.accessEndsAt)}.`)}>
              Message
            </Button>
            <Button block icon={UserRound} onPress={() => setCustomer(soonest.checkIn.customer.id)}>
              Open
            </Button>
          </div>
        </div>
      ) : null}

      <section className="space-y-2.5">
        <SectionHead title="On the floor today" count={floor.length} right="Ending soonest first" />
        {isPending ? (
          <div className="rounded-2xl border border-line bg-surface"><SkeletonRows rows={4} /></div>
        ) : floor.length ? (
          <FloorList entries={floor} onOpen={(id) => setCustomer(id)} />
        ) : (
          <div className="rounded-2xl border border-line bg-surface">
            <EmptyState icon={Sunrise} title="Nobody's in yet">
              {today?.isOpenNow ? 'Check-ins show up here live.' : today?.opensAt ? `Opens at ${time(today.opensAt)}. Check-ins show up here live.` : 'Check-ins show up here live.'}
            </EmptyState>
          </div>
        )}
      </section>
    </div>
  );
}
