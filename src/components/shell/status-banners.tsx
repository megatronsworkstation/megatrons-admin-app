'use client';

import { Clock4, DoorClosed, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { time } from '@/lib/format';
import { useConfig } from '@/lib/queries';
import { useOnline, useRealtime } from '@/lib/realtime';
import { cn } from '@/lib/utils';

function Banner({ tone, icon: Icon, title, children, action }: { tone: 'danger' | 'warning' | 'neutral'; icon: typeof Clock4; title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        'flex min-h-12 shrink-0 items-center gap-3 px-4 py-2 text-sm md:px-6',
        tone === 'danger' ? 'bg-danger-soft' : tone === 'warning' ? 'bg-warning-soft' : 'bg-surface-3',
        'pt-[max(8px,env(safe-area-inset-top))] md:pt-2',
      )}
    >
      <Icon className={cn('size-[18px] shrink-0', tone === 'danger' ? 'text-danger' : tone === 'warning' ? 'text-warning' : 'text-fg-2')} aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-semibold">{title}</span> <span className="text-fg-2">{children}</span>
      </p>
      {action}
    </div>
  );
}

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** Offline, closing soon, closed. Shown at the top of every screen. */
export function StatusBanners() {
  const online = useOnline();
  const { lastUpdate } = useRealtime();
  const { data: config, refetch } = useConfig();
  const today = config?.today;
  const now = useNow(30_000);
  const toClose = today?.closesAt ? Math.round((new Date(today.closesAt).getTime() - now) / 60_000) : null;

  if (!online) {
    return (
      <Banner tone="danger" icon={WifiOff} title="Offline." action={<Button size="sm" onPress={() => refetch()}>Retry now</Button>}>
        {lastUpdate ? `Last updated ${time(new Date(lastUpdate))}. ` : ''}Check-in and payments are paused until you&apos;re back online.
      </Banner>
    );
  }
  if (today && !today.isOpenNow) {
    const before = today.open && today.opensAt && new Date(today.opensAt).getTime() > now;
    return (
      <Banner tone="neutral" icon={DoorClosed} title="Closed now.">
        {before ? `Opens at ${time(today.opensAt)}. ` : ''}You can still verify payments and sell passes for later.
      </Banner>
    );
  }
  if (toClose != null && toClose > 0 && toClose <= 30) {
    return (
      <Banner tone="warning" icon={Clock4} title={`Closing in ${toClose} min.`}>
        Hourly passes still running end at {time(today?.closesAt)}.
      </Banner>
    );
  }
  return null;
}
