/**
 * Receipt storage cleanup: deletes the receipt files of passes that ended more than 3 months ago.
 * Endpoints come with megatrons-api#17; they aren't in openapi.json until it lands, hence plain fetch.
 * The order, payment and review records stay; only the files go.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiFailure } from '@/lib/api/client';

/** The API refuses anything shorter. */
export const MIN_DAYS = 90;
const PATH = '/v1/admin/storage/receipts/cleanup';

export interface CleanupPreview {
  olderThanDays: number;
  cutoff: string;
  receipts: number;
  bytes: number;
  orders: number;
  oldestEndedAt: string | null;
  purgedSoFar: number;
  purgedBytesSoFar: number;
}

export interface CleanupResult {
  olderThanDays: number;
  cutoff: string;
  deleted: number;
  bytes: number;
  failed: number;
}

async function call<T>(init?: RequestInit, query = ''): Promise<T> {
  const res = await fetch(`/api${PATH}${query}`, { credentials: 'include', ...init });
  if (!res.ok) throw ((await res.json().catch(() => null)) ?? new Error(`HTTP ${res.status}`)) as ApiFailure;
  return res.json() as Promise<T>;
}

export function useCleanupPreview(olderThanDays = MIN_DAYS) {
  return useQuery({
    queryKey: ['get', PATH, { olderThanDays }],
    queryFn: () => call<CleanupPreview>(undefined, `?olderThanDays=${olderThanDays}`),
    retry: false,
  });
}

export function useCleanStorage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: { olderThanDays: number; reason?: string; idempotencyKey: string }) =>
      call<CleanupResult>({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': body.idempotencyKey },
        body: JSON.stringify({ olderThanDays: body.olderThanDays, reason: body.reason }),
      }),
    // Receipt metadata now carries purgedAt; refetch anything that shows receipts.
    onSettled: () => client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'get' && String(q.queryKey[1]).startsWith('/v1/admin/') }),
  });
}

/** When a receipt's file was deleted by a cleanup, if it was. Typed loosely until openapi.json has purgedAt. */
export function purgedAt(receipt: object | null | undefined): string | null {
  return (receipt as { purgedAt?: string | null } | null | undefined)?.purgedAt ?? null;
}

export interface StorageUsage {
  driver: 's3' | 'supabase';
  receiptsBytes: number;
  receiptsCount: number;
  /** Whole project file storage, when the API can know it (Supabase); otherwise null. */
  totalBytes: number | null;
  /** The plan's storage limit (Supabase Free: 1 GB), or null when there isn't one. */
  limitBytes: number | null;
  updatedAt: string;
}

export function useStorageUsage() {
  return useQuery({
    queryKey: ['get', '/v1/admin/storage/usage'],
    queryFn: async () => {
      const res = await fetch('/api/v1/admin/storage/usage', { credentials: 'include' });
      if (!res.ok) throw ((await res.json().catch(() => null)) ?? new Error(`HTTP ${res.status}`)) as ApiFailure;
      return res.json() as Promise<StorageUsage>;
    },
    retry: false,
    staleTime: 5 * 60_000,
  });
}
