'use client';

import React, { useState, useEffect } from 'react';
import { UserPlus, Timer, Clock, Users, LogOut } from 'lucide-react';
import { useDeskStore } from '@/store/desk-store';
import { WalkInRegistration } from '@/components/desk/WalkInRegistration';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn, formatDuration } from '@/lib/utils';
import type { ActiveSession } from '@/types/admin';

// Helper for live timer
function getSecondsRemaining(expectedCheckout?: string): number {
  if (!expectedCheckout) return Infinity;
  return Math.max(0, Math.floor((new Date(expectedCheckout).getTime() - Date.now()) / 1000));
}

function LiveTimerCell({ session }: { session: ActiveSession }) {
  const [secondsLeft, setSecondsLeft] = useState(() => getSecondsRemaining(session.expectedCheckoutTime));

  useEffect(() => {
    if (session.planType !== 'hourly' || session.status === 'paused') return;
    const interval = setInterval(() => {
      setSecondsLeft(getSecondsRemaining(session.expectedCheckoutTime));
    }, 1000);
    return () => clearInterval(interval);
  }, [session.planType, session.status, session.expectedCheckoutTime]);

  if (session.planType !== 'hourly') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium text-slate-200">
          {session.unitsRemaining} / {session.unitsTotal}
        </span>
        <span className="text-xs text-slate-500">
          {session.planType === 'daily' ? 'days' : 'mo'}
        </span>
      </div>
    );
  }

  const isExpired = secondsLeft === 0;
  const isCritical = secondsLeft <= 5 * 60 && secondsLeft > 0;
  const isExpiring = secondsLeft <= 30 * 60 && secondsLeft > 5 * 60;

  return (
    <div
      className={cn(
        'font-mono text-sm font-bold tracking-tight flex items-center gap-1.5',
        isExpired && 'text-red-400 animate-pulse-red',
        isCritical && !isExpired && 'text-red-400',
        isExpiring && 'text-amber-400',
        !isExpired && !isCritical && !isExpiring && 'text-slate-200'
      )}
    >
      <Timer size={14} className="opacity-70" />
      {isExpired ? 'TIME UP' : formatDuration(secondsLeft)}
    </div>
  );
}

export default function DeskPage() {
  const { sessions, checkOutSession } = useDeskStore();
  const [walkInOpen, setWalkInOpen] = useState(false);

  const ongoingSessions = sessions.filter((s) => s.status !== 'completed');
  const hourlyCount = ongoingSessions.filter((s) => s.planType === 'hourly').length;
  const multiDayCount = ongoingSessions.filter((s) => s.planType !== 'hourly').length;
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

      {/* Table Container */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-hidden">
        
        {/* Pills Header */}
        <div className="px-5 py-4 border-b border-slate-700/60 bg-slate-900/30 flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700">
            <Users size={14} className="text-slate-400" />
            <span className="text-sm font-semibold text-slate-200">{ongoingSessions.length} Occupants</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/20">
            <Timer size={14} className="text-orange-400" />
            <span className="text-sm font-semibold text-orange-400">{hourlyCount} Hourly</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20">
            <Clock size={14} className="text-blue-400" />
            <span className="text-sm font-semibold text-blue-400">{multiDayCount} Day/Monthly</span>
          </div>
          {pausedCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-500/10 border border-slate-500/20">
              <div className="w-2 h-2 rounded-full bg-slate-400" />
              <span className="text-sm font-semibold text-slate-300">{pausedCount} Paused</span>
            </div>
          )}
        </div>

        {/* Table */}
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60 bg-[#1a1f2e]">
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Customer</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Desk</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Plan</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Usage / Time Left</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Status</th>
              <th className="text-right px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody>
            {ongoingSessions.map((session) => (
              <tr
                key={session.sessionId}
                className={cn(
                  'border-b border-slate-700/40 last:border-0 transition-colors',
                  session.planType === 'hourly' ? 'bg-orange-950/20 hover:bg-orange-950/30' : 'bg-blue-950/20 hover:bg-blue-950/30'
                )}
              >
                <td className="px-5 py-4">
                  <p className="font-semibold text-slate-200">{session.preferredName || session.customerName}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{session.phone}</p>
                </td>
                <td className="px-5 py-4">
                  {session.deskNumber ? (
                    <span className="text-xs font-medium text-slate-400 bg-slate-800/80 px-2 py-1 rounded border border-slate-700">
                      D{session.deskNumber}
                    </span>
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </td>
                <td className="px-5 py-4">
                  <span className="text-slate-300 font-medium">{session.planName}</span>
                </td>
                <td className="px-5 py-4">
                  <LiveTimerCell session={session} />
                </td>
                <td className="px-5 py-4">
                  {session.status === 'paused' ? (
                    <Badge variant="muted">Paused</Badge>
                  ) : session.status === 'extended' ? (
                    <Badge variant="warning">Extended</Badge>
                  ) : (
                    <Badge variant="success">Active</Badge>
                  )}
                </td>
                <td className="px-5 py-4 text-right">
                  <Button size="sm" variant="danger" onClick={() => checkOutSession(session.sessionId)}>
                    <LogOut size={12} /> Check Out
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {ongoingSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-center bg-[#1a1f2e]">
            <Users size={32} className="text-slate-700 mb-3" />
            <p className="text-slate-400 text-sm">No active sessions right now</p>
          </div>
        )}
      </div>

      <WalkInRegistration open={walkInOpen} onClose={() => setWalkInOpen(false)} />
    </>
  );
}
