import type { ApiFailure, Schemas } from './client';

type ErrorCode = Schemas['Error']['code'];

/** Every API error becomes a sentence staff can act on, never a raw code. */
const MESSAGES: Partial<Record<ErrorCode, string>> = {
  UNAUTHENTICATED: 'You were signed out. Sign in again to continue.',
  FORBIDDEN: "Your account can't do this. Ask a manager.",
  NOT_FOUND: "That record doesn't exist any more. It may have been removed.",
  ACCOUNT_INACTIVE: 'This account is suspended or deactivated. Ask a manager.',
  RECEIPT_CHANGED: 'The customer sent a new receipt. Review the new one.',
  PAYMENT_AMOUNT_MISMATCH: "The amount received doesn't match the order.",
  PAYMENT_ALREADY_USED: 'That bank transaction was already used for another order.',
  USER_HAS_ACTIVE_SESSION: 'They still have a pass running. Record a visit on that pass instead.',
  SESSION_EXPIRED: 'That pass has already ended.',
  SESSION_TERMINATED: 'That pass was ended by staff.',
  OUTSIDE_OPENING_HOURS: "We're closed right now, so check-in is off.",
  INSUFFICIENT_TIME_BEFORE_CLOSING: 'There is no time left before closing today.',
  INVALID_STATE: 'Someone just handled this. The screen has been refreshed.',
  PLAN_UNAVAILABLE: "That pass isn't on sale any more.",
  DUPLICATE_PLAN_TITLE: 'Another plan already has that name.',
  RATE_LIMITED: 'Too many tries. Wait a moment and try again.',
  REQUEST_IN_PROGRESS: 'Still working on the last request. Give it a second.',
  NOT_IMPLEMENTED: "This needs an API update that isn't live yet.",
  VALIDATION_ERROR: 'Some details need fixing.',
};

export function describeError(error: ApiFailure): string {
  if (!error) return 'Something went wrong. Try again.';
  if (error instanceof Error) {
    // Offline means the request never left. Otherwise it may have arrived, so don't promise it didn't.
    return navigator.onLine === false ? "You're offline. Nothing was saved." : "Couldn't reach the server. Check the connection and try again.";
  }
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]!;
  return error.message || 'Something went wrong. Try again.';
}

export function isCode(error: ApiFailure, code: ErrorCode): boolean {
  return !!error && !(error instanceof Error) && error.code === code;
}
