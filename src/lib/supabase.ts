import { createClient, SupabaseClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(url?: string): string {
  if (!url) return 'https://placeholder-project.supabase.co';
  // Strip trailing /rest/v1 or /rest/v1/ or any trailing slashes so WebSocket endpoint is correct
  return url.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
}

const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const rawAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  rawUrl &&
  rawAnonKey &&
  !rawUrl.includes('placeholder-project.supabase.co')
);

let cached: { token: string; refreshAt: number } | null = null;
let pending: Promise<string | null> | null = null;

/**
 * A short Realtime token from the API (megatrons-api#17, GET /v1/realtime/token). Channels are
 * private: Supabase only lets staff tokens read `admin:events`. Null when the API can't issue one
 * (signed out, or no Supabase JWT secret on the API), and the app polls instead. Callers at the
 * same moment (supabase-js asks on create and on connect) share one request.
 */
export function getRealtimeToken(): Promise<string | null> {
  if (cached && Date.now() < cached.refreshAt) return Promise.resolve(cached.token);
  pending ??= fetchToken().finally(() => {
    pending = null;
  });
  return pending;
}

async function fetchToken(): Promise<string | null> {
  cached = null;
  try {
    const res = await fetch('/api/v1/realtime/token', { credentials: 'include', cache: 'no-store' });
    if (!res.ok) return null;
    const { token, expiresAt } = (await res.json()) as { token?: string; expiresAt?: string };
    const expires = Date.parse(expiresAt ?? '');
    if (!token || Number.isNaN(expires)) return null;
    // Fetch a new one a minute before this one runs out.
    cached = { token, refreshAt: expires - 60_000 };
    return token;
  } catch {
    return null;
  }
}

let client: SupabaseClient | null = null;

/**
 * Created on first use, once signed in: supabase-js asks for a token as soon as a client exists,
 * and again whenever Realtime needs a fresh one.
 */
export function getSupabase(): SupabaseClient {
  client ??= createClient(normalizeSupabaseUrl(rawUrl), rawAnonKey?.trim() || 'placeholder-anon-key', {
    accessToken: getRealtimeToken,
    realtime: { params: { eventsPerSecond: 10 } },
  });
  return client;
}
