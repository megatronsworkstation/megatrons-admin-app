/**
 * Receipt storage cleanup: deletes the receipt files of passes that ended more than 3 months ago.
 * Endpoints come with megatrons-api#17. Plain fetch so the Settings card can send its own Idempotency-Key.
 * The order, payment and review records stay; only the files go.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiFailure, Schemas } from '@/lib/api/client';

/** The API refuses anything shorter. */
export const MIN_DAYS = 90;
const PATH = '/v1/admin/storage/receipts/cleanup';

export type CleanupPreview = Schemas['ReceiptCleanupPreview'];
export type CleanupResult = Schemas['ReceiptCleanupResult'];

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

/** totalBytes and limitBytes are null when the store can't tell (S3); Supabase Free's limit is 1 GB. */
export type StorageUsage = Schemas['StorageUsage'];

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
