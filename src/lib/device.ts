'use client';

import { useSyncExternalStore } from 'react';

export type Shell = 'desktop' | 'tablet' | 'phone';

function subscribeTo(query: string) {
  return (onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  };
}

export function useMediaQuery(query: string, serverValue = false): boolean {
  return useSyncExternalStore(
    subscribeTo(query),
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

/**
 * Which shell to use. Decided by input type as well as width, so a touch tablet gets the
 * touch app rather than a squeezed desktop. Server render assumes desktop.
 */
export function useShell(): Shell {
  const phone = useMediaQuery('(max-width: 767px)');
  const touch = useMediaQuery('(pointer: coarse)');
  const narrow = useMediaQuery('(max-width: 1023px)');
  if (phone) return 'phone';
  if (touch || narrow) return 'tablet';
  return 'desktop';
}

let haptics: import('web-haptics').WebHaptics | null = null;

/** Tap feedback on phones and tablets: vibration on Android, the switch-tick on iPhone. */
export function haptic(kind: 'success' | 'error' | 'nudge' = 'nudge') {
  if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return;
  void import('web-haptics').then(({ WebHaptics }) => {
    haptics ??= new WebHaptics();
    haptics.trigger(kind);
  });
}
