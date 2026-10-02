'use client';

import React, { useState } from 'react';
import { UserPlus, Users, Timer, Clock } from 'lucide-react';
import { useDeskStore } from '@/store/desk-store';
import { ActiveSessionCard } from '@/components/desk/ActiveSessionCard';
import { WalkInRegistration } from '@/components/desk/WalkInRegistration';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function DeskPage() {
  const { sessions } = useDeskStore();
  const [walkInOpen, setWalkInOpen] = useState(false);

  const ongoingSessions = sessions.filter((s) => s.status !== 'completed');
  const hourlySessions = ongoingSessions.filter((s) => s.planType === 'hourly');
  const multiDaySessions = ongoingSessions.filter((s) => s.planType !== 'hourly');
  const pausedCount = sessions.filter((s) => s.status === 'paused').length;

  return (
    <>
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Front Desk</h1>
          <p className="text-sm text-slate-500 mt-0.5">Monitor active sessions and check-in customers</p>
        </div>
        <Button onClick={() => setWalkInOpen(true)}>
          <UserPlus size={16} />
          Walk-In Registration
        </Button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-green-500/20 flex items-center justify-center">
              <Users size={18} className="text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{ongoingSessions.length}</p>
              <p className="text-xs text-slate-500">Occupants</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-orange-500/20 flex items-center justify-center">
              <Timer size={18} className="text-orange-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{hourlySessions.length}</p>
              <p className="text-xs text-slate-500">Hourly Passes</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-500/20 flex items-center justify-center">
              <Clock size={18} className="text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{multiDaySessions.length}</p>
              <p className="text-xs text-slate-500">Day/Monthly</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-500/20 flex items-center justify-center">
              <div className="w-3 h-3 rounded-full bg-slate-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{pausedCount}</p>
              <p className="text-xs text-slate-500">Paused</p>
            </div>
          </div>
        </div>
      </div>

      {/* Hourly Session Grid */}
      {hourlySessions.length > 0 && (
        <section className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Timer size={16} className="text-orange-400" />
            <h2 className="text-sm font-semibold text-slate-300">Hourly Pass Holders</h2>
            <Badge variant="default">{hourlySessions.length}</Badge>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {hourlySessions.map((session) => (
              <ActiveSessionCard key={session.sessionId} session={session} />
            ))}
          </div>
        </section>
      )}

      {/* Multi-Day Session Grid */}
      {multiDaySessions.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Clock size={16} className="text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-300">Day & Monthly Members</h2>
            <Badge variant="muted">{multiDaySessions.length}</Badge>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {multiDaySessions.map((session) => (
              <ActiveSessionCard key={session.sessionId} session={session} />
            ))}
          </div>
        </section>
      )}

      {ongoingSessions.length === 0 && (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <Users size={48} className="text-slate-700 mb-4" />
          <p className="text-slate-500 text-sm">No active sessions right now</p>
          <p className="text-slate-600 text-xs mt-1">Use quick search (⌘K) to check in a customer</p>
        </div>
      )}

      <WalkInRegistration open={walkInOpen} onClose={() => setWalkInOpen(false)} />
    </>
  );
}
