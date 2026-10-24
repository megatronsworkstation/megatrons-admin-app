import { isSameDay } from 'date-fns';
import { wat } from './format';
import { groupOrders, type Customer, type Order, type Purchase, type Session } from './queries';

/** What the desk should do next for this customer. One state, one main action. */
export type PanelState =
  | { kind: 'suspended' }
  | { kind: 'hourly-running'; session: Session }
  | { kind: 'in-today'; session: Session }
  | { kind: 'visit-due'; session: Session; lastDay: boolean }
  | { kind: 'receipt-waiting'; order: Order }
  | { kind: 'ready'; purchases: Purchase[] }
  | { kind: 'awaiting-receipt'; purchase: Purchase }
  | { kind: 'hourly-ended'; session: Session }
  | { kind: 'pass-finished'; session: Session }
  | { kind: 'ended-by-staff'; session: Session }
  | { kind: 'rejected'; purchase: Purchase }
  | { kind: 'no-pass'; isNew: boolean };

export interface PanelModel {
  state: PanelState;
  /** Payments still waiting for review when the main state is something else. */
  pendingOrders: Order[];
  /** Paid passes that will start after the one running now. */
  queued: Purchase[];
}

const time = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : 0);

export function derivePanel({
  customer,
  purchases,
  active,
  recent,
  now = Date.now(),
}: {
  customer: Customer;
  purchases: Purchase[];
  active: Session[];
  recent: Session[];
  now?: number;
}): PanelModel {
  const pendingOrders = groupOrders(purchases.filter((p) => p.status === 'PENDING_VERIFICATION')).sort(
    (a, b) => time(a.submittedAt) - time(b.submittedAt),
  );
  const ready = purchases
    .filter((p) => p.status === 'VERIFIED' && !p.usageSessionId)
    .sort((a, b) => time(a.reviewedAt ?? a.createdAt) - time(b.reviewedAt ?? b.createdAt));
  const live = active.find((s) => s.effectiveStatus === 'ACTIVE');

  const model = (state: PanelState): PanelModel => ({
    state,
    pendingOrders: state.kind === 'receipt-waiting' ? pendingOrders.slice(1) : pendingOrders,
    queued: live ? ready : [],
  });

  if (customer.status !== 'ACTIVE') return model({ kind: 'suspended' });

  if (live) {
    const { progress } = live;
    if (progress.kind === 'HOURLY') {
      return model((progress.remainingSeconds ?? 0) > 0 ? { kind: 'hourly-running', session: live } : { kind: 'hourly-ended', session: live });
    }
    if (progress.attendingToday) return model({ kind: 'in-today', session: live });
    return model({ kind: 'visit-due', session: live, lastDay: (progress.daysRemaining ?? 0) <= 1 });
  }

  if (pendingOrders.length) return model({ kind: 'receipt-waiting', order: pendingOrders[0] });
  if (ready.length) return { state: { kind: 'ready', purchases: ready }, pendingOrders, queued: [] };

  const awaiting = purchases.find((p) => p.status === 'AWAITING_RECEIPT');
  if (awaiting) return model({ kind: 'awaiting-receipt', purchase: awaiting });

  const today = wat(now);
  const last = [...recent].sort((a, b) => time(b.startedAt) - time(a.startedAt))[0];
  const lastEnd = last ? (last.terminatedAt ?? last.expiresAt) : null;
  const latestPurchase = [...purchases].sort((a, b) => time(b.createdAt) - time(a.createdAt))[0];

  if (latestPurchase?.status === 'REJECTED' && time(latestPurchase.reviewedAt) >= time(lastEnd)) {
    return model({ kind: 'rejected', purchase: latestPurchase });
  }
  if (last && lastEnd && isSameDay(wat(lastEnd), today)) {
    if (last.effectiveStatus === 'TERMINATED') return model({ kind: 'ended-by-staff', session: last });
    if (last.progress.kind === 'HOURLY') return model({ kind: 'hourly-ended', session: last });
    return model({ kind: 'pass-finished', session: last });
  }
  return model({ kind: 'no-pass', isNew: purchases.length === 0 });
}

/** Short status shown as a chip next to a customer's name anywhere in the app. */
export function stateLabel(state: PanelState): { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'accent' | 'neutral' } {
  switch (state.kind) {
    case 'suspended':
      return { label: 'Suspended', tone: 'danger' };
    case 'hourly-running':
    case 'in-today':
      return { label: 'In today', tone: 'success' };
    case 'visit-due':
      return state.lastDay ? { label: 'Last day', tone: 'info' } : { label: 'Not in yet today', tone: 'neutral' };
    case 'receipt-waiting':
      return { label: 'Receipt to review', tone: 'accent' };
    case 'ready':
      return { label: state.purchases.length > 1 ? `${state.purchases.length} paid passes` : 'Paid · not started', tone: 'info' };
    case 'awaiting-receipt':
      return { label: 'Waiting for receipt', tone: 'warning' };
    case 'hourly-ended':
      return { label: 'Pass ended', tone: 'neutral' };
    case 'pass-finished':
      return { label: 'Pass finished', tone: 'neutral' };
    case 'ended-by-staff':
      return { label: 'Pass ended', tone: 'neutral' };
    case 'rejected':
      return { label: 'Payment rejected', tone: 'danger' };
    case 'no-pass':
      return { label: state.isNew ? 'New customer' : 'No pass', tone: 'neutral' };
  }
}
