'use client';

import { del } from 'idb-keyval';
import { $api, api } from '@/lib/api/client';

export function useMe() {
  return $api.useQuery('get', '/v1/me', {}, { retry: false, staleTime: 5 * 60_000 });
}

export async function signInWithGoogle(returnPath: string) {
  const { data, error } = await api.GET('/v1/auth/oauth/{provider}/url', {
    params: { path: { provider: 'google' }, query: { intent: 'LOGIN', returnPath: `${window.location.origin}${returnPath}` } },
  });
  if (error || !data) throw error ?? new Error('No sign-in URL');
  window.location.href = data.url;
}

export async function signOut(reason?: string) {
  // Customer details are cached on this device for offline start; a shared desk must not keep them.
  await del('mg-staff-cache').catch(() => undefined);
  await api.POST('/v1/auth/logout').catch(() => undefined);
  await fetch('/auth/logout', { method: 'POST' }).catch(() => undefined);
  window.location.href = reason ? `/login?error=${reason}` : '/login';
}
