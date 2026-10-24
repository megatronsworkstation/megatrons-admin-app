import type { Schemas } from '@/lib/api/client';

type Config = Schemas['AdminConfig'];
export type ConfigPatch = Schemas['UpdateAdminConfigBody'];

export const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
] as const;

export type DayKey = (typeof DAYS)[number]['key'];
export type DayHours = { open: string; close: string } | 'closed';
export type Override = {
  date: string;
  closed?: boolean;
  open?: string;
  close?: string;
  note?: string;
};
export type LatePolicy = 'ALLOW_SHORTENED_WITH_ACK' | 'BLOCK_LATE_ACTIVATION';
export type Destination = Config['paymentDestinations'][number];

export interface Draft {
  weekly: Record<DayKey, DayHours>;
  overrides: Override[];
  lateHourlyPolicy: LatePolicy;
  destinations: Destination[];
  support: { email: string; phone: string; whatsapp: string };
}

/** What a save can change. Schedule tab: hours. Policies tab: rules, bank, support. */
export type SectionId = 'hours' | 'rules' | 'bank' | 'support';

export const SECTION_LABELS: Record<SectionId, string> = {
  hours: 'Opening hours & holidays',
  rules: 'Late arrival policy',
  bank: 'Receiving bank account',
  support: 'Support contacts',
};

export const SECTION_TAB: Record<SectionId, 'schedule' | 'policies'> = { hours: 'schedule', rules: 'policies', bank: 'policies', support: 'policies' };

function asOverride(o: Record<string, unknown>): Override {
  return {
    date: String(o.date ?? ''),
    closed: o.closed === true ? true : undefined,
    open: typeof o.open === 'string' ? o.open : undefined,
    close: typeof o.close === 'string' ? o.close : undefined,
    note: typeof o.note === 'string' && o.note ? o.note : undefined,
  };
}

export function fromConfig(c: Config): Draft {
  const weekly = Object.fromEntries(
    DAYS.map(({ key }) => {
      const v = c.schedule.weekly[key];
      return [key, v === 'closed' || !v ? 'closed' : { open: v.open, close: v.close }];
    }),
  ) as Record<DayKey, DayHours>;
  return {
    weekly,
    overrides: (c.schedule.overrides ?? []).map((o) => asOverride(o)).sort((a, b) => a.date.localeCompare(b.date)),
    lateHourlyPolicy: c.lateHourlyPolicy === 'BLOCK_LATE_ACTIVATION' ? 'BLOCK_LATE_ACTIVATION' : 'ALLOW_SHORTENED_WITH_ACK',
    destinations: c.paymentDestinations.map((d) => ({ ...d })),
    support: { email: c.support.email ?? '', phone: c.support.phone ?? '', whatsapp: c.support.whatsapp ?? '' },
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function changedSections(saved: Draft, draft: Draft): SectionId[] {
  const out: SectionId[] = [];
  if (!same(saved.weekly, draft.weekly) || !same(saved.overrides, draft.overrides)) out.push('hours');
  if (saved.lateHourlyPolicy !== draft.lateHourlyPolicy) out.push('rules');
  if (!same(saved.destinations, draft.destinations)) out.push('bank');
  if (!same(saved.support, draft.support)) out.push('support');
  return out;
}

const clean = (o: Override): Override => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Override;

/** Only the sections that changed are sent. Day counting is never sent: it isn't a setting. */
export function toPatch(saved: Draft, draft: Draft, existingSupport: Record<string, string>): ConfigPatch {
  const changed = changedSections(saved, draft);
  const patch: ConfigPatch = {};
  if (changed.includes('hours')) patch.schedule = { weekly: draft.weekly, overrides: draft.overrides.map(clean) };
  if (changed.includes('rules')) patch.lateHourlyPolicy = draft.lateHourlyPolicy;
  if (changed.includes('bank')) patch.paymentDestinations = draft.destinations;
  if (changed.includes('support')) {
    const support: Record<string, string> = { ...existingSupport };
    for (const [k, v] of Object.entries(draft.support)) {
      if (v.trim()) support[k] = v.trim();
      else delete support[k];
    }
    patch.support = support;
  }
  return patch;
}

/** Opening hours that close before they open. */
export function badDays(draft: Draft): DayKey[] {
  return DAYS.filter(({ key }) => {
    const h = draft.weekly[key];
    return h !== 'closed' && h.close <= h.open;
  }).map((d) => d.key);
}

export const validEmail = (v: string) => !v.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** The account customers are told to pay into (the first active one). */
export const activeAccount = (d: Draft) => d.destinations.find((x) => x.active);

export const digitsOnly = (v: string) => v.replace(/\s/g, '');

/** Nigerian account numbers (NUBAN) have 10 digits. */
export const validAccountNumber = (v: string) => /^\d{10}$/.test(digitsOnly(v));

/** "09:00" → "9:00 AM". */
export function clock(hhmm: string | undefined): string {
  if (!hhmm) return '—';
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`;
}
