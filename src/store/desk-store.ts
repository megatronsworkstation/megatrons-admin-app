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
  checkOutSession: (sessionId: string) => void;
  checkInSession: (sessionId: string) => void;
}

export const useDeskStore = create<DeskStore>((set) => ({
  sessions: MOCK_ACTIVE_SESSIONS,
  searchQuery: '',
  isQuickSearchOpen: false,

  setSearchQuery: (q) => set({ searchQuery: q }),
  openQuickSearch: () => set({ isQuickSearchOpen: true }),
  closeQuickSearch: () => set({ isQuickSearchOpen: false }),

  checkOutSession: (sessionId) =>
    set((state) => ({
      sessions: state.sessions.filter((s) => s.sessionId !== sessionId),
    })),
  checkInSession: (sessionId) =>
    set((state) => ({
      sessions: state.sessions.map((s) => 
        s.sessionId === sessionId ? { ...s, status: 'active', expectedCheckoutTime: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString() } : s
      ),
    })),
}));
