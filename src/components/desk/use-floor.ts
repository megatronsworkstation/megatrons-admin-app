import { useMemo } from 'react';
import { useActiveSessions, useTodayCheckIns } from '@/lib/queries';
import { useNow } from '@/lib/use-now';
import { buildFloor, ENDING_SOON_MS } from './floor';

/** Today's floor, kept current. Shares its queries with the Desk page, so the nav badge costs nothing extra. */
export function useFloor() {
  const now = useNow(15_000);
  const checkIns = useTodayCheckIns();
  const active = useActiveSessions();
  const floor = useMemo(() => buildFloor(checkIns.data?.items ?? [], active.data?.items ?? [], now), [checkIns.data, active.data, now]);
  return { floor, now, isPending: checkIns.isPending || active.isPending };
}

/** Hourly passes ending in the next 15 minutes: the Desk badge. */
export function useEndingSoonCount() {
  return useFloor().floor.filter((e) => e.hourly && !e.ended && e.msLeft <= ENDING_SOON_MS).length;
}
