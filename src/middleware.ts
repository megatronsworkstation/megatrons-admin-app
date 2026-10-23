import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_AUTH_CONFIG } from '@/config/admin-auth.config';

export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const staffToken =
    request.cookies.get(ADMIN_AUTH_CONFIG.AUTH_COOKIE_NAME)?.value ||
    request.cookies.get('mg_session')?.value ||
    request.cookies.get('__Host-mg_session')?.value;
  const isLoginPage = pathname === ADMIN_AUTH_CONFIG.SIGN_IN_ROUTE;
  const isPublicRoute =
    isLoginPage ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/auth');

  // 1. Unauthenticated user attempting to access any protected route
  if (!staffToken && !isPublicRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = ADMIN_AUTH_CONFIG.SIGN_IN_ROUTE;
    if (pathname !== '/') {
      loginUrl.searchParams.set('redirectTo', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // 2. Prevent redirect loops if an error param is present on /login
  if (staffToken && isLoginPage && searchParams.has('error')) {
    const response = NextResponse.next();
    response.cookies.delete(ADMIN_AUTH_CONFIG.AUTH_COOKIE_NAME);
    response.cookies.delete('mg_session');
    response.cookies.delete('__Host-mg_session');
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
