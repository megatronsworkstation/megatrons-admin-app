/**
 * Development-only mock of the Megatron API, modelled on the API's own rules (check-in eligibility,
 * order-wide verification, shortened-time acknowledgement). State lives in memory for the tab.
 */
import { delay, http, HttpResponse, type HttpResponseResolver } from 'msw';
import type { Schemas } from '@/lib/api/client';
import {
  buildDb,
  closingFor,
  DAY,
  HOUR,
  iso,
  MIN,
  newId,
  recordVisit,
  ref,
  snapshot,
  startSession,
  tick,
  watDate,
  type MockDb,
  type Plan,
  type Purchase,
  type Receipt,
  type Scenario,
  type Session,
  type User,
} from './data';
import { freeIcon, isPlanIcon } from '@/components/catalogue/plan-icon';
import { receiptPdf, receiptSvg } from './receipts';

type Code = Schemas['Error']['code'];
const STATUS: Partial<Record<Code, number>> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  ACCOUNT_INACTIVE: 403,
  VALIDATION_ERROR: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

class ApiFail {
  constructor(
    readonly code: Code,
    readonly message: string,
    readonly fieldErrors?: Record<string, string[]>,
    readonly details?: Record<string, unknown>,
  ) {}
}
function fail(code: Code, message: string, fieldErrors?: Record<string, string[]>, details?: Record<string, unknown>): never {
  throw new ApiFail(code, message, fieldErrors, details);
}

let db: MockDb;
/** Desk sales by Idempotency-Key, for replaying retries. */
const sales = new Map<string, { body: string; result: unknown }>();
/** Storage cleanups by Idempotency-Key. */
const cleanups = new Map<string, unknown>();

type PurgeableReceipt = Receipt & { purgedAt?: string | null };

/** Receipts of orders whose pass ended before the cutoff, as the API's cleanup picks them. */
function cleanupCandidates(olderThanDays: number) {
  const cutoff = Date.now() - olderThanDays * DAY;
  const receipts = new Map<string, PurgeableReceipt>();
  const orders = new Set<string>();
  let oldestEnd: number | null = null;
  for (const s of db.sessions) {
    if (s.status === 'ACTIVE') continue;
    const end = Date.parse(s.terminatedAt ?? s.expiresAt ?? s.currentAccessEndsAt ?? s.startedAt);
    if (end >= cutoff) continue;
    const p = findPurchase(s.purchaseId);
    for (const r of (db.receipts.get(p.id) ?? []) as PurgeableReceipt[]) {
      if (r.purgedAt) continue;
      receipts.set(r.id, r);
      orders.add(p.paymentReference);
      oldestEnd = oldestEnd == null ? end : Math.min(oldestEnd, end);
    }
  }
  return { cutoff, receipts: [...receipts.values()], orders: orders.size, oldestEnd };
}

function purgedTotals() {
  const all = new Map<string, PurgeableReceipt>();
  for (const list of db.receipts.values()) for (const r of list as PurgeableReceipt[]) if (r.purgedAt) all.set(r.id, r);
  return { purgedSoFar: all.size, purgedBytesSoFar: [...all.values()].reduce((n, r) => n + r.sizeBytes, 0) };
}

/** Wraps a resolver: realistic latency, up-to-date clocks, and API-shaped errors. */
function api(resolver: HttpResponseResolver<Record<string, string>, never>): HttpResponseResolver<Record<string, string>, never> {
  return async (info) => {
    await delay();
    tick(db);
    try {
      return await resolver(info);
    } catch (e) {
      if (!(e instanceof ApiFail)) throw e;
      return HttpResponse.json(
        { code: e.code, message: e.message, fieldErrors: e.fieldErrors, details: e.details, requestId: `mock-${newId().slice(-6)}` },
        { status: STATUS[e.code] ?? 409 },
      );
    }
  };
}

const V = '/api/v1';
const json = (body: unknown, status = 200) => HttpResponse.json(body as never, { status });
const q = (request: Request) => new URL(request.url).searchParams;
const body = async <T>(request: Request) => (await request.json().catch(() => ({}))) as T;

function page<T>(items: T[], params: URLSearchParams) {
  const limit = Math.min(Number(params.get('limit') ?? 20), 100);
  const start = Number(params.get('cursor') ?? 0);
  return { items: items.slice(start, start + limit), nextCursor: start + limit < items.length ? String(start + limit) : null };
}

function sorted<T>(items: T[], key: (t: T) => string | number | null | undefined, order: string | null) {
  const dir = order === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const x = key(a) ?? '';
    const y = key(b) ?? '';
    return x < y ? -dir : x > y ? dir : 0;
  });
}

/** Name, email, phone (any format) or payment reference. */
function matches(term: string | null, ...fields: (string | null | undefined)[]) {
  const t = term?.trim().toLowerCase();
  if (!t) return true;
  const digits = t.replace(/\D/g, '').replace(/^0/, '');
  return fields.some((f) => f && (f.toLowerCase().includes(t) || (digits.length >= 4 && f.replace(/\D/g, '').includes(digits))));
}

const inRange = (date: string | null | undefined, from: string | null, to: string | null) =>
  !!date && (!from || date >= from) && (!to || date <= to);

