'use client';

import { useCallback, useSyncExternalStore } from 'react';

export type ThemeChoice = 'brand' | 'dark' | 'light' | 'device';
const KEY = 'mg-theme';

/** Runs in <head> before first paint so there is no flash of the wrong theme. */
export const themeScript = `(function(){try{var t=localStorage.getItem("${KEY}")||"light";if(t==="device")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

function read(): ThemeChoice {
  try {
    return (localStorage.getItem(KEY) as ThemeChoice) || 'light';
  } catch {
    return 'light';
  }
}

function apply(choice: ThemeChoice) {
  const resolved = choice === 'device' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : choice;
  document.documentElement.setAttribute('data-theme', resolved);
  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
}

const listeners = new Set<() => void>();

export function useTheme() {
  const theme = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => 'light' as ThemeChoice,
  );
  const setTheme = useCallback((choice: ThemeChoice) => {
    try {
      localStorage.setItem(KEY, choice);
    } catch {
      // Private mode: the choice lasts for this page only.
    }
    apply(choice);
    listeners.forEach((fn) => fn());
  }, []);
  return { theme, setTheme };
}
