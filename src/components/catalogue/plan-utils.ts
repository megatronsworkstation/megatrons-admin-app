import type { Schemas } from '@/lib/api/client';

export type Plan = Schemas['AdminPlan'];
export type PlanTier = Plan['type'];
export type PlanTypeRecord = Schemas['PlanType'] & { icon?: string | null };

export const TIERS: { id: PlanTier; label: string }[] = [
  { id: 'BASIC', label: 'Basic' },
  { id: 'VIP', label: 'VIP' },
  { id: 'CONFERENCE', label: 'Conference' },
  { id: 'ADDON', label: 'Add-on' },
];

export const tierLabel = (tier: PlanTier) => TIERS.find((t) => t.id === tier)?.label ?? tier;

export function splitPerks(perks: string | null | undefined): string[] {
  return (perks ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
}

export function planLength(value: number, unit: Plan['durationUnit']): string {
  if (unit === 'HOURS') return `${value} hour${value === 1 ? '' : 's'}`;
  return `${value} visit day${value === 1 ? '' : 's'}`;
}

/** The Duration column: "4 hours", "10 days". */
export function planDuration(value: number, unit: Plan['durationUnit']): string {
  return `${value} ${unit === 'HOURS' ? 'hour' : 'day'}${value === 1 ? '' : 's'}`;
}

/** The fixed rule, in plain words. Multi-day passes only ever count the days the customer comes in. */
export function planRule(unit: Plan['durationUnit']): string {
  if (unit === 'HOURS') return 'starts at check-in';
  return 'counts only the days they come in';
}

export function planSummary(plan: Pick<Plan, 'durationValue' | 'durationUnit'>): string {
  return `${planLength(plan.durationValue, plan.durationUnit)} · ${planRule(plan.durationUnit)}`;
}

/** Query keys are ['get', path, init]; refresh every plans and tier list after a change. */
export const isCatalogueQuery = (key: readonly unknown[]) =>
  key[0] === 'get' && typeof key[1] === 'string' && (key[1].startsWith('/v1/admin/plans') || key[1].startsWith('/v1/admin/types'));
