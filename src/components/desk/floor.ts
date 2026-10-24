import type { Session, TodayCheckIn } from '@/lib/queries';

export interface FloorEntry {
  checkIn: TodayCheckIn;
  session: Session | undefined;
  hourly: boolean;
  /** Milliseconds of access left today (hourly passes), or until closing (multi-day). */
  msLeft: number;
  ended: boolean;
}

export const ENDING_SOON_MS = 15 * 60_000;

/** Everyone who checked in today, with hourly passes ending soonest first, then by arrival. */
export function buildFloor(checkIns: TodayCheckIn[], active: Session[], now: number): FloorEntry[] {
  const byId = new Map(active.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const entries: FloorEntry[] = [];
  for (const c of checkIns) {
    if (seen.has(c.usageSessionId)) continue;
    seen.add(c.usageSessionId);
    const session = byId.get(c.usageSessionId);
    const hourly = (session?.progress.kind ?? (c.plan.durationUnit === 'HOURS' ? 'HOURLY' : 'ATTENDANCE_DAYS')) === 'HOURLY';
    const endsAt = new Date(session?.currentAccessEndsAt ?? c.accessEndsAt).getTime();
    const msLeft = endsAt - now;
    const ended = msLeft <= 0 || c.sessionStatus !== 'ACTIVE';
    entries.push({ checkIn: c, session, hourly, msLeft, ended });
  }
  return entries.sort((a, b) => {
    if (a.ended !== b.ended) return a.ended ? 1 : -1;
    if (a.hourly !== b.hourly) return a.hourly ? -1 : 1;
    if (a.hourly) return a.msLeft - b.msLeft;
    return new Date(a.checkIn.checkedInAt).getTime() - new Date(b.checkIn.checkedInAt).getTime();
  });
}
