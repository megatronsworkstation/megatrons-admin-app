/**
 * Desk sales (walk-in, cash, transfer at the counter, POS).
 *
 * The API has no admin sale endpoint yet. This is the contract the UI expects; it stays off until
 * the endpoint ships and NEXT_PUBLIC_DESK_SALES=1 is set. Until then the dialog says so plainly.
 */
export const DESK_SALES_ENABLED = process.env.NEXT_PUBLIC_DESK_SALES === '1';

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
}

export async function createDeskSale(sale: DeskSale): Promise<void> {
  const res = await fetch('/api/v1/admin/sales', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
    body: JSON.stringify(sale),
  });
  if (!res.ok) throw await res.json().catch(() => new Error(`HTTP ${res.status}`));
}
