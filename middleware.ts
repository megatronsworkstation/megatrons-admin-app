import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_AUTH_CONFIG } from '@/config/admin-auth.config';

export function middleware(request: NextRequest) {
  // Bypass only if explicitly disabled during early local development
  if (!ADMIN_AUTH_CONFIG.ENFORCE_AUTH) {
    return NextResponse.next();
  }

  const { pathname } = request.nextUrl;
  const staffToken = request.cookies.get(ADMIN_AUTH_CONFIG.AUTH_COOKIE_NAME)?.value;
  const isLoginPage = pathname === ADMIN_AUTH_CONFIG.SIGN_IN_ROUTE;

  // 1. Unauthenticated user attempting to access any dashboard route
  if (!staffToken && !isLoginPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = ADMIN_AUTH_CONFIG.SIGN_IN_ROUTE;
    loginUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // 2. Authenticated user visiting /login directly
  if (staffToken && isLoginPage) {
    const deskUrl = request.nextUrl.clone();
    deskUrl.pathname = '/desk';
    return NextResponse.redirect(deskUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
