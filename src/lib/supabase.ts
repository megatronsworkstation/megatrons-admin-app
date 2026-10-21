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

const cleanUrl = normalizeSupabaseUrl(rawUrl);

// Safe initialization that normalizes URL and supports static prerendering
export const supabase: SupabaseClient = createClient(
  cleanUrl,
  rawAnonKey?.trim() || 'placeholder-anon-key',
  {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  }
);
