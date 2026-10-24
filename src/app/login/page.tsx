'use client';

import { LogIn, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/misc';
import { Logo } from '@/components/brand/logo';
import { signInWithGoogle, useMe } from '@/lib/auth';
import { safeReturnPath } from '@/lib/return-path';

const ERRORS: Record<string, string> = {
  not_admin: "That Google account isn't on the staff list. Ask a manager to add you.",
  unauthorized: "That Google account isn't on the staff list. Ask a manager to add you.",
  invalid_state: 'Sign-in took too long. Try again.',
  missing_token: 'Sign-in didn’t finish. Try again.',
  handover_failed: "That sign-in didn't start in this browser, or it took too long. Sign in again.",
  oauth_not_configured: "Google sign-in isn't set up on the server yet.",
  token_exchange_failed: "Google didn't confirm the sign-in. Try again.",
};


function LoginCard() {
  const params = useSearchParams();
  const router = useRouter();
  const me = useMe();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const errorCode = params.get('error');
  const returnTo = safeReturnPath(params.get('redirectTo'));

  useEffect(() => {
    if (me.data?.role === 'ADMIN' && !errorCode) router.replace(returnTo);
  }, [me.data, errorCode, returnTo, router]);

  return (
    <div className="w-full max-w-[380px] space-y-5">
      <div className="md:hidden">
        <Logo className="mb-6 h-14 w-[52px] text-accent-fg" />
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-[28px] font-semibold tracking-tight">Staff sign in</h1>
        <p className="text-sm leading-relaxed text-fg-2">Use the Google account your manager added. Customers sign in on the main app instead.</p>
      </div>
      {errorCode || failed ? (
        <Notice tone="danger" icon={ShieldAlert} title="Couldn't sign you in">
          {failed ? "Couldn't reach the server. Check your connection and try again." : (ERRORS[errorCode!] ?? 'Sign-in failed. Try again.')}
        </Notice>
      ) : null}
      <Button
        size="lg"
        block
        icon={LogIn}
        isPending={pending}
        className="bg-white text-[#1f1f1f] data-hovered:bg-white/90"
        onPress={async () => {
          setPending(true);
          setFailed(false);
          try {
            await signInWithGoogle(`/auth/callback?returnPath=${encodeURIComponent(returnTo)}`);
          } catch {
            setFailed(true);
            setPending(false);
          }
        }}
      >
        Continue with Google
      </Button>
      <Notice tone="neutral" icon={ShieldCheck} title="Not on the staff list?">
        Ask a manager to add you as an admin.
      </Notice>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh bg-bg" data-theme-surface>
      <section
        className="relative hidden w-1/2 flex-col justify-between overflow-hidden p-16 md:flex"
        style={{ background: 'linear-gradient(140deg, #001E12, #002B1A 60%, #033522)' }}
      >
        <div aria-hidden className="absolute -right-24 -top-40 size-[520px] rounded-full" style={{ background: 'radial-gradient(circle, #AAFF7E2E, transparent 70%)' }} />
        <div className="relative flex items-center gap-3">
          <Logo className="h-[39px] w-9 text-[#AAFF7E]" />
          <span className="font-display text-lg font-semibold text-[#F3FFEB]">Megatron&apos;s Workstation</span>
        </div>
        <div className="relative space-y-4">
          <p className="font-display text-[56px] leading-[1.05] tracking-tight text-white">
            One space.
            <br />
            Infinite ideas.
          </p>
          <p className="max-w-[440px] text-base leading-relaxed text-[#B2C8B6]">The staff app for the front desk, payments and the people who run the hub.</p>
        </div>
        <p className="relative text-[13px] text-[#7A9483]">Staff only</p>
      </section>
      <section className="flex flex-1 items-center justify-center bg-surface px-6 py-[max(40px,env(safe-area-inset-top))]">
        <Suspense>
          <LoginCard />
        </Suspense>
      </section>
    </div>
  );
}
