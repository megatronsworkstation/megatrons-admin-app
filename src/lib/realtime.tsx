'use client';

import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getRealtimeToken, getSupabase, isSupabaseConfigured } from '@/lib/supabase';

/** Events broadcast by the API on the private `admin:events` channel (ids only; the app refetches). */
export const ADMIN_EVENTS = [
  'PURCHASE_SUBMITTED',
  'RECEIPT_REPLACED',
  'PURCHASE_VERIFIED',
  'PURCHASE_REJECTED',
  'SESSION_STARTED',
  'CHECK_IN_RECORDED',
  'SESSION_TERMINATED',
  'SESSION_EXPIRED',
  'CUSTOMER_PING',
] as const;

export type AdminEventType = (typeof ADMIN_EVENTS)[number];
export interface AdminEvent {
  type: AdminEventType;
  payload: Record<string, unknown>;
}

const PURCHASE_PATHS = ['/v1/admin/purchases', '/v1/admin/check-in', '/v1/admin/sessions/pending', '/v1/admin/users'];
const SESSION_PATHS = ['/v1/admin/sessions', '/v1/admin/purchases', '/v1/admin/check-ins', '/v1/admin/check-in', '/v1/admin/users'];

/** Refresh only the data an event can change. Query keys are ['get', path, init]. */
export function invalidateFor(client: QueryClient, type: AdminEventType) {
  if (type === 'CUSTOMER_PING') return;
  const prefixes = type.startsWith('PURCHASE') || type === 'RECEIPT_REPLACED' ? PURCHASE_PATHS : SESSION_PATHS;
  return client.invalidateQueries({
    predicate: ({ queryKey }) => typeof queryKey[1] === 'string' && prefixes.some((p) => (queryKey[1] as string).startsWith(p)),
  });
}

export type LiveStatus = 'live' | 'polling' | 'connecting';

interface RealtimeState {
  status: LiveStatus;
  lastUpdate: number | null;
  subscribe: (fn: (event: AdminEvent) => void) => () => void;
}

const RealtimeContext = createContext<RealtimeState>({ status: 'connecting', lastUpdate: null, subscribe: () => () => {} });

export function RealtimeProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const client = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>(isSupabaseConfigured ? 'connecting' : 'polling');
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const listeners = useRef(new Set<(event: AdminEvent) => void>());

  useEffect(() => {
    if (!enabled || !isSupabaseConfigured) return;
    let channel: ReturnType<ReturnType<typeof getSupabase>['channel']> | null = null;
    let stopped = false;
    // The channel is private: without a token from the API there is nothing to join, so poll.
    void getRealtimeToken().then((token) => {
      if (stopped) return;
      if (!token) return setStatus('polling');
      channel = getSupabase().channel('admin:events', { config: { private: true, broadcast: { ack: false } } });
      for (const type of ADMIN_EVENTS) {
        channel.on('broadcast', { event: type }, ({ payload }) => {
          invalidateFor(client, type);
          setLastUpdate(Date.now());
          listeners.current.forEach((fn) => fn({ type, payload: payload ?? {} }));
        });
      }
      channel.subscribe((s) => {
        if (s === 'SUBSCRIBED') setStatus('live');
        else if (s === 'CLOSED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') setStatus('polling');
      });
    });
    return () => {
      stopped = true;
      if (channel) void getSupabase().removeChannel(channel);
    };
  }, [enabled, client]);

  // Without a live connection, keep lists fresh by polling.
  useEffect(() => {
    if (!enabled || status === 'live') return;
    const id = window.setInterval(() => {
      client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === 'get' });
      setLastUpdate(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, [enabled, status, client]);

  const subscribe = (fn: (event: AdminEvent) => void) => {
    listeners.current.add(fn);
    return () => listeners.current.delete(fn);
  };

  return <RealtimeContext.Provider value={{ status, lastUpdate, subscribe }}>{children}</RealtimeContext.Provider>;
}

export const useRealtime = () => useContext(RealtimeContext);

export function useAdminEvents(fn: (event: AdminEvent) => void) {
  const { subscribe } = useRealtime();
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => subscribe((e) => ref.current(e)), [subscribe]);
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}