const findUser = (id: string) => db.users.find((u) => u.id === id) ?? fail('NOT_FOUND', 'Customer not found.');
const findPlan = (id: string) => db.plans.find((p) => p.id === id) ?? fail('NOT_FOUND', 'Plan not found.');
const findPurchase = (id: string) => db.purchases.find((p) => p.id === id) ?? fail('NOT_FOUND', 'Purchase not found.');
const findSession = (id: string) => db.sessions.find((s) => s.id === id) ?? fail('NOT_FOUND', 'Session not found.');
const orderOf = (p: Purchase) => db.purchases.filter((o) => o.paymentReference === p.paymentReference && o.customer.id === p.customer.id);

function detail(p: Purchase): Schemas['AdminPurchaseDetail'] {
  return {
    ...p,
    receipts: db.receipts.get(p.id) ?? [],
    review: db.reviews.get(p.id) ?? {
      reviewedBy: null,
      reviewedAt: null,
      reviewedReceiptId: null,
      reason: null,
      verifiedPaymentReference: null,
      verifiedPaymentDestinationId: null,
      verifiedAmountKobo: null,
    },
  };
}

function sessionDetail(s: Session): Schemas['AdminSessionDetail'] {
  const p = findPurchase(s.purchaseId);
  const review = db.reviews.get(p.id);
  return {
    ...s,
    checkIns: db.visits
      .filter((v) => v.usageSessionId === s.id)
      .map(({ id, usageSessionId, businessDate, checkedInAt, accessEndsAt, closingAt }) => ({ id, usageSessionId, businessDate, checkedInAt, accessEndsAt, closingAt })),
    purchase: {
      id: p.id,
      paymentReference: p.paymentReference,
      verifiedPaymentReference: review?.verifiedPaymentReference ?? null,
      verifiedAmountKobo: review?.verifiedAmountKobo ?? null,
      reviewedBy: review?.reviewedBy ?? null,
      reviewedAt: review?.reviewedAt ?? null,
    },
    terminatedBy: db.terminatedBy.get(s.id) ?? null,
  };
}

const visitOf = (v: MockDb['visits'][number]): Schemas['CheckIn'] => ({
  id: v.id,
  usageSessionId: v.usageSessionId,
  businessDate: v.businessDate,
  checkedInAt: v.checkedInAt,
  accessEndsAt: v.accessEndsAt,
  closingAt: v.closingAt,
});

const isOpenNow = () => db.opens != null && db.closes != null && Date.now() >= db.opens && Date.now() < db.closes;
const activeSessionOf = (userId: string) =>
  db.sessions.find((s) => s.customer.id === userId && s.status === 'ACTIVE' && (!s.expiresAt || new Date(s.expiresAt).getTime() > Date.now()));

function hourlyAccess(p: Purchase) {
  const now = Date.now();
  const requested = now + p.plan.durationValue * HOUR;
  const expires = Math.min(requested, db.closes!);
  return { expires, grantedMinutes: Math.max(0, Math.floor((expires - now) / MIN)), shortened: expires < requested };
}

function checkInDetails(p: Purchase): Schemas['CheckInDetails'] {
  const u = findUser(p.customer.id);
  const active = activeSessionOf(u.id);
  const prior = db.sessions.find((s) => s.purchaseId === p.id);
  const blockers: Schemas['CheckInDetails']['eligibility']['blockers'] = [];
  if (u.status !== 'ACTIVE') blockers.push({ code: 'ACCOUNT_INACTIVE', message: 'Customer account is inactive.' });
  if (!['PENDING_VERIFICATION', 'VERIFIED'].includes(p.status)) blockers.push({ code: 'INVALID_STATE', message: 'Purchase is not ready for review.' });
  if (!p.latestReceipt) blockers.push({ code: 'INVALID_STATE', message: 'A receipt is required.' });
  if (!isOpenNow()) blockers.push({ code: 'OUTSIDE_OPENING_HOURS', message: 'The business is closed.' });
  if (active && active.purchaseId !== p.id) blockers.push({ code: 'USER_HAS_ACTIVE_SESSION', message: 'Customer has an active session.' });
  if (prior?.status === 'TERMINATED') blockers.push({ code: 'SESSION_TERMINATED', message: 'Session was terminated.' });
  if (prior?.status === 'EXPIRED') blockers.push({ code: 'SESSION_EXPIRED', message: 'Session has expired.' });
  const hourly = isOpenNow() && p.plan.durationUnit === 'HOURS' ? hourlyAccess(p) : null;
  return {
    serverNow: iso(Date.now()),
    customer: { ...ref(u), status: u.status },
    purchase: {
      id: p.id,
      status: p.status,
      plan: p.plan,
      expectedAmountKobo: p.expectedAmountKobo,
      paymentReference: p.paymentReference,
      paymentInstructions: p.paymentInstructions,
      submittedAt: p.submittedAt,
    },
    latestReceipt: p.latestReceipt,
    activeSession: active ?? null,
    proposedAccess: isOpenNow()
      ? {
          kind: p.plan.durationUnit === 'HOURS' ? 'HOURLY' : p.plan.durationValue === 1 ? 'SINGLE_DAY' : 'ATTENDANCE_DAYS',
          startsAt: iso(Date.now()),
          closesAt: iso(db.closes!),
          expiresAt: hourly ? iso(hourly.expires) : p.plan.durationValue === 1 ? iso(db.closes!) : null,
          requestedMinutes: hourly ? p.plan.durationValue * 60 : null,
          grantedMinutes: hourly?.grantedMinutes ?? null,
          shortened: hourly?.shortened ?? false,
          daysTotal: p.plan.durationUnit === 'DAYS' ? p.plan.durationValue : null,
        }
      : null,
    eligibility: { canActivate: blockers.length === 0, blockers },
    paymentDestinations: db.config.paymentDestinations.filter((d) => d.active).map(({ id, bankName, accountName, accountNumber }) => ({ id, bankName, accountName, accountNumber })),
  };
}

