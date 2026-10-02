'use client';

import React from 'react';
import { Search, Users, AlertCircle, Bell } from 'lucide-react';
import { useDeskStore } from '@/store/desk-store';
import { MOCK_METRICS } from '@/lib/mock-data';
import { MOCK_PAYMENT_RECORDS } from '@/lib/mock-data';
import { format } from 'date-fns';

export function TopBar() {
  const { openQuickSearch } = useDeskStore();
  const pendingCount = MOCK_PAYMENT_RECORDS.filter((p) => p.status === 'pending').length;

  return (
    <header className="h-14 flex items-center justify-between px-6 border-b border-slate-800 bg-[#0f1117] flex-shrink-0">
      {/* Search trigger */}
      <button
        onClick={openQuickSearch}
        className="flex items-center gap-3 px-4 py-2 rounded-lg bg-slate-800/60 border border-slate-700 text-slate-400 hover:border-orange-500/50 hover:text-slate-200 transition-all text-sm w-72 group"
      >
        <Search size={14} />
        <span className="flex-1 text-left text-slate-500">Quick search customer...</span>
        <kbd className="text-xs bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded border border-slate-600 group-hover:border-orange-500/50 font-mono">
          ⌘K
        </kbd>
      </button>

      {/* Right side */}
      <div className="flex items-center gap-4">
        {/* Live occupancy */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/20">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <Users size={14} className="text-green-400" />
          <span className="text-green-400 text-sm font-semibold">{MOCK_METRICS.currentOccupancyCount}</span>
          <span className="text-green-400/60 text-xs">live</span>
        </div>

        {/* Pending payments */}
        {pendingCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <AlertCircle size={14} className="text-amber-400" />
            <span className="text-amber-400 text-sm font-semibold">{pendingCount}</span>
            <span className="text-amber-400/60 text-xs">pending</span>
          </div>
        )}

        {/* Time */}
        <div className="text-xs text-slate-500">
          {format(new Date(), 'EEE, dd MMM · HH:mm')}
        </div>

        {/* Notifications placeholder */}
        <button className="relative p-2 rounded-lg text-slate-500 hover:bg-slate-800 hover:text-slate-200 transition-colors">
          <Bell size={16} />
        </button>
      </div>
    </header>
  );
}
