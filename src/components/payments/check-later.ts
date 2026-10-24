'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * "Checked, not in the bank yet" marks. Stored on this device only: the API has no
 * shared review notes yet, so other staff won't see them.
 */
const KEY = 'mg-check-later';
const listeners = new Set<() => void>();
let cache: Record<string, number> | null = null;

function read(): Record<string, number> {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    cache = {};
  }
  return cache!;
}

const EMPTY: Record<string, number> = {};

export function useCheckLater() {
  const marks = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => EMPTY,
  );
  const mark = useCallback((orderKey: string) => {
    cache = { ...read(), [orderKey]: Date.now() };
    try {
      localStorage.setItem(KEY, JSON.stringify(cache));
    } catch {
      // Storage unavailable: the mark lasts until reload.
    }
    listeners.forEach((fn) => fn());
  }, []);
  return { marks, mark };
}
