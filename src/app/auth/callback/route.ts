import { NextResponse, type NextRequest } from 'next/server';
import { apiBaseUrl } from '@/lib/api-base';
import { HANDOVER_COOKIE, handoverCookieOptions } from '@/lib/handover';
import { safeReturnPath } from '@/lib/return-path';

/**
 * Where Google sign-in lands. The API sends a one-time code, never the session itself. This swaps
 * the code, with the verifier this browser kept (src/lib/handover.ts), for a session and stores it
 * on this site. A `token` parameter from older APIs is ignored: accepting one is what let a link
 * sign someone into another person's account.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  const verifier = request.cookies.get(HANDOVER_COOKIE)?.value;
  // Only ever go back to a page on this site (no open redirect).
  const returnPath = safeReturnPath(searchParams.get('returnPath'));

  const session = code && verifier ? await exchange(code, verifier) : null;
  const response = NextResponse.redirect(new URL(session ? returnPath : '/login?error=handover_failed', request.url));
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.cookies.set(HANDOVER_COOKIE, '', { ...handoverCookieOptions, maxAge: 0 });
  if (!session) return response;

  const isProd = process.env.NODE_ENV === 'production';
  const cookieOpts = { httpOnly: true, secure: isProd, sameSite: 'lax' as const, path: '/', expires: session.expiresAt };
  response.cookies.set('mg_session', session.token, cookieOpts);
  if (isProd) {
    response.cookies.set('__Host-mg_session', session.token, cookieOpts);
  }
  return response;
}

/** POST /v1/auth/handover from this server: no cookies, so the API's origin check lets it through. */
async function exchange(code: string, verifier: string): Promise<{ token: string; expiresAt: Date } | null> {
  try {
    const res = await fetch(`${apiBaseUrl()}/v1/auth/handover`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, verifier }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { token?: unknown; expiresAt?: unknown };
    const expiresAt = new Date(typeof body.expiresAt === 'string' ? body.expiresAt : NaN);
    return typeof body.token === 'string' && body.token && !Number.isNaN(expiresAt.getTime()) ? { token: body.token, expiresAt } : null;
  } catch {
    return null;
  }
}
