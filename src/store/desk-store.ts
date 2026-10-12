import { create } from 'zustand';
import type { ActiveSession, PlanType } from '@/types/admin';
import { fetchApi } from '@/lib/api';

function mapPlanType(durationUnit?: string, title?: string): PlanType {
  const u = (durationUnit || '').toUpperCase();
  const t = (title || '').toLowerCase();
  if (u === 'HOURS' || t.includes('hour')) return 'hourly';
  if (u === 'MONTHS' || t.includes('month')) return 'monthly';
  return 'daily';
}

export function mapApiActiveSession(item: any): ActiveSession {
  const plan = item.plan || {};
  const planName = plan.title || plan.name || 'Workspace Pass';
  const planType = mapPlanType(plan.durationUnit, planName);
  const unitsTotal = planType === 'hourly'
    ? (plan.durationValue || 4)
    : (item.progress?.daysTotal || plan.durationValue || 1);
  const unitsRemaining = planType === 'hourly'
    ? Math.max(0, Math.round((item.progress?.remainingSeconds || 0) / 60))
    : (item.progress?.daysRemaining ?? Math.max(0, unitsTotal - (item.progress?.daysUsed || 1)));

  return {
    sessionId: item.id,
    userId: item.customer?.id || '',
    customerName: item.customer?.name || item.customer?.email || 'Walk-In Customer',
    preferredName: undefined,
    phone: item.customer?.phone || '',
    planName,
    planType,
    checkInTime: item.startedAt,
    expectedCheckoutTime: item.expiresAt || item.currentAccessEndsAt || undefined,
    unitsTotal,
    unitsRemaining,
    status: 'active',
  };
}

export function mapApiPendingSession(item: any): ActiveSession {
  const plan = item.plan || {};
  const planName = plan.title || plan.name || 'Workspace Pass';
  const planType = mapPlanType(plan.durationUnit, planName);
  const unitsTotal = plan.durationValue || (planType === 'hourly' ? 4 : 1);
  const unitsRemaining = planType === 'hourly' ? unitsTotal * 60 : unitsTotal;

  return {
    sessionId: item.id, // This is purchaseId for pending check-in
    userId: item.userId || item.customer?.id || '',
    customerName: item.customer?.name || item.customer?.email || 'Walk-In Customer',
    preferredName: undefined,
    phone: item.customer?.phone || '',
    planName,
    planType,
    checkInTime: item.submittedAt || item.createdAt,
    expectedCheckoutTime: undefined,
    unitsTotal,
    unitsRemaining,
    status: 'pending',
  };
}

interface DeskStore {
  sessions: ActiveSession[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
  isQuickSearchOpen: boolean;
  setSearchQuery: (q: string) => void;
  openQuickSearch: () => void;
  closeQuickSearch: () => void;
  fetchSessions: () => Promise<void>;
  checkOutSession: (sessionId: string) => Promise<boolean>;
  checkInSession: (purchaseId: string) => Promise<boolean>;
}

export const useDeskStore = create<DeskStore>((set, get) => ({
  sessions: [],
  loading: false,
  error: null,
  searchQuery: '',
  isQuickSearchOpen: false,

  setSearchQuery: (q) => set({ searchQuery: q }),
  openQuickSearch: () => set({ isQuickSearchOpen: true }),
  closeQuickSearch: () => set({ isQuickSearchOpen: false }),

  fetchSessions: async () => {
    set({ loading: true, error: null });
    try {
      const [activeRes, pendingRes] = await Promise.allSettled([
        fetchApi<{ items: any[] }>('/admin/sessions/active'),
        fetchApi<{ items: any[] }>('/admin/sessions/pending'),
      ]);

      const activeItems =
        activeRes.status === 'fulfilled' && Array.isArray(activeRes.value.items)
          ? activeRes.value.items.map(mapApiActiveSession)
          : [];

      const pendingItems =
        pendingRes.status === 'fulfilled' && Array.isArray(pendingRes.value.items)
          ? pendingRes.value.items.map(mapApiPendingSession)
          : [];

      set({
        sessions: [...activeItems, ...pendingItems],
        loading: false,
      });
    } catch (err: any) {
      set({ loading: false, error: err.message || 'Failed to load sessions' });
    }
  },

  checkOutSession: async (sessionId: string) => {
    try {
      await fetchApi(`/admin/sessions/${sessionId}/terminate`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Checked out by front desk' }),
      });
      await get().fetchSessions();
      return true;
    } catch (err: any) {
      set({ error: err.message || 'Failed to check out session' });
      return false;
    }
  },

  checkInSession: async (purchaseId: string) => {
    try {
      await fetchApi('/admin/sessions/check-in', {
        method: 'POST',
        body: JSON.stringify({ purchaseId }),
      });
      await get().fetchSessions();
      return true;
    } catch (err: any) {
      set({ error: err.message || 'Failed to check in session' });
      return false;
    }
  },
}));
