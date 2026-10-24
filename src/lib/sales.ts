/** Desk sales (walk-in, cash, transfer at the counter, POS) via POST /v1/admin/sales (megatrons-api#17). */

export type DeskPaymentMethod = 'CASH' | 'TRANSFER' | 'POS';

export interface DeskSale {
  userId: string;
  planId: string;
  paymentMethod: DeskPaymentMethod;
  amountReceivedKobo: number;
  /** Bank or POS transaction reference. Required for TRANSFER and POS. */
  transactionReference?: string;
  /** Start the pass and record today's visit in the same step. */
  checkIn: boolean;
  /** Hourly pass near closing: the shorter minutes the customer agreed to. */
  acknowledgedShortenedMinutes?: number;
}

/**
 * The caller keeps one idempotency key per sale attempt and sends it again on retry, so a
 * timeout followed by a retry can never record the same cash twice.
 */
export async function createDeskSale(sale: DeskSale, idempotencyKey: string): Promise<void> {
  const res = await fetch('/api/v1/admin/sales', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(sale),
  });
  if (res.ok) return;
  const error = await res.json().catch(() => null);
  // An API from before megatrons-api#17 has no such route: say it needs the update, not "try again".
  if (error?.code === 'NOT_FOUND' && error.message === 'Route not found.') throw { ...error, code: 'NOT_IMPLEMENTED' };
  throw error ?? new Error(`HTTP ${res.status}`);
}
