import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_AUTH_CONFIG } from '@/config/admin-auth.config';

const PUBLIC_PREFIXES = ['/login', '/api', '/auth', '/manifest.webmanifest', '/pwa-icon', '/icon', '/apple-icon', '/favicon.ico', '/opengraph-image', '/twitter-image', '/sw.js', '/serwist'];

/** Development only: the mock API (NEXT_PUBLIC_API_MOCKS=1) needs no sign-in. */
const MOCKS = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_API_MOCKS === '1';

export function proxy(request: NextRequest) {
  if (MOCKS) return NextResponse.next();
  const { pathname, searchParams } = request.nextUrl;
  const staffToken =
    request.cookies.get(ADMIN_AUTH_CONFIG.AUTH_COOKIE_NAME)?.value || request.cookies.get('__Host-mg_session')?.value;
  const isLoginPage = pathname === ADMIN_AUTH_CONFIG.SIGN_IN_ROUTE;
  const isPublic = PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`) || pathname.startsWith(`${p}?`));

  if (!staffToken && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = ADMIN_AUTH_CONFIG.SIGN_IN_ROUTE;
    loginUrl.search = '';
    if (pathname !== '/') loginUrl.searchParams.set('redirectTo', pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  // A rejected sign-in clears the stale cookie so /login doesn't bounce back.
  if (staffToken && isLoginPage && searchParams.has('error')) {
    const response = NextResponse.next();
    response.cookies.delete(ADMIN_AUTH_CONFIG.AUTH_COOKIE_NAME);
    response.cookies.delete('__Host-mg_session');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
