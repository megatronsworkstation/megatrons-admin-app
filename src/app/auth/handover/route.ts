import { NextResponse, type NextRequest } from 'next/server';
import { challengeFor, HANDOVER_COOKIE, handoverCookieOptions, newVerifier } from '@/lib/handover';

/** Starts a Google sign-in: keeps a fresh verifier in this browser and returns its challenge for the API. */
export async function POST(request: NextRequest) {
  // Only this site's own pages may start a sign-in.
  const site = request.headers.get('sec-fetch-site');
  const sameOrigin = site ? site === 'same-origin' : request.headers.get('origin') === request.nextUrl.origin;
  if (!sameOrigin) return NextResponse.json({ code: 'FORBIDDEN', message: 'Origin not allowed.' }, { status: 403 });

  const verifier = newVerifier();
  const response = NextResponse.json({ challenge: challengeFor(verifier) });
  // Ten minutes, like the API's sign-in state.
  response.cookies.set(HANDOVER_COOKIE, verifier, { ...handoverCookieOptions, maxAge: 600 });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}
