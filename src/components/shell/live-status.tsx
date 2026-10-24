'use client';

import { useEffect, useState } from 'react';
import { useOnline, useRealtime } from '@/lib/realtime';
import { cn } from '@/lib/utils';

function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

/** "Live · updated 2m ago", "Updating every 30s", or "Offline". */
export function LiveStatus({ compact }: { compact?: boolean }) {
  const online = useOnline();
  const { status, lastUpdate } = useRealtime();
  const now = useNow();

  const ago = lastUpdate ? Math.round((now - lastUpdate) / 60_000) : null;
  const text = !online
    ? 'Offline'
    : status === 'live'
      ? `Live · updated ${ago == null || ago < 1 ? 'just now' : `${ago}m ago`}`
      : status === 'polling'
        ? 'Updating every 30s'
        : 'Connecting…';

  return (
    <div className="flex items-center gap-2 text-xs text-fg-3" role="status">
      <span className={cn('size-2 rounded-full', !online ? 'bg-danger' : status === 'live' ? 'bg-success' : 'bg-warning')} />
      {compact ? (online ? (status === 'live' ? 'Live' : 'Sync') : 'Offline') : text}
    </div>
  );
}
