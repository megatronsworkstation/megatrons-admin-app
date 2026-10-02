'use client';

import React from 'react';
import { Bell } from 'lucide-react';
import { format } from 'date-fns';

export function TopBar() {
  return (
    <div className="h-14 flex items-center justify-end px-6 flex-shrink-0 w-full z-10 pointer-events-none absolute top-0 right-0">
      <div className="flex items-center gap-4 pointer-events-auto">
        {/* Time */}
        <div className="text-xs text-slate-500 font-medium">
          {format(new Date(), 'EEE, dd MMM · HH:mm')}
        </div>

        {/* Notifications */}
        <button className="relative p-2 rounded-lg text-slate-500 hover:bg-slate-800 hover:text-slate-200 transition-colors bg-[#0f1117]/80 backdrop-blur-sm border border-slate-800/50">
          <Bell size={16} />
        </button>
      </div>
    </div>
  );
}
