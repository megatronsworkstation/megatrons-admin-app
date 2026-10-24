/**
 * Sign-in handover (megatrons-api#17). The browser that starts Google sign-in keeps a secret
 * verifier in an httpOnly cookie. The API's redirect back carries only a one-time code, which
 * this app's server swaps for a session together with that verifier. A sign-in link made in
 * another browser has no matching verifier here, so it can't sign anyone into someone else's account.
 */
import { createHash, randomBytes } from 'node:crypto';

export const HANDOVER_COOKIE = 'mg_handover';

export const handoverCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/auth',
};

export function newVerifier() {
  return randomBytes(32).toString('base64url');
}

export function challengeFor(verifier: string) {
  return createHash('sha256').update(verifier).digest('base64url');
}
