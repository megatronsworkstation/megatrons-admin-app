'use client';

import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { SerwistProvider } from '@serwist/turbopack/react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { del, get, set } from 'idb-keyval';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { useCallback, useState } from 'react';
import { I18nProvider, RouterProvider } from 'react-aria-components';
import { Toaster } from 'sonner';

/** Signed out mid-task (session expired): go to sign in and come back to the same page. */
function onApiError(error: unknown) {
  if (typeof window === 'undefined' || !error || error instanceof Error) return;
  if ((error as { code?: string }).code !== 'UNAUTHENTICATED' || window.location.pathname === '/login') return;
  const back = window.location.pathname + window.location.search;
  // A full page load, so nothing from the expired session stays in memory.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/login?redirectTo=${encodeURIComponent(back)}`;
}

function makeClient() {
  return new QueryClient({
    queryCache: new QueryCache({ onError: onApiError }),
    mutationCache: new MutationCache({ onError: onApiError }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        gcTime: 24 * 60 * 60_000,
        refetchOnWindowFocus: true,
        // Retry network failures only; API errors are answers, not glitches.
        retry: (count, error) => error instanceof Error && count < 2,
      },
      // Offline writes fail at once with "Nothing was saved" instead of waiting silently.
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}

export const CACHE_KEY = 'mg-staff-cache';

/** Development only: serve sample data from an in-browser mock API (see src/mocks). */
const MOCKS = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_API_MOCKS === '1';
// Browser only: the mock worker can't load during server rendering.
const MockApi = MOCKS ? dynamic(() => import('@/mocks/mock-api'), { ssr: false }) : null;

/**
 * The last good data is kept on the device so the app opens instantly, even offline.
 * Signing out deletes it. On the server the storage is absent and this is a no-op.
 */
const persister = createAsyncStoragePersister({
  storage: typeof window === 'undefined' ? undefined : { getItem: get, setItem: set, removeItem: del },
  key: CACHE_KEY,
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(makeClient);
  const router = useRouter();
  const [mocksReady, setMocksReady] = useState(!MOCKS);
  const onMocksReady = useCallback(() => setMocksReady(true), []);

  const app = (
    // The service worker lets the installed app open offline. It's off in development so it never caches dev builds.
    <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === 'development'}>
    <NuqsAdapter>
      <RouterProvider navigate={router.push}>
        <I18nProvider locale="en-NG">{mocksReady ? children : null}</I18nProvider>
        {MockApi && <MockApi onReady={onMocksReady} />}
      </RouterProvider>
      {/* Top centre, so a toast never covers a dialog's or sheet's buttons, or the phone tab bar. */}
      <Toaster
        position="top-center"
        swipeDirections={[]}
        visibleToasts={4}
        gap={10}
        toastOptions={{
          classNames: {
            toast: '!bg-surface-3 !border !border-line-strong !text-fg !rounded-2xl !shadow-xl !font-sans',
            description: '!text-fg-2',
            actionButton: '!bg-transparent !text-accent-fg !font-bold',
            cancelButton: '!bg-transparent !text-fg-2',
          },
        }}
        mobileOffset={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
      />
    </NuqsAdapter>
    </SerwistProvider>
  );

  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister,
        maxAge: 24 * 60 * 60_000,
        // Mock data must never show up against the real API, or the other way round.
        buster: MOCKS ? 'mock' : '',
        dehydrateOptions: {
          // Signed receipt links are short-lived secrets: never write them to disk.
          shouldDehydrateQuery: (q) =>
            q.state.status === 'success' && q.queryKey[0] === 'get' && !String(q.queryKey[1]).includes('/receipts/'),
        },
      }}
    >
      {app}
    </PersistQueryClientProvider>
  );
}
