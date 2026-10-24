import { NextResponse, type NextRequest } from 'next/server';
import { safeReturnPath } from '@/lib/return-path';

/**
 * Handles cross-origin auth callback handover.
 * Writes the session cookie onto the frontend origin and forwards the staff member to the desk.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  // Only ever go back to a page on this site (no open redirect).
  const returnPath = safeReturnPath(searchParams.get('returnPath'));

  if (!token) {
    return NextResponse.redirect(new URL('/login?error=missing_token', request.url));
  }

  const response = NextResponse.redirect(new URL(returnPath, request.url));
  const isProd = process.env.NODE_ENV === 'production';
  const cookieOpts = {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  };

  response.cookies.set('mg_session', token, cookieOpts);
  if (isProd) {
    response.cookies.set('__Host-mg_session', token, cookieOpts);
  }

  return response;
}
