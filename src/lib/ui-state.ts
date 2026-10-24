'use client';

import { parseAsBoolean, useQueryState } from 'nuqs';
import { create } from 'zustand';

/** The open customer panel lives in the URL (?customer=<id>) so it survives reloads and can be shared. */
export function useCustomerParam() {
  return useQueryState('customer');
}

/** The sell dialog is a URL state too (?sell=1), so the "Sell a pass" app shortcut can open it. */
export function useSellParam() {
  return useQueryState('sell', parseAsBoolean.withDefault(false));
}

interface PaletteState {
  open: boolean;
  setOpen: (open: boolean) => void;
}

export const usePalette = create<PaletteState>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
