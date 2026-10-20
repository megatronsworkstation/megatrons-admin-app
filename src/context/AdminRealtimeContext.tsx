'use client';

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useStaffAuth } from '@/context/StaffAuthContext';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';

type EventCallback = (event: any) => void;

interface AdminRealtimeContextType {
  isConnected: boolean;
  subscribe: (eventType: string, callback: EventCallback) => () => void;
}

const AdminRealtimeContext = createContext<AdminRealtimeContextType | undefined>(undefined);

export function AdminRealtimeProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useStaffAuth();
  const [isConnected, setIsConnected] = useState(false);
  const listenersRef = useRef<Map<string, Set<EventCallback>>>(new Map());

  const subscribe = useCallback((eventType: string, callback: EventCallback) => {
    if (!listenersRef.current.has(eventType)) {
      listenersRef.current.set(eventType, new Set());
    }
    listenersRef.current.get(eventType)!.add(callback);

    return () => {
      const set = listenersRef.current.get(eventType);
      if (set) {
        set.delete(callback);
        if (set.size === 0) listenersRef.current.delete(eventType);
      }
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isSupabaseConfigured) {
      setIsConnected(false);
      return;
    }

    const handleIncoming = (type: string, data: any) => {
      const listeners = listenersRef.current.get(type);
      if (listeners) {
        listeners.forEach((fn) => {
          try { fn(data); } catch (e) { console.error('Admin realtime listener error', e); }
        });
      }

      const wildcards = listenersRef.current.get('*');
      if (wildcards) {
        wildcards.forEach((fn) => {
          try { fn({ type, ...data }); } catch (e) { console.error('Admin realtime wildcard error', e); }
        });
      }
    };

    const eventTypes = [
      'PURCHASE_SUBMITTED',
      'RECEIPT_REPLACED',
      'PURCHASE_VERIFIED',
      'PURCHASE_REJECTED',
      'SESSION_STARTED',
      'CHECK_IN_RECORDED',
      'SESSION_TERMINATED',
      'SESSION_EXPIRED',
    ];

    // Connect directly to Supabase Realtime WebSocket cluster
    const channel = supabase.channel('admin:events', {
      config: { broadcast: { ack: false } },
    });

    eventTypes.forEach((type) => {
      channel.on('broadcast', { event: type }, ({ payload }) => {
        console.log(`[AdminRealtime] ⚡ Event received [${type}]:`, payload);
        handleIncoming(type, payload);
      });
    });

    channel.subscribe((status, err) => {
      console.log(`[AdminRealtime] 📡 Channel "admin:events" status:`, status, err || '');
      if (status === 'SUBSCRIBED') {
        setIsConnected(true);
      } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
        setIsConnected(false);
      }
    });

    return () => {
      supabase.removeChannel(channel);
      setIsConnected(false);
    };
  }, [isAuthenticated]);

  return (
    <AdminRealtimeContext.Provider value={{ isConnected, subscribe }}>
      {children}
    </AdminRealtimeContext.Provider>
  );
}

export function useAdminRealtime() {
  const ctx = useContext(AdminRealtimeContext);
  if (!ctx) {
    throw new Error('useAdminRealtime must be used within an AdminRealtimeProvider');
  }
  return ctx;
}

export function useAdminEventListener(eventType: string, callback: EventCallback) {
  const { subscribe } = useAdminRealtime();
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const unsub = subscribe(eventType, (data) => {
      callbackRef.current(data);
    });
    return unsub;
  }, [eventType, subscribe]);
}
