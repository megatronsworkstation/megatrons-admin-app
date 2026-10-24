'use client';

/** Development only: starts the in-browser mock API, then tells the app it can render. */
import { useEffect } from 'react';
import { startMocks } from './browser';

export default function MockApi({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    startMocks().then(onReady);
  }, [onReady]);
  return null;
}