/** The API's activation rules (sessions/check-in.ts on the API). */
function activate(p: Purchase, acknowledgedMinutes?: number) {
  const u = findUser(p.customer.id);
  if (u.status !== 'ACTIVE') fail('ACCOUNT_INACTIVE', 'Customer account is inactive.');
  if (p.status !== 'VERIFIED') fail('INVALID_STATE', 'Payment is not verified.');
  const today = watDate(Date.now());
  const existing = db.sessions.find((s) => s.purchaseId === p.id);
  if (existing?.status === 'ACTIVE' && db.visits.some((v) => v.usageSessionId === existing.id && v.businessDate === today)) {
    return { created: false, session: existing };
  }
  if (!isOpenNow()) fail('OUTSIDE_OPENING_HOURS', 'The business is closed.');
  if (existing?.status === 'TERMINATED') fail('SESSION_TERMINATED', 'Session was terminated.');
  if (existing?.status === 'EXPIRED') fail('SESSION_EXPIRED', 'Session has expired.');
  if (existing) {
    if (existing.plan.durationUnit !== 'DAYS' || (existing.progress.daysUsed ?? 0) >= existing.plan.durationValue) {
      fail('SESSION_EXPIRED', 'No attendance days remain.');
    }
    visit(existing);
    return { created: true, session: existing };
  }
  if (activeSessionOf(u.id)) fail('USER_HAS_ACTIVE_SESSION', 'Customer already has an active session.');
  if (p.plan.durationUnit === 'HOURS') {
    const access = hourlyAccess(p);
    const acknowledged = acknowledgedMinutes != null && acknowledgedMinutes >= access.grantedMinutes && acknowledgedMinutes <= access.grantedMinutes + 5;
    if (access.shortened && (db.config.lateHourlyPolicy !== 'ALLOW_SHORTENED_WITH_ACK' || !acknowledged)) {
      fail('INSUFFICIENT_TIME_BEFORE_CLOSING', 'Acknowledge the shortened access time.', undefined, { grantedMinutes: access.grantedMinutes });
    }
  }
  const s = startSession(db, p, Date.now());
  if (p.plan.durationUnit === 'DAYS' && p.plan.durationValue === 1) s.expiresAt = iso(db.closes!);
  tick(db);
  return { created: true, session: s };
}

function visit(s: Session) {
  const v = recordVisit(db, s, Date.now());
  if (s.progress.daysUsed === s.plan.durationValue) s.expiresAt = iso(closingFor(db, Date.now()));
  tick(db);
  return v;
}

function verifyOrder(p: Purchase, reviewedReceiptId: string | undefined, verifiedPaymentReference: string, destinationId = 'primary') {
  const order = orderOf(p);
  if (order.some((o) => o.status !== 'PENDING_VERIFICATION')) fail('INVALID_STATE', 'Purchase is not awaiting review.');
  if (reviewedReceiptId && p.latestReceipt && reviewedReceiptId !== p.latestReceipt.id) fail('RECEIPT_CHANGED', 'Receipt changed since review.');
  const used = db.purchases.find(
    (o) => db.reviews.get(o.id)?.verifiedPaymentReference === verifiedPaymentReference && o.paymentReference !== p.paymentReference,
  );
  if (used) fail('PAYMENT_ALREADY_USED', 'Bank payment already verified for another order.');
  const now = iso(Date.now());
  for (const o of order) {
    o.status = 'VERIFIED';
    o.reviewedAt = now;
    db.reviews.set(o.id, {
      reviewedBy: db.staff,
      reviewedAt: now,
      reviewedReceiptId: p.latestReceipt?.id ?? null,
      reason: null,
      verifiedPaymentReference,
      verifiedPaymentDestinationId: destinationId,
      verifiedAmountKobo: o.expectedAmountKobo,
    });
  }
  findUser(p.customer.id).lastVerifiedPurchaseAt = now;
}

function planFields(input: Partial<Plan> & { dayCountingMode?: string | null }, current?: Plan): Partial<Plan> {
  const fieldErrors: Record<string, string[]> = {};
  if (input.title != null && !input.title.trim()) fieldErrors.title = ['Required'];
  if (input.priceKobo != null && (!Number.isInteger(input.priceKobo) || input.priceKobo <= 0)) fieldErrors.priceKobo = ['Must be more than ₦0'];
  if (input.durationValue != null && (!Number.isInteger(input.durationValue) || input.durationValue <= 0)) fieldErrors.durationValue = ['Must be at least 1'];
  if (input.dayCountingMode && input.dayCountingMode !== 'ATTENDANCE_DAYS') fieldErrors.dayCountingMode = ['Only ATTENDANCE_DAYS is supported'];
  // Like the API: icons come from the set, and no two plans on sale share one.
  if (input.icon != null) {
    const owner = db.plans.find((p) => p.id !== current?.id && p.status === 'ACTIVE' && p.icon === input.icon);
    if (!isPlanIcon(input.icon)) fieldErrors['body.icon'] = ['Invalid option'];
    else if (owner) fieldErrors['body.icon'] = [`Already used by the active plan "${owner.title}".`];
  }
  if (Object.keys(fieldErrors).length) fail('VALIDATION_ERROR', 'Check the highlighted fields.', fieldErrors);
  const title = input.title?.trim();
  if (title && db.plans.some((p) => p.id !== current?.id && p.status === 'ACTIVE' && p.title.toLowerCase() === title.toLowerCase())) {
    fail('DUPLICATE_PLAN_TITLE', `There's already a plan called ${title}.`);
  }
  return { ...input, ...(title ? { title } : {}) } as Partial<Plan>;
}

