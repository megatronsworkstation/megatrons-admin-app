import { create } from 'zustand';
import type { ActiveSession } from '@/types/admin';
import { MOCK_ACTIVE_SESSIONS } from '@/lib/mock-data';

interface DeskStore {
  sessions: ActiveSession[];
  searchQuery: string;
  isQuickSearchOpen: boolean;
  setSearchQuery: (q: string) => void;
  openQuickSearch: () => void;
  closeQuickSearch: () => void;
  pauseSession: (sessionId: string) => void;
  resumeSession: (sessionId: string) => void;
  extendSession: (sessionId: string, minutes: number) => void;
  checkOutSession: (sessionId: string) => void;
}

export const useDeskStore = create<DeskStore>((set) => ({
  sessions: MOCK_ACTIVE_SESSIONS,
  searchQuery: '',
  isQuickSearchOpen: false,

  setSearchQuery: (q) => set({ searchQuery: q }),
  openQuickSearch: () => set({ isQuickSearchOpen: true }),
  closeQuickSearch: () => set({ isQuickSearchOpen: false }),

  pauseSession: (sessionId) =>
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.sessionId === sessionId ? { ...s, status: 'paused' as const } : s
      ),
    })),

  resumeSession: (sessionId) =>
    set((state) => ({
      sessions: state.sessions.map((s) =>
        s.sessionId === sessionId ? { ...s, status: 'ongoing' as const } : s
      ),
    })),

  extendSession: (sessionId, minutes) =>
    set((state) => ({
      sessions: state.sessions.map((s) => {
        if (s.sessionId !== sessionId) return s;
        const addedMinutes = minutes * 60;
        return {
          ...s,
          unitsRemaining: s.unitsRemaining + minutes,
          status: 'extended' as const,
          expectedCheckoutTime: s.expectedCheckoutTime
            ? new Date(new Date(s.expectedCheckoutTime).getTime() + addedMinutes * 1000).toISOString()
            : undefined,
        };
      }),
    })),

  checkOutSession: (sessionId) =>
    set((state) => ({
      sessions: state.sessions.filter((s) => s.sessionId !== sessionId),
    })),
}));
