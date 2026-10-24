'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Logo } from '@/components/brand/logo';
import { AppShell } from '@/components/shell/app-shell';
import { isCode } from '@/lib/api/errors';
import { signOut, useMe } from '@/lib/auth';
import { RealtimeProvider } from '@/lib/realtime';

function Splash() {
  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-bg">
      <Logo className="h-12 w-11 animate-pulse text-accent-fg" />
      <p className="text-sm text-fg-3">Opening the staff app…</p>
    </div>
  );
}

/** Staff only: the signed-in account must be an admin. */
export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const signedOut = isCode(me.error, 'UNAUTHENTICATED');
  const notStaff = !!me.data && me.data.role !== 'ADMIN';

  useEffect(() => {
    if (signedOut) router.replace(`/login?redirectTo=${encodeURIComponent(pathname)}`);
    else if (notStaff) signOut('not_admin');
  }, [signedOut, notStaff, pathname, router]);

  if (!me.data || signedOut || notStaff) return <Splash />;

  return (
    <RealtimeProvider enabled>
      <AppShell>{children}</AppShell>
    </RealtimeProvider>
  );
}
