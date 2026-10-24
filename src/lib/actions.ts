'use client';

import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { $api, type ApiFailure } from '@/lib/api/client';
import { describeError, isCode } from '@/lib/api/errors';
import { haptic } from '@/lib/device';

export function notifyError(title: string, error: ApiFailure, description = describeError(error)) {
  haptic('error');
  toast.error(title, { description });
}

export function notifyDone(title: string, description?: string) {
  haptic('success');
  toast.success(title, { description });
}

/** All desk and payment writes. Every one refreshes admin data when it settles. */
export function useStaffActions() {
  const client = useQueryClient();
  const refresh = () =>
    client.invalidateQueries({ predicate: (q) => q.queryKey[0] === 'get' && String(q.queryKey[1]).startsWith('/v1/admin/') });
  const opts = {
    onSettled: refresh,
    onError: (error: ApiFailure) => {
      // A stale screen is the common cause; refetch so the next look is right.
      if (isCode(error, 'INVALID_STATE') || isCode(error, 'RECEIPT_CHANGED')) refresh();
    },
  };

  return {
    refresh,
    confirmAndCheckIn: $api.useMutation('post', '/v1/admin/check-in/confirm', opts),
    verify: $api.useMutation('post', '/v1/admin/purchases/{id}/verify', opts),
    reject: $api.useMutation('post', '/v1/admin/purchases/{id}/reject', opts),
    checkIn: $api.useMutation('post', '/v1/admin/sessions/check-in', opts),
    recordVisit: $api.useMutation('post', '/v1/admin/sessions/{id}/check-in', opts),
    endSession: $api.useMutation('post', '/v1/admin/sessions/{id}/terminate', opts),
    suspend: $api.useMutation('post', '/v1/admin/users/{id}/suspend', opts),
    reactivate: $api.useMutation('post', '/v1/admin/users/{id}/reactivate', opts),
  };
}