function summary(p: Plan) {
  return p.durationUnit === 'HOURS' ? `${p.durationValue} hours from check-in` : `${p.durationValue} visit day${p.durationValue > 1 ? 's' : ''}`;
}

export function createHandlers(scenario: Scenario) {
  // Kept on globalThis so editing code (hot reload) keeps the data; a page reload starts fresh.
  const g = globalThis as typeof globalThis & { __mgMockDb?: MockDb };
  if (g.__mgMockDb?.scenario !== scenario) g.__mgMockDb = buildDb(scenario);
  db = g.__mgMockDb;

  return [
    // ---- Auth ----
    http.get(`${V}/me`, api(() => json(db.me))),
    http.post(`${V}/auth/logout`, api(() => new HttpResponse(null, { status: 204 }))),
    http.get(
      `${V}/auth/oauth/:provider/url`,
      api(({ request }) => {
        // Skip Google and the code handover: the mock needs no session, so go straight to the page.
        const target = new URL(q(request).get('returnPath') ?? '/desk', location.origin);
        const page = target.pathname === '/auth/callback' ? (target.searchParams.get('returnPath') ?? '/desk') : target.pathname + target.search;
        return json({ url: new URL(page, location.origin).toString() });
      }),
    ),

    // ---- Customers ----
    http.get(
      `${V}/admin/users`,
      api(({ request }) => {
        const p = q(request);
        const sort = p.get('sort') ?? 'createdAt';
        const items = db.users.filter(
          (u) =>
            u.role === (p.get('role') ?? 'USER') &&
            (!p.get('status') ? u.status !== 'DEACTIVATED' : u.status === p.get('status')) &&
            matches(p.get('search'), u.name, u.email, u.phone),
        );
        return json(page(sorted(items, (u) => (sort === 'name' ? u.name?.toLowerCase() : sort === 'lastPurchaseAt' ? u.lastPurchaseAt : u.createdAt), p.get('order') ?? (sort === 'name' ? 'asc' : 'desc')), p));
      }),
    ),
    http.post(
      `${V}/admin/users`,
      api(async ({ request }) => {
        const b = await body<{ name: string; email: string; phone?: string }>(request);
        const fieldErrors: Record<string, string[]> = {};
        if (!b.name?.trim()) fieldErrors.name = ['Required'];
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email ?? '')) fieldErrors.email = ['Enter a valid email'];
        else if (db.users.some((u) => u.email.toLowerCase() === b.email.toLowerCase())) fieldErrors.email = ['A customer with this email already exists'];
        if (b.phone && db.users.some((u) => u.phone === b.phone)) fieldErrors.phone = ['A customer with this phone number already exists'];
        if (Object.keys(fieldErrors).length) fail('VALIDATION_ERROR', 'Check the highlighted fields.', fieldErrors);
        const u: User = {
          id: newId(),
          name: b.name.trim(),
          email: b.email.trim().toLowerCase(),
          emailVerifiedAt: null,
          phone: b.phone ?? null,
          role: 'USER',
          status: 'ACTIVE',
          suspendedAt: null,
          suspensionReason: null,
          deactivatedAt: null,
          lastPurchaseAt: null,
          lastVerifiedPurchaseAt: null,
          hasActiveSession: false,
          pendingEmailChange: null,
          sessionsCount: 0,
          totalSpendKobo: 0,
          lastVisitAt: null,
          createdAt: iso(Date.now()),
        };
        db.users.push(u);
        return json(u, 201);
      }),
    ),
    http.get(`${V}/admin/users/:id`, api(({ params }) => json(findUser(params.id)))),
    http.patch(
      `${V}/admin/users/:id`,
      api(async ({ params, request }) => {
        const u = findUser(params.id);
        const b = await body<{ name?: string; phone?: string | null; email?: string }>(request);
        if (b.email && db.users.some((o) => o.id !== u.id && o.email.toLowerCase() === b.email!.toLowerCase())) {
          fail('VALIDATION_ERROR', 'Check the highlighted fields.', { email: ['A customer with this email already exists'] });
        }
        if (b.name !== undefined) u.name = b.name;
        if (b.phone !== undefined) u.phone = b.phone;
        if (b.email) u.pendingEmailChange = b.email;
        syncRefs(u);
        return json(u);
      }),
    ),
    http.post(
      `${V}/admin/users/:id/suspend`,
      api(async ({ params, request }) => {
        const u = findUser(params.id);
        const { reason } = await body<{ reason: string }>(request);
        if (!reason?.trim()) fail('VALIDATION_ERROR', 'A reason is required.', { reason: ['Required'] });
        if (u.status !== 'ACTIVE') fail('INVALID_STATE', 'Customer is not active.');
        Object.assign(u, { status: 'SUSPENDED', suspendedAt: iso(Date.now()), suspensionReason: reason });
        return json(u);
      }),
    ),
    http.post(
      `${V}/admin/users/:id/reactivate`,
      api(async ({ params, request }) => {
        const u = findUser(params.id);
        const { reason } = await body<{ reason: string }>(request);
        if (!reason?.trim()) fail('VALIDATION_ERROR', 'A reason is required.', { reason: ['Required'] });
        if (u.status === 'ACTIVE') fail('INVALID_STATE', 'Customer is already active.');
        Object.assign(u, { status: 'ACTIVE', suspendedAt: null, suspensionReason: null, deactivatedAt: null });
        return json(u);
      }),
    ),
    http.post(
      `${V}/admin/users/:id/deactivate`,
      api(async ({ params, request }) => {
        const u = findUser(params.id);
        const { reason } = await body<{ reason: string }>(request);
        if (!reason?.trim()) fail('VALIDATION_ERROR', 'A reason is required.', { reason: ['Required'] });
        Object.assign(u, { status: 'DEACTIVATED', deactivatedAt: iso(Date.now()) });
        return json(u);
      }),
    ),

    // ---- Catalogue ----
    http.get(
      `${V}/admin/plans`,
      api(({ request }) => {
        const p = q(request);
        const sort = p.get('sort') ?? 'createdAt';
        const items = db.plans.filter(
          (pl) =>
            (!p.get('status') || pl.status === p.get('status')) &&
            (!p.get('durationUnit') || pl.durationUnit === p.get('durationUnit')) &&
            matches(p.get('search'), pl.title),
        );
        return json(page(sorted(items, (pl) => (sort === 'priceKobo' ? pl.priceKobo : sort === 'title' ? pl.title : pl.createdAt), p.get('order') ?? 'desc'), p));
      }),
    ),
    http.post(
      `${V}/admin/plans`,
      api(async ({ request }) => {
        const b = await body<Partial<Plan>>(request);
        const fields = planFields(b);
        if (!fields.title || !fields.priceKobo || !fields.durationValue || !fields.durationUnit) fail('VALIDATION_ERROR', 'Name, price and length are required.');
        const type = fields.type ?? 'BASIC';
        const now = iso(Date.now());
        const taken = new Set(db.plans.filter((p) => p.status === 'ACTIVE').map((p) => p.icon));
        const plan: Plan = {
          id: newId(),
          title: fields.title,
          icon: fields.icon ?? freeIcon({ type, durationUnit: fields.durationUnit, durationValue: fields.durationValue }, taken),
          color: '#AAFF7E',
          type,
          priceKobo: fields.priceKobo,
          currency: 'NGN',
          durationValue: fields.durationValue,
          durationUnit: fields.durationUnit,
          dayCountingMode: fields.durationUnit === 'DAYS' ? 'ATTENDANCE_DAYS' : null,
          perks: db.types.find((t) => t.name === type)?.perks ?? '',
          accessSummary: '',
          status: 'ACTIVE',
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        plan.accessSummary = summary(plan);
        db.plans.push(plan);
        return json(plan, 201);
      }),
    ),
    http.get(`${V}/admin/plans/:id`, api(({ params }) => json(findPlan(params.id)))),
    http.patch(
      `${V}/admin/plans/:id`,
      api(async ({ params, request }) => {
        const plan = findPlan(params.id);
        Object.assign(plan, planFields(await body<Partial<Plan>>(request), plan), { updatedAt: iso(Date.now()) });
        plan.dayCountingMode = plan.durationUnit === 'DAYS' ? 'ATTENDANCE_DAYS' : null;
        plan.perks = db.types.find((t) => t.name === plan.type)?.perks ?? plan.perks;
        plan.accessSummary = summary(plan);
        return json(plan);
      }),
    ),
    http.post(
      `${V}/admin/plans/:id/archive`,
      api(({ params }) => {
        const plan = findPlan(params.id);
        Object.assign(plan, { status: 'ARCHIVED', archivedAt: iso(Date.now()), updatedAt: iso(Date.now()) });
        return json(plan);
      }),
    ),
    http.post(
      `${V}/admin/plans/:id/restore`,
      api(({ params }) => {
        const plan = findPlan(params.id);
        if (db.plans.some((p) => p.id !== plan.id && p.status === 'ACTIVE' && p.title.toLowerCase() === plan.title.toLowerCase())) {
          fail('DUPLICATE_PLAN_TITLE', `There's already a plan on sale called ${plan.title}.`);
        }
        const taken = new Set(db.plans.filter((p) => p.status === 'ACTIVE').map((p) => p.icon));
        const icon = taken.has(plan.icon) ? freeIcon(plan, taken) : plan.icon;
        Object.assign(plan, { status: 'ACTIVE', archivedAt: null, updatedAt: iso(Date.now()), icon });
        return json(plan);
      }),
    ),
    http.get(`${V}/admin/types`, api(() => json({ items: db.types, nextCursor: null }))),
    http.patch(
      `${V}/admin/types/:id`,
      api(async ({ params, request }) => {
        const type = db.types.find((t) => t.id === params.id) ?? fail('NOT_FOUND', 'Type not found.');
        const { perks, icon } = await body<{ perks: string; icon?: typeof type.icon }>(request);
        type.perks = perks;
        type.updatedAt = iso(Date.now());
        for (const p of db.plans.filter((pl) => pl.type === type.name)) { p.perks = perks; if (icon) p.icon = icon; } if (icon) type.icon = icon;
        return json(type);
      }),
    ),

    // ---- Payments ----
    http.get(
      `${V}/admin/purchases`,
      api(({ request }) => {
        const p = q(request);
        const sort = (p.get('sort') ?? 'submittedAt') as 'createdAt' | 'submittedAt' | 'reviewedAt';
        const items = db.purchases.filter(
          (o) =>
            (!p.get('status') || o.status === p.get('status')) &&
            (!p.get('userId') || o.customer.id === p.get('userId')) &&
            (!p.get('planId') || o.plan.planId === p.get('planId')) &&
            matches(p.get('search'), o.customer.name, o.customer.email, o.customer.phone, o.paymentReference) &&
            (!(p.get('submittedFrom') || p.get('submittedTo')) || inRange(o.submittedAt && watDate(Date.parse(o.submittedAt)), p.get('submittedFrom'), p.get('submittedTo'))) &&
            (!(p.get('reviewedFrom') || p.get('reviewedTo')) || inRange(o.reviewedAt && watDate(Date.parse(o.reviewedAt)), p.get('reviewedFrom'), p.get('reviewedTo'))),
        );
        return json(page(sorted(items, (o) => o[sort] ?? o.createdAt, p.get('order') ?? 'desc'), p));
      }),
    ),
    http.get(`${V}/admin/purchases/:id`, api(({ params }) => json(detail(findPurchase(params.id))))),
    http.get(
      `${V}/admin/purchases/:id/receipts/:receiptId/url`,
      api(({ params }) => {
        const p = findPurchase(params.id);
        const r = (db.receipts.get(p.id)?.find((x) => x.id === params.receiptId) as PurgeableReceipt | undefined) ?? fail('NOT_FOUND', 'Receipt not found.');
        if (r.purgedAt) fail('NOT_FOUND', 'This receipt was deleted after 3 months to save storage.');
        return json({ url: r.contentType === 'application/pdf' ? receiptPdf(p, r) : receiptSvg(p, r), expiresAt: iso(Date.now() + 5 * MIN) });
      }),
    ),
    http.post(
      `${V}/admin/purchases/:id/verify`,
      api(async ({ params, request }) => {
        const p = findPurchase(params.id);
        const b = await body<{ reviewedReceiptId?: string; verifiedPaymentReference?: string }>(request);
        verifyOrder(p, b.reviewedReceiptId, b.verifiedPaymentReference ?? `MANUAL-${p.paymentReference}`);
        return json(detail(p));
      }),
    ),
    http.post(
      `${V}/admin/purchases/:id/reject`,
      api(async ({ params, request }) => {
        const p = findPurchase(params.id);
        const b = await body<{ reviewedReceiptId?: string; reason?: string }>(request);
        const order = orderOf(p);
        if (order.some((o) => o.status !== 'PENDING_VERIFICATION')) fail('INVALID_STATE', 'Purchase is not awaiting review.');
        if (b.reviewedReceiptId && b.reviewedReceiptId !== p.latestReceipt?.id) fail('RECEIPT_CHANGED', 'Receipt changed since review.');
        const now = iso(Date.now());
        for (const o of order) {
          Object.assign(o, { status: 'REJECTED', reviewedAt: now, rejectionReason: b.reason ?? null });
          db.reviews.set(o.id, { ...detail(o).review, reviewedBy: db.staff, reviewedAt: now, reviewedReceiptId: p.latestReceipt?.id ?? null, reason: b.reason ?? null });
        }
        return json(detail(p));
      }),
    ),

    // ---- Check-in ----
    http.get(`${V}/admin/check-in/:purchaseId`, api(({ params }) => json(checkInDetails(findPurchase(params.purchaseId))))),
    http.post(
      `${V}/admin/check-in/confirm`,
      api(async ({ request }) => {
        const b = await body<{
          purchaseId: string;
          reviewedReceiptId: string;
          verifiedPaymentReference: string;
          paymentDestinationId: string;
          receivedAmountKobo: number;
          acknowledgedShortenedMinutes?: number;
        }>(request);
        const p = findPurchase(b.purchaseId);
        const existing = db.sessions.find((s) => s.purchaseId === p.id);
        if (existing) {
          const v = db.visits.filter((x) => x.usageSessionId === existing.id).at(-1)!;
          return json({ alreadyActivated: true, session: existing, checkIn: visitOf(v) }, 201);
        }
        if (!db.config.paymentDestinations.some((d) => d.id === b.paymentDestinationId && d.active)) fail('VALIDATION_ERROR', 'Invalid payment destination.');
        const total = orderOf(p).reduce((sum, o) => sum + o.expectedAmountKobo, 0);
        if (total !== b.receivedAmountKobo) fail('PAYMENT_AMOUNT_MISMATCH', 'Received amount must match the entire order.');
        // Check eligibility before verifying, so a refusal leaves the payment untouched.
        const blocker = checkInDetails(p).eligibility.blockers[0];
        if (blocker) fail(blocker.code, blocker.message);
        if (p.status === 'PENDING_VERIFICATION') verifyOrder(p, b.reviewedReceiptId, b.verifiedPaymentReference, b.paymentDestinationId);
        const { session } = activate(p, b.acknowledgedShortenedMinutes);
        const v = db.visits.filter((x) => x.usageSessionId === session.id).at(-1)!;
        return json({ alreadyActivated: false, session, checkIn: visitOf(v) }, 201);
      }),
    ),
    http.post(
      `${V}/admin/sessions/check-in`,
      api(async ({ request }) => {
        const b = await body<{ purchaseId: string; acknowledgedShortenedMinutes?: number }>(request);
        const { session } = activate(findPurchase(b.purchaseId), b.acknowledgedShortenedMinutes);
        return json({ success: true, session });
      }),
    ),
    http.post(
      `${V}/admin/sessions/:id/check-in`,
      api(({ params }) => {
        const s = findSession(params.id);
        const today = watDate(Date.now());
        const already = db.visits.find((v) => v.usageSessionId === s.id && v.businessDate === today);
        if (already) return json({ created: false, checkIn: visitOf(already), session: s });
        const { session } = activate(findPurchase(s.purchaseId));
        const v = db.visits.filter((x) => x.usageSessionId === session.id).at(-1)!;
        return json({ created: true, checkIn: visitOf(v), session });
      }),
    ),
    http.get(
      `${V}/admin/sessions/active`,
      api(({ request }) => {
        const p = q(request);
        const items = db.sessions.filter(
          (s) =>
            s.status === 'ACTIVE' &&
            (!p.get('userId') || s.customer.id === p.get('userId')) &&
            (!p.get('planId') || s.plan.planId === p.get('planId')) &&
            matches(p.get('search'), s.customer.name, s.customer.email, s.customer.phone),
        );
        return json(page(sorted(items, (s) => s.startedAt, p.get('order') ?? 'desc'), p));
      }),
    ),
    http.get(
      `${V}/admin/sessions/pending`,
      api(() => {
        // Same rows as the API: verified purchases with no pass yet, newest first, unpaginated.
        const items = sorted(
          db.purchases.filter((p) => p.status === 'VERIFIED' && !db.sessions.some((s) => s.purchaseId === p.id)),
          (p) => p.createdAt,
          'desc',
        ).map((p) => ({
          id: p.id,
          purchaseId: p.id,
          status: 'pending',
          userId: p.customer.id,
          customer: p.customer,
          plan: p.plan,
          paymentReference: p.paymentReference,
          expectedAmountKobo: p.expectedAmountKobo,
          submittedAt: p.submittedAt,
          createdAt: p.createdAt,
        }));
        return json({ items });
      }),
    ),
    http.get(
      `${V}/admin/sessions`,
      api(({ request }) => {
        const p = q(request);
        const status = p.get('status');
        const items = db.sessions.filter(
          (s) =>
            (status ? s.status === status : s.status !== 'ACTIVE') &&
            (!p.get('userId') || s.customer.id === p.get('userId')) &&
            (!p.get('planId') || s.plan.planId === p.get('planId')) &&
            matches(p.get('search'), s.customer.name, s.customer.email, s.customer.phone) &&
            inRange(s.startBusinessDate, p.get('startedFrom'), p.get('startedTo')),
        );
        return json(page(sorted(items, (s) => s.startedAt, p.get('order') ?? 'desc'), p));
      }),
    ),
    http.get(`${V}/admin/sessions/:id`, api(({ params }) => json(sessionDetail(findSession(params.id))))),
    http.post(
      `${V}/admin/sessions/:id/terminate`,
      api(async ({ params, request }) => {
        const s = findSession(params.id);
        if (s.status !== 'ACTIVE') fail('INVALID_STATE', 'Session is not active.');
        const { reason } = await body<{ reason?: string }>(request);
        Object.assign(s, { status: 'TERMINATED', effectiveStatus: 'TERMINATED', terminatedAt: iso(Date.now()), terminationReason: reason ?? 'Checked out by front desk' });
        db.terminatedBy.set(s.id, db.staff);
        tick(db);
        return json({ success: true });
      }),
    ),
    http.get(
      `${V}/admin/check-ins/today`,
      api(({ request }) => {
        const p = q(request);
        const date = p.get('date') ?? watDate(Date.now());
        const items = db.visits.filter(
          (v) => v.businessDate === date && (!p.get('userId') || v.customer.id === p.get('userId')) && (!p.get('planId') || v.plan.planId === p.get('planId')),
        );
        return json(page(sorted(items, (v) => v.checkedInAt, p.get('order') ?? 'desc'), p));
      }),
    ),

    // ---- Settings ----
    http.get(`${V}/admin/config`, api(() => json(db.config))),
    http.patch(
      `${V}/admin/config`,
      api(async ({ request }) => {
        const b = await body<Schemas['UpdateAdminConfigBody']>(request);
        if (b.dayCountingMode && b.dayCountingMode !== 'ATTENDANCE_DAYS') fail('VALIDATION_ERROR', 'Only ATTENDANCE_DAYS is supported.');
        const changes = { ...b };
        delete changes.dayCountingMode;
        Object.assign(db.config, changes);
        const today = db.config.today.date;
        const override = db.config.schedule.overrides.find((o) => o.date === today) as { closed?: boolean } | undefined;
        if (override?.closed) {
          db.opens = null;
          db.closes = null;
          db.config.today = { ...db.config.today, open: false, isOpenNow: false, opensAt: null, closesAt: null };
        }
        return json(db.config);
      }),
    ),

    // ---- Desk sales (megatrons-api#17) ----
    http.post(
      `${V}/admin/sales`,
      api(async ({ request }) => {
        const raw = await request.clone().text();
        const b = await body<{ userId: string; planId: string; paymentMethod: 'CASH' | 'TRANSFER' | 'POS'; amountReceivedKobo: number; transactionReference?: string; checkIn: boolean; acknowledgedShortenedMinutes?: number }>(request);
        // Like the API: the same key replays the first answer; the same key with other details is refused.
        const key = request.headers.get('Idempotency-Key') ?? '';
        const seen = sales.get(key);
        if (seen) {
          if (seen.body !== raw) fail('IDEMPOTENCY_KEY_REUSED', 'This sale was already sent with different details.');
          return json(seen.result, 201);
        }
        const u = findUser(b.userId);
        const plan = findPlan(b.planId);
        if (plan.status !== 'ACTIVE') fail('PLAN_UNAVAILABLE', `${plan.title} isn't on sale.`);
        if (b.amountReceivedKobo < plan.priceKobo) fail('PAYMENT_AMOUNT_MISMATCH', 'The amount received is less than the price.');
        if (b.paymentMethod !== 'CASH' && !b.transactionReference?.trim()) fail('VALIDATION_ERROR', 'Add the transaction reference.', { transactionReference: ['Required'] });
        const now = Date.now();
        const reference = `DESK-${newId().slice(-5).toUpperCase()}`;
        const p: Purchase = {
          id: newId(),
          status: 'VERIFIED',
          plan: snapshot(plan),
          expectedAmountKobo: plan.priceKobo,
          currency: 'NGN',
          paymentInstructions: { destinationId: 'primary', bankName: 'Desk', accountName: 'Front desk', accountNumber: b.paymentMethod, paymentReference: reference, amountKobo: plan.priceKobo, currency: 'NGN' },
          latestReceipt: null,
          submittedAt: iso(now),
          reviewedAt: iso(now),
          rejectionReason: null,
          usageSessionId: null,
          createdAt: iso(now),
          customer: ref(u),
          paymentReference: reference,
          hasDuplicateReceipt: false,
        };
        db.purchases.push(p);
        db.reviews.set(p.id, {
          reviewedBy: db.staff,
          reviewedAt: iso(now),
          reviewedReceiptId: null,
          reason: null,
          verifiedPaymentReference: b.transactionReference ?? `CASH-${reference}`,
          verifiedPaymentDestinationId: 'primary',
          verifiedAmountKobo: plan.priceKobo,
        });
        u.lastPurchaseAt = iso(now);
        u.lastVerifiedPurchaseAt = iso(now);
        let session: Session | null = null;
        try {
          session = b.checkIn ? activate(p, b.acknowledgedShortenedMinutes).session : null;
        } catch (e) {
          // Like the API: if check-in is refused, nothing is sold.
          db.purchases.splice(db.purchases.indexOf(p), 1);
          db.reviews.delete(p.id);
          throw e;
        }
        const result = { purchase: detail(p), session };
        sales.set(key, { body: raw, result });
        return json(result, 201);
      }),
    ),

    // ---- Receipt storage (megatrons-api#17 contract) ----
    http.get(
      `${V}/admin/storage/usage`,
      api(() => {
        const stored = new Map<string, PurgeableReceipt>();
        for (const list of db.receipts.values()) for (const r of list as PurgeableReceipt[]) if (!r.purgedAt) stored.set(r.id, r);
        const receiptsBytes = [...stored.values()].reduce((n, r) => n + r.sizeBytes, 0);
        // As if on Supabase Free: the limit covers every bucket, so pretend a few other files exist too.
        return json({ driver: 'supabase', receiptsBytes, receiptsCount: stored.size, totalBytes: receiptsBytes + 3_400_000, limitBytes: 1_073_741_824, updatedAt: iso(Date.now()) });
      }),
    ),

    http.get(
      `${V}/admin/storage/receipts/cleanup`,
      api(({ request }) => {
        const olderThanDays = Number(q(request).get('olderThanDays') ?? 90);
        if (!(olderThanDays >= 90)) fail('VALIDATION_ERROR', 'olderThanDays must be at least 90.', { olderThanDays: ['Must be at least 90'] });
        const c = cleanupCandidates(olderThanDays);
        return json({
          olderThanDays,
          cutoff: iso(c.cutoff),
          receipts: c.receipts.length,
          bytes: c.receipts.reduce((n, r) => n + r.sizeBytes, 0),
          orders: c.orders,
          oldestEndedAt: c.oldestEnd != null ? iso(c.oldestEnd) : null,
          ...purgedTotals(),
        });
      }),
    ),
    http.post(
      `${V}/admin/storage/receipts/cleanup`,
      api(async ({ request }) => {
        const key = request.headers.get('Idempotency-Key') ?? '';
        if (cleanups.has(key)) return json(cleanups.get(key));
        const { olderThanDays } = await body<{ olderThanDays: number; reason?: string }>(request);
        if (!(olderThanDays >= 90)) fail('VALIDATION_ERROR', 'olderThanDays must be at least 90.', { olderThanDays: ['Must be at least 90'] });
        const c = cleanupCandidates(olderThanDays);
        const now = iso(Date.now());
        for (const r of c.receipts) r.purgedAt = now;
        const result = { olderThanDays, cutoff: iso(c.cutoff), deleted: c.receipts.length, bytes: c.receipts.reduce((n, r) => n + r.sizeBytes, 0), failed: 0, remaining: 0 };
        cleanups.set(key, result);
        return json(result);
      }),
    ),

    // Anything else the app asks for is a bug in the mock or the app; say so loudly.
    http.all(`${V}/*`, ({ request }) => {
      console.error(`[mock api] No handler for ${request.method} ${new URL(request.url).pathname}`);
      return json({ code: 'NOT_IMPLEMENTED', message: 'Not mocked.', requestId: 'mock' }, 501);
    }),
  ];
}

/** Keep embedded customer copies in step after an edit. */
function syncRefs(u: User) {
  const r = ref(u);
  for (const p of db.purchases) if (p.customer.id === u.id) p.customer = r;
  for (const s of db.sessions) if (s.customer.id === u.id) s.customer = r;
  for (const v of db.visits) if (v.customer.id === u.id) v.customer = r;
}

