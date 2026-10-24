'use client';

import { useMemo } from 'react';
import { $api, type Schemas } from '@/lib/api/client';

export type Purchase = Schemas['AdminPurchase'];
export type Session = Schemas['AdminSession'];
export type Customer = Schemas['AdminUser'];
export type TodayCheckIn = Schemas['TodayCheckIn'];
export type Config = Schemas['AdminConfig'];

/** One customer payment: every purchase sharing a payment reference is reviewed together. */
export interface Order {
  key: string;
  reference: string;
  customer: Purchase['customer'];
  purchases: Purchase[];
  totalKobo: number;
  submittedAt: string | null;
  createdAt: string;
  status: Purchase['status'];
  latestReceipt: Purchase['latestReceipt'];
  hasDuplicateReceipt: boolean;
}

export function groupOrders(purchases: Purchase[]): Order[] {
  const map = new Map<string, Order>();
  for (const p of purchases) {
    const key = `${p.customer.id}:${p.paymentReference}`;
    const existing = map.get(key);
    if (existing) {
      existing.purchases.push(p);
      existing.totalKobo += p.expectedAmountKobo;
      existing.hasDuplicateReceipt ||= p.hasDuplicateReceipt;
      continue;
    }
    map.set(key, {
      key,
      reference: p.paymentReference,
      customer: p.customer,
      purchases: [p],
      totalKobo: p.expectedAmountKobo,
      submittedAt: p.submittedAt,
      createdAt: p.createdAt,
      status: p.status,
      latestReceipt: p.latestReceipt,
      hasDuplicateReceipt: p.hasDuplicateReceipt,
    });
  }
  return [...map.values()];
}

export function useConfig() {
  return $api.useQuery('get', '/v1/admin/config', {}, { staleTime: 60_000 });
}

export function usePaymentsToReview() {
  const query = $api.useQuery('get', '/v1/admin/purchases', {
    params: { query: { status: 'PENDING_VERIFICATION', sort: 'submittedAt', order: 'asc', limit: 100 } },
  });
  const orders = useMemo(() => groupOrders(query.data?.items ?? []), [query.data]);
  return { ...query, orders };
}

/** A paid purchase whose pass hasn't started. The API types these rows loosely; this is their shape. */
export interface PendingPurchase {
  id: string;
  purchaseId: string;
  customer: Schemas['UserRef'];
  plan: Schemas['PlanSnapshot'];
  paymentReference: string;
  expectedAmountKobo: number;
  submittedAt: string | null;
  createdAt: string;
}

/** Every paid, unstarted pass (the Desk's Pending tab). Unstarted passes never expire, so this is unpaginated. */
export function usePendingCheckIns() {
  const query = $api.useQuery('get', '/v1/admin/sessions/pending');
  const pending = useMemo(() => (query.data?.items ?? []) as PendingPurchase[], [query.data]);
  return { ...query, pending };
}

export function useActiveSessions(userId?: string) {
  return $api.useQuery('get', '/v1/admin/sessions/active', {
    params: { query: { limit: 100, ...(userId ? { userId } : {}) } },
  });
}

export function useTodayCheckIns(date?: string) {
  return $api.useQuery('get', '/v1/admin/check-ins/today', {
    params: { query: { limit: 100, order: 'desc', ...(date ? { date } : {}) } },
  });
}

export function useCustomer(id: string | null) {
  return $api.useQuery('get', '/v1/admin/users/{id}', { params: { path: { id: id ?? '' } } }, { enabled: !!id });
}

export function useCustomerPurchases(userId: string | null) {
  return $api.useQuery(
    'get',
    '/v1/admin/purchases',
    { params: { query: { userId: userId ?? '', limit: 50, order: 'desc' } } },
    { enabled: !!userId },
  );
}

export function useCustomerSessions(userId: string | null) {
  return $api.useQuery(
    'get',
    '/v1/admin/sessions',
    { params: { query: { userId: userId ?? '', limit: 20, order: 'desc' } } },
    { enabled: !!userId },
  );
}

export function useCheckInDetails(purchaseId: string | null) {
  return $api.useQuery(
    'get',
    '/v1/admin/check-in/{purchaseId}',
    { params: { path: { purchaseId: purchaseId ?? '' } } },
    { enabled: !!purchaseId, staleTime: 5_000 },
  );
}

export function useReceiptUrl(purchaseId: string | null, receiptId: string | null) {
  return $api.useQuery(
    'get',
    '/v1/admin/purchases/{id}/receipts/{receiptId}/url',
    { params: { path: { id: purchaseId ?? '', receiptId: receiptId ?? '' } } },
    // Signed URLs are short-lived; refetch before they lapse and never persist them.
    { enabled: !!purchaseId && !!receiptId, staleTime: 60_000, gcTime: 120_000 },
  );
}

export function useSearchCustomers(search: string) {
  const term = search.trim();
  return $api.useQuery(
    'get',
    '/v1/admin/users',
    { params: { query: { search: term, role: 'USER', limit: 8 } } },
    { enabled: term.length >= 2, staleTime: 10_000, placeholderData: (prev) => prev },
  );
}
