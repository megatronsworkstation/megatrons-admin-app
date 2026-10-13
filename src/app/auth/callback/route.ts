import { NextResponse, type NextRequest } from 'next/server';

/**
 * Handles cross-origin auth callback handover.
 * Writes the session cookie onto the frontend origin and forwards the staff member to the desk.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  const rawReturnPath = searchParams.get('returnPath') || '/desk';

  // Ensure redirect path is relative to prevent open-redirect vulnerabilities
  const safeReturnPath =
    rawReturnPath.startsWith('/') && !rawReturnPath.startsWith('//')
      ? rawReturnPath
      : '/desk';

  if (!token) {
    return NextResponse.redirect(new URL('/login?error=missing_token', request.url));
  }

  const response = NextResponse.redirect(new URL(safeReturnPath, request.url));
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
