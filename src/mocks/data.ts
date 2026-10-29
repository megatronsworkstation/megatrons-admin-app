/**
 * Development-only sample data for the mock API (NEXT_PUBLIC_API_MOCKS=1). Never used in production.
 * Shapes follow openapi.json. Times are relative to "now" so every customer state shows up, and the
 * last 30 days have enough sales and visits for Reports and History.
 */
import type { Schemas } from '@/lib/api/client';

export type Purchase = Schemas['AdminPurchase'];
export type Session = Schemas['AdminSession'];
export type User = Schemas['AdminUser'];
export type Plan = Schemas['AdminPlan'];
export type Receipt = Schemas['AdminReceiptMeta'];
export type UserRef = Schemas['UserRef'];
type Snapshot = Schemas['PlanSnapshot'];
type Visit = Schemas['TodayCheckIn'];

/** The day to simulate. Pick one with ?mock=<scenario>; the tab remembers it. */
export const SCENARIOS = ['open', 'closing', 'closed', 'empty'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const iso = (ms: number) => new Date(ms).toISOString();
/** Lagos business date (WAT is UTC+1, no DST). */
export const watDate = (ms: number) => new Date(ms + HOUR).toISOString().slice(0, 10);
const watHM = (ms: number) => new Date(ms + HOUR).toISOString().slice(11, 16);
/** `h:m` Lagos time on the Lagos day containing `ms`. */
export const watAt = (ms: number, h: number, m = 0) => Math.floor((ms + HOUR) / DAY) * DAY - HOUR + h * HOUR + m * MIN;
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const watWeekday = (ms: number) => WEEKDAYS[new Date(ms + HOUR).getUTCDay()];

// Lives on globalThis with the data, so a hot reload never hands out an id twice.
const ids = globalThis as typeof globalThis & { __mgMockIds?: number };
export const newId = () => `0199a3b2-5c1e-7d2a-9f10-${String((ids.__mgMockIds = (ids.__mgMockIds ?? 0) + 1)).padStart(12, '0')}`;

/** Small seeded generator so every reload shows the same history. */
function random(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
}

export function snapshot(p: Plan): Snapshot {
  return {
    planId: p.id,
    title: p.title,
    icon: p.icon,
    color: p.color,
    priceKobo: p.priceKobo,
    currency: 'NGN',
    durationValue: p.durationValue,
    durationUnit: p.durationUnit,
    dayCountingMode: p.dayCountingMode,
    perks: p.perks
      .split(',')
      .map((label) => label.trim())
      .filter(Boolean)
      .map((label) => ({ key: label.toLowerCase().replace(/[^a-z]+/g, '-'), label })),
  };
}

export const ref = (u: User): UserRef => ({ id: u.id, name: u.name, email: u.email, phone: u.phone });

export function buildDb(scenario: Scenario) {
  ids.__mgMockIds = 0;
  const now = Date.now();
  const rand = random(7);

  // Normal hours (09:00–20:00 Lagos), except the scenario being tested.
  let opens: number | null = watAt(now, 9);
  let closes: number | null = watAt(now, 20);
  if (scenario === 'closing') closes = Math.ceil((now + 20 * MIN) / (5 * MIN)) * 5 * MIN;
  if (scenario === 'closed') {
    opens = null;
    closes = null;
  }

  const staff: UserRef = { id: newId(), name: 'Tolu Bankole', email: 'tolu@example.com', phone: null };
  const me: Schemas['Me'] = {
    ...staff,
    emailVerifiedAt: iso(now - 200 * DAY),
    role: 'ADMIN',
    status: 'ACTIVE',
    profileComplete: true,
    linkedProviders: ['GOOGLE'],
    createdAt: iso(now - 200 * DAY),
  };

  const types: Schemas['PlanType'][] = (['BASIC', 'VIP', 'CONFERENCE', 'ADDON'] as const).map((name) => ({
    id: newId(),
    name,
    perks:
      name === 'BASIC'
        ? 'Wi-Fi, Desk, Coffee'
        : name === 'VIP'
          ? 'Reserved desk, Locker, Priority room booking'
          : name === 'CONFERENCE'
            ? 'Projector, Whiteboard, Up to 8 people'
            : '',
    icon: (name === 'BASIC' ? 'coffee' : name === 'VIP' ? 'star' : name === 'CONFERENCE' ? 'users' : 'clock') as Schemas['PlanIcon'],
    createdAt: iso(now - 200 * DAY),
    updatedAt: iso(now - 200 * DAY),
  }));

  const weekly: Schemas['AdminConfig']['schedule']['weekly'] = Object.fromEntries(
    WEEKDAYS.map((d) => [d, d === 'sun' ? 'closed' : { open: '09:00', close: '20:00' }]),
  );
  weekly[watWeekday(now)] = opens != null && closes != null ? { open: watHM(opens), close: watHM(closes) } : 'closed';

  const config: Schemas['AdminConfig'] = {
    timezone: 'Africa/Lagos',
    dayCountingMode: 'ATTENDANCE_DAYS',
    lateHourlyPolicy: 'ALLOW_SHORTENED_WITH_ACK',
    schedule: { weekly, overrides: [{ date: `${new Date(now).getUTCFullYear()}-12-25`, closed: true, note: 'Christmas Day' }] },
    paymentDestinations: [{ id: 'primary', bankName: 'Example Bank', accountName: 'Megatron Ltd', accountNumber: '0123456789', active: true }],
    support: { email: 'support@example.com', phone: '+2348000000000' },
    today: {
      date: watDate(now),
      open: opens != null,
      isOpenNow: opens != null && closes != null && now >= opens && now < closes,
      opensAt: opens != null ? iso(opens) : null,
      closesAt: closes != null ? iso(closes) : null,
    },
  };

  const db = {
    scenario,
    opens,
    closes,
    staff,
    me,
    types,
    config,
    users: [] as User[],
    plans: [] as Plan[],
    purchases: [] as Purchase[],
    /** Every receipt version per purchase, oldest first (an order's purchases share one receipt). */
    receipts: new Map<string, Receipt[]>(),
    reviews: new Map<string, Schemas['PurchaseReview']>(),
    sessions: [] as Session[],
    visits: [] as Visit[],
    terminatedBy: new Map<string, UserRef>(),
  };
  if (scenario === 'empty') return db;

  db.plans = (
    [
      ['4-Hour Pass', 'BASIC', 250000, 4, 'HOURS', 'clock'],
      ['Day Pass', 'BASIC', 450000, 1, 'DAYS', 'sun'],
      ['10-Day Pass', 'BASIC', 3500000, 10, 'DAYS', 'calendar-days'],
      ['20-Day Pass', 'BASIC', 5000000, 20, 'DAYS', 'calendar-range'],
      ['VIP 10-Day', 'VIP', 6000000, 10, 'DAYS', 'crown'],
      ['Meeting Room', 'CONFERENCE', 1500000, 2, 'HOURS', 'presentation'],
      ['Locker', 'ADDON', 200000, 1, 'DAYS', 'lock'],
      ['Weekend Pass', 'BASIC', 600000, 2, 'DAYS', 'calendar-check'],
    ] as const
  ).map(([title, type, priceKobo, durationValue, durationUnit, icon]) => ({
    id: newId(),
    title,
    icon,
    color: '#AAFF7E',
    type,
    priceKobo,
    currency: 'NGN' as const,
    durationValue,
    durationUnit,
    dayCountingMode: durationUnit === 'DAYS' ? ('ATTENDANCE_DAYS' as const) : null,
    perks: types.find((t) => t.name === type)!.perks,
    accessSummary: durationUnit === 'HOURS' ? `${durationValue} hours from check-in` : `${durationValue} visit day${durationValue > 1 ? 's' : ''}`,
    status: title === 'Weekend Pass' ? ('ARCHIVED' as const) : ('ACTIVE' as const),
    archivedAt: title === 'Weekend Pass' ? iso(now - 40 * DAY) : null,
    createdAt: iso(now - 180 * DAY),
    updatedAt: iso(now - 20 * DAY),
  }));
  const plan = (title: string) => db.plans.find((p) => p.title === title)!;

  const names = [
    'Ada Nwosu', 'Chidi Okafor', 'Fatima Bello', 'Segun Adebayo', 'Ngozi Eze', 'Emeka Obi', 'Zainab Yusuf', 'Musa Garba',
    'Kunle Ajayi', 'Halima Musa', 'Grace Okoro', 'Femi Ojo', 'Blessing Uche', 'Kola Adeyemi', 'Victor Okon', 'Tunde Bakare',
    'Ibrahim Sule', 'Kemi Lawal', 'Bola Ige', 'Ifeanyi Nnaji', 'Amaka Obi', 'Yusuf Danjuma', 'Sade Ogun', 'Chioma Ibe',
  ];
  db.users = names.map((name, i) => ({
    id: newId(),
    name,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
    emailVerifiedAt: iso(now - 60 * DAY),
    phone: name === 'Kemi Lawal' ? null : `+234803${String(5510000 + i * 7919).slice(-7)}`,
    role: 'USER' as const,
    status: name === 'Victor Okon' ? ('SUSPENDED' as const) : ('ACTIVE' as const),
    suspendedAt: name === 'Victor Okon' ? iso(now - 11 * DAY) : null,
    suspensionReason: name === 'Victor Okon' ? 'Paid with the same receipt twice' : null,
    deactivatedAt: null,
    lastPurchaseAt: null,
    lastVerifiedPurchaseAt: null,
    hasActiveSession: false,
    pendingEmailChange: null,
    sessionsCount: 0,
    totalSpendKobo: 0,
    lastVisitAt: null,
    createdAt: iso(now - (220 - i * 3) * DAY),
  }));
  const user = (name: string) => db.users.find((u) => u.name === name)!;

  let refSeq = 4100;
  function order(
    name: string,
    titles: string[],
    status: Purchase['status'],
    o: { at: number; submittedAfter?: number; reviewedAfter?: number; reason?: string; versions?: number; pdf?: boolean },
  ) {
    const u = user(name);
    refSeq += 37;
    const reference = `MGT-${refSeq.toString(16).toUpperCase()}`;
    const total = titles.reduce((sum, t) => sum + plan(t).priceKobo, 0);
    const submittedAt = o.submittedAfter != null ? o.at + o.submittedAfter : null;
    const reviewedAt = o.reviewedAfter != null ? o.at + o.reviewedAfter : null;
    const versions: Receipt[] = [];
    if (submittedAt != null) {
      const count = o.versions ?? 1;
      for (let v = 1; v <= count; v++) {
        versions.push({
          id: newId(),
          version: v,
          originalFilename: o.pdf ? 'transfer-receipt.pdf' : `IMG_${2040 + refSeq + v}.png`,
          contentType: o.pdf ? 'application/pdf' : 'image/png',
          sizeBytes: 180_000 + v * 9_000,
          uploadedAt: iso(submittedAt - (count - v) * 4 * MIN),
          checksum: `sha256-${reference}-${v}`,
          purgedAt: null,
          duplicateOf: [],
        });
      }
    }
    return titles.map((title) => {
      const p = plan(title);
      const purchase: Purchase = {
        id: newId(),
        status,
        plan: snapshot(p),
        expectedAmountKobo: p.priceKobo,
        currency: 'NGN',
        paymentInstructions: {
          destinationId: 'primary',
          bankName: 'Example Bank',
          accountName: 'Megatron Ltd',
          accountNumber: '0123456789',
          paymentReference: reference,
          amountKobo: total,
          currency: 'NGN',
        },
        latestReceipt: versions.at(-1) ?? null,
        submittedAt: submittedAt != null ? iso(submittedAt) : null,
        reviewedAt: reviewedAt != null ? iso(reviewedAt) : null,
        rejectionReason: o.reason ?? null,
        usageSessionId: null,
        createdAt: iso(o.at),
        customer: ref(u),
        paymentReference: reference,
        hasDuplicateReceipt: false,
      };
      db.purchases.push(purchase);
      db.receipts.set(purchase.id, versions);
      if (reviewedAt != null) {
        db.reviews.set(purchase.id, {
          reviewedBy: staff,
          reviewedAt: iso(reviewedAt),
          reviewedReceiptId: versions.at(-1)?.id ?? null,
          reason: o.reason ?? null,
          verifiedPaymentReference: status === 'VERIFIED' ? `FT${String(refSeq).padStart(10, '0')}` : null,
          verifiedPaymentDestinationId: status === 'VERIFIED' ? 'primary' : null,
          verifiedAmountKobo: status === 'VERIFIED' ? total : null,
        });
      }
      u.lastPurchaseAt = iso(o.at);
      if (status === 'VERIFIED' && reviewedAt != null) u.lastVerifiedPurchaseAt = iso(reviewedAt);
      return purchase;
    });
  }

  /** A pass started at visits[0] and visited on each of the other times. */
  function pass(purchase: Purchase, visits: number[], end?: { status: 'TERMINATED' | 'EXPIRED'; at: number; reason?: string }) {
    const s = startSession(db, purchase, visits[0]);
    for (const time of visits.slice(1)) recordVisit(db, s, time);
    if (end) {
      s.status = end.status;
      if (end.status === 'TERMINATED') {
        s.terminatedAt = iso(end.at);
        s.terminationReason = end.reason ?? null;
        db.terminatedBy.set(s.id, staff);
      }
    }
    return s;
  }

  // ---- The last five months: a busy recent month for Reports, and an older tail for the storage cleanup ----
  const regulars = names.filter((n) => !['Victor Okon', 'Ibrahim Sule', 'Ada Nwosu'].includes(n));
  for (let d = 150; d >= 1; d--) {
    const day = now - d * DAY;
    if (watWeekday(day) === 'sun') continue;
    const nine = watAt(day, 9);
    const count = d > 30 ? Math.floor(rand() * 3) : 2 + Math.floor(rand() * 5);
    for (let k = 0; k < count; k++) {
      const name = regulars[Math.floor(rand() * regulars.length)];
      const roll = rand();
      const title = roll < 0.7 ? '4-Hour Pass' : roll < 0.9 ? 'Day Pass' : 'Meeting Room';
      const start = nine + Math.floor(rand() * 7 * HOUR);
      const [p] = order(name, [title], 'VERIFIED', { at: start - 40 * MIN, submittedAfter: 5 * MIN, reviewedAfter: 25 * MIN });
      pass(p, [start], { status: 'EXPIRED', at: start + plan(title).durationValue * HOUR });
    }
    if (rand() < 0.3) {
      const name = regulars[Math.floor(rand() * regulars.length)];
      order(name, ['4-Hour Pass'], 'REJECTED', { at: nine + 2 * HOUR, submittedAfter: 5 * MIN, reviewedAfter: 40 * MIN, reason: 'The receipt is for a different amount.' });
    }
  }

  const open = opens != null;
  const ago = (mins: number) => now - mins * MIN;
  /** `n` days ago at `h` o'clock Lagos time. */
  const dayAgo = (n: number, h = 10) => watAt(now - n * DAY, h);

  // ---- Multi-day passes in progress (they count only the days the customer comes in) ----
  {
    const [p] = order('Segun Adebayo', ['10-Day Pass'], 'VERIFIED', { at: dayAgo(16, 9), submittedAfter: 10 * MIN, reviewedAfter: 30 * MIN });
    const days = [16, 15, 13, 12, 9, 8, 6, 3, 1].map((n) => dayAgo(n));
    pass(p, open ? [...days, ago(150)] : days); // Day 10 of 10 today
  }
  {
    const [p] = order('Musa Garba', ['10-Day Pass'], 'VERIFIED', { at: dayAgo(9, 9), submittedAfter: 10 * MIN, reviewedAfter: 30 * MIN });
    const days = [9, 7, 5, 4, 2, 1].map((n) => dayAgo(n));
    pass(p, open ? [...days, ago(95)] : days);
  }
  {
    const [p] = order('Emeka Obi', ['10-Day Pass'], 'VERIFIED', { at: dayAgo(6, 9), submittedAfter: 10 * MIN, reviewedAfter: 30 * MIN });
    pass(p, [6, 4, 2].map((n) => dayAgo(n))); // Hasn't come in today
  }
  {
    const [p] = order('Zainab Yusuf', ['20-Day Pass'], 'VERIFIED', { at: dayAgo(25, 9), submittedAfter: 10 * MIN, reviewedAfter: 30 * MIN });
    pass(p, [25, 24, 22, 20, 19, 17, 15, 12, 11, 10, 8, 5, 3, 1].map((n) => dayAgo(n)));
  }
  {
    const [p] = order('Ifeanyi Nnaji', ['10-Day Pass'], 'VERIFIED', { at: dayAgo(8, 9), submittedAfter: 10 * MIN, reviewedAfter: 30 * MIN });
    pass(p, [8, 6, 5].map((n) => dayAgo(n)), { status: 'TERMINATED', at: ago(130), reason: 'Customer asked to cancel' });
  }

  // ---- On the floor now ----
  if (open) {
    const hourly = (name: string, startedMinsAgo: number) => {
      const [p] = order(name, ['4-Hour Pass'], 'VERIFIED', { at: ago(startedMinsAgo + 30), submittedAfter: 5 * MIN, reviewedAfter: 25 * MIN });
      pass(p, [ago(startedMinsAgo)]);
    };
    hourly('Chidi Okafor', 240 - 9); // ends in 9 min
    hourly('Fatima Bello', 240 - 33); // ends in 33 min
    hourly('Ngozi Eze', 81);
    hourly('Amaka Obi', 20);
    hourly('Tunde Bakare', 300); // ended an hour ago
  }

  // ---- Payments waiting for review ----
  order('Ada Nwosu', ['4-Hour Pass'], 'PENDING_VERIFICATION', { at: ago(10), submittedAfter: 3 * MIN });
  order('Grace Okoro', ['10-Day Pass', 'Locker'], 'PENDING_VERIFICATION', { at: ago(130), submittedAfter: 4 * MIN, versions: 2 });
  const [femi] = order('Femi Ojo', ['20-Day Pass'], 'PENDING_VERIFICATION', { at: ago(30), submittedAfter: 5 * MIN });
  order('Blessing Uche', ['Meeting Room'], 'PENDING_VERIFICATION', { at: ago(45), submittedAfter: 4 * MIN, pdf: true });
  order('Kola Adeyemi', ['4-Hour Pass'], 'PENDING_VERIFICATION', { at: ago(200), submittedAfter: 10 * MIN });
  order('Victor Okon', ['Day Pass'], 'PENDING_VERIFICATION', { at: ago(60), submittedAfter: 2 * MIN });

  // Femi's receipt is the same file as one already approved for Kunle.
  const [kunle] = order('Kunle Ajayi', ['10-Day Pass'], 'VERIFIED', { at: dayAgo(1, 15), submittedAfter: 5 * MIN, reviewedAfter: 20 * MIN });
  femi.latestReceipt!.duplicateOf = [{ purchaseId: kunle.id, receiptId: kunle.latestReceipt!.id }];
  femi.hasDuplicateReceipt = true;

  // ---- Paid, not started ----
  order('Halima Musa', ['4-Hour Pass'], 'VERIFIED', { at: ago(300), submittedAfter: 10 * MIN, reviewedAfter: 60 * MIN });
  order('Emeka Obi', ['4-Hour Pass'], 'VERIFIED', { at: ago(180), submittedAfter: 5 * MIN, reviewedAfter: 60 * MIN });

  // ---- Other states ----
  order('Ibrahim Sule', ['10-Day Pass'], 'AWAITING_RECEIPT', { at: ago(30) });
  order('Kemi Lawal', ['4-Hour Pass'], 'REJECTED', {
    at: dayAgo(2, 14),
    submittedAfter: 5 * MIN,
    reviewedAfter: 50 * MIN,
    reason: 'The amount is less than the order. We received ₦2,000.',
  });
  order('Bola Ige', ['Day Pass'], 'CANCELLED', { at: dayAgo(4, 11) });

  return db;
}

export type MockDb = ReturnType<typeof buildDb>;

/** Closing time for the business day containing `at` (20:00 Lagos on other days). */
export function closingFor(db: MockDb, at: number) {
  if (watDate(at) === watDate(Date.now()) && db.closes != null) return db.closes;
  return watAt(at, 20);
}

/** Start a pass from a verified purchase, with its first visit at `at`. */
export function startSession(db: MockDb, p: Purchase, at: number) {
  const hourly = p.plan.durationUnit === 'HOURS';
  const fullEnd = at + p.plan.durationValue * HOUR;
  const end = hourly ? Math.min(fullEnd, closingFor(db, at)) : closingFor(db, at);
  const s: Session = {
    id: newId(),
    status: 'ACTIVE',
    effectiveStatus: 'ACTIVE',
    plan: p.plan,
    purchaseId: p.id,
    startedAt: iso(at),
    startBusinessDate: watDate(at),
    expiresAt: hourly ? iso(end) : null,
    currentAccessEndsAt: iso(end),
    shortenedFromMinutes: hourly && end < fullEnd ? p.plan.durationValue * 60 : null,
    terminatedAt: null,
    terminationReason: null,
    progress: {
      kind: hourly ? 'HOURLY' : p.plan.durationValue === 1 ? 'SINGLE_DAY' : 'ATTENDANCE_DAYS',
      daysUsed: hourly ? null : 0,
      daysTotal: hourly ? null : p.plan.durationValue,
      daysRemaining: hourly ? null : p.plan.durationValue,
      remainingSeconds: null,
      attendingToday: false,
      displayText: '',
    },
    customer: p.customer,
  };
  p.usageSessionId = s.id;
  db.sessions.push(s);
  recordVisit(db, s, at);
  return s;
}

/** One visit (check-in) on the business day containing `at`. */
export function recordVisit(db: MockDb, s: Session, at: number) {
  const hourly = s.plan.durationUnit === 'HOURS';
  const close = closingFor(db, at);
  const visit = {
    id: newId(),
    usageSessionId: s.id,
    businessDate: watDate(at),
    checkedInAt: iso(at),
    accessEndsAt: hourly ? s.expiresAt! : iso(close),
    closingAt: iso(close),
    customer: s.customer,
    plan: s.plan,
    sessionStatus: s.status,
    checkedInBy: db.staff,
  };
  db.visits.push(visit);
  if (!hourly) {
    s.progress.daysUsed = (s.progress.daysUsed ?? 0) + 1;
    s.currentAccessEndsAt = iso(close);
  }
  return visit;
}

/** Bring the time-based fields up to date before answering a request. */
export function tick(db: MockDb) {
  const now = Date.now();
  const today = watDate(now);
  for (const s of db.sessions) {
    const hourly = s.plan.durationUnit === 'HOURS';
    if (s.status === 'ACTIVE') {
      if (hourly && new Date(s.expiresAt!).getTime() <= now) s.status = 'EXPIRED';
      const usedUp = (s.progress.daysUsed ?? 0) >= (s.progress.daysTotal ?? 0);
      if (!hourly && usedUp && new Date(s.currentAccessEndsAt!).getTime() <= now) s.status = 'EXPIRED';
    }
    s.effectiveStatus = s.status;
    if (hourly) {
      const left = Math.max(0, Math.round((new Date(s.expiresAt!).getTime() - now) / 1000));
      s.progress.remainingSeconds = s.status === 'ACTIVE' ? left : 0;
      s.progress.attendingToday = s.status === 'ACTIVE';
      s.progress.displayText = s.status === 'ACTIVE' ? `${Math.ceil(left / 60)} min left` : 'Ended';
    } else {
      s.progress.daysRemaining = (s.progress.daysTotal ?? 0) - (s.progress.daysUsed ?? 0);
      s.progress.attendingToday = s.status === 'ACTIVE' && db.visits.some((v) => v.usageSessionId === s.id && v.businessDate === today);
      s.progress.displayText = `Day ${s.progress.daysUsed} of ${s.progress.daysTotal}`;
    }
  }
  const byId = new Map(db.sessions.map((s) => [s.id, s]));
  for (const v of db.visits) v.sessionStatus = byId.get(v.usageSessionId)!.status;
  for (const u of db.users) u.hasActiveSession = db.sessions.some((s) => s.customer.id === u.id && s.status === 'ACTIVE');
}
