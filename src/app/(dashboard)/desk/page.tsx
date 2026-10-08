'use client';

import React, { useState, useEffect } from 'react';
import { UserPlus, Timer, Users, LogOut, Edit2, Check } from 'lucide-react';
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Sync immediately on client mount
    setSecondsLeft(getSecondsRemaining(session.expectedCheckoutTime));
    
    // Only tick down if it's an active hourly session
    if (session.planType !== 'hourly' || session.status !== 'active') return;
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

  // Prevent hydration mismatch by rendering a static placeholder during SSR
  if (!mounted) {
    return (
      <div className="font-mono text-sm font-bold tracking-tight flex items-center gap-1.5 text-slate-500">
        <Timer size={14} className="opacity-70" />
        --:--
      </div>
    );
  }

  const isExpired = secondsLeft === 0;
  const isCritical = secondsLeft <= 5 * 60 && secondsLeft > 0;
  const isExpiring = secondsLeft <= 30 * 60 && secondsLeft > 5 * 60;

  // If pending, just show static time
  const displayTime = session.status === 'pending'
    ? formatDuration(session.unitsRemaining * 60) // Assuming unitsRemaining is in minutes for hourly passes before start
    : (isExpired ? 'TIME UP' : formatDuration(secondsLeft));

  return (
    <div
      className={cn(
        'font-mono text-sm font-bold tracking-tight flex items-center gap-1.5',
        isExpired && session.status === 'active' && 'text-red-400 animate-pulse-red',
        isCritical && !isExpired && session.status === 'active' && 'text-red-400',
        isExpiring && session.status === 'active' && 'text-amber-400',
        (!isExpired && !isCritical && !isExpiring) || session.status === 'pending' ? 'text-slate-200' : ''
      )}
    >
      <Timer size={14} className="opacity-70" />
      {displayTime}
    </div>
  );
}

export default function DeskPage() {
  const { sessions, checkOutSession, checkInSession } = useDeskStore();
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [filter, setFilter] = useState<'active' | 'pending'>('active');

  const filteredSessions = sessions.filter((s) => s.status === filter);

  return (
    <>
      {/* Page Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Front Desk</h1>
          <p className="text-sm text-slate-500 mt-0.5">Monitor active sessions and check-in customers</p>
        </div>
        <Button onClick={() => setWalkInOpen(true)}>
          <UserPlus size={16} />
          Walk-In Registration
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={() => setFilter('active')}
          className={cn(
            'px-4 py-1.5 rounded-full text-sm font-medium transition-colors shadow-sm border',
            filter === 'active'
              ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
              : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
          )}
        >
          Active
        </button>
        <button
          onClick={() => setFilter('pending')}
          className={cn(
            'px-4 py-1.5 rounded-full text-sm font-medium transition-colors shadow-sm border',
            filter === 'pending'
              ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
              : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
          )}
        >
          Pending
        </button>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-auto max-h-[calc(100vh-220px)] relative">
        {/* Table */}
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-[#1a1f2e] shadow-[inset_0_-1px_0_0_rgba(51,65,85,0.6)]">
            <tr>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Customer</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Plan</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Usage</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Status</th>
              <th className="text-right px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredSessions.map((session) => (
              <tr
                key={session.sessionId}
                className={cn(
                  'border-b border-slate-700/40 last:border-0 transition-colors',
                  session.planType === 'hourly' ? 'bg-orange-950/20 hover:bg-orange-950/30' : 'bg-blue-950/20 hover:bg-blue-950/30'
                )}
              >
                <td className="px-5 py-4">
                  <p className="font-semibold text-slate-200 text-base">{session.preferredName || session.customerName}</p>
                  <p className="text-sm text-slate-500 mt-0.5">{session.phone}</p>
                </td>
                <td className="px-5 py-4">
                  <span className="text-slate-300 font-medium">{session.planName}</span>
                </td>
                <td className="px-5 py-4">
                  <LiveTimerCell session={session} />
                </td>
                <td className="px-5 py-4">
                  {session.status === 'pending' ? (
                    <Badge variant="warning">Pending</Badge>
                  ) : (
                    <Badge variant="success">Active</Badge>
                  )}
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center justify-end gap-2">
                    <Button size="icon" variant="ghost" className="text-slate-400 hover:text-slate-200" title="Edit">
                      <Edit2 size={16} />
                    </Button>
                    {session.status === 'pending' ? (
                      <Button size="icon" variant="success" onClick={() => checkInSession(session.sessionId)} title="Check In">
                        <Check size={16} />
                      </Button>
                    ) : (
                      <Button size="icon" variant="danger" onClick={() => checkOutSession(session.sessionId)} title="Check Out">
                        <LogOut size={16} />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {filteredSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-center bg-[#1a1f2e]">
            <Users size={32} className="text-slate-700 mb-3" />
            <p className="text-slate-400 text-sm">No {filter} sessions right now</p>
          </div>
        )}
      </div>

      <WalkInRegistration open={walkInOpen} onClose={() => setWalkInOpen(false)} />
    </>
  );
}
