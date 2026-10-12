'use client';

import React, { useState, useEffect } from 'react';
import { UserPlus, Timer, Users, LogOut, Check, Search, RefreshCw, AlertCircle } from 'lucide-react';
import { useDeskStore } from '@/store/desk-store';
import { WalkInRegistration } from '@/components/desk/WalkInRegistration';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

  // If pending, just show static duration
  const displayTime = session.status === 'pending'
    ? formatDuration(session.unitsRemaining * 60)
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
  const { sessions, loading, error, fetchSessions, checkOutSession, checkInSession } = useDeskStore();
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [filter, setFilter] = useState<'active' | 'pending'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const activeCount = sessions.filter((s) => s.status === 'active').length;
  const pendingCount = sessions.filter((s) => s.status === 'pending').length;

  const filteredSessions = sessions.filter((s) => {
    if (s.status !== filter) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (s.customerName || '').toLowerCase().includes(q) ||
      (s.preferredName || '').toLowerCase().includes(q) ||
      (s.phone || '').includes(q) ||
      (s.planName || '').toLowerCase().includes(q)
    );
  });

  const handleCheckIn = async (purchaseId: string) => {
    setActionLoadingId(purchaseId);
    await checkInSession(purchaseId);
    setActionLoadingId(null);
  };

  const handleCheckOut = async (sessionId: string) => {
    setActionLoadingId(sessionId);
    await checkOutSession(sessionId);
    setActionLoadingId(null);
  };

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

      {error && (
        <div className="flex items-center gap-2 p-3 mb-4 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Tabs & Search Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter('active')}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-colors shadow-sm border flex items-center gap-1.5',
              filter === 'active'
                ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
            )}
          >
            <span>Active</span>
            <span className={cn(
              'px-1.5 py-0.2 rounded-full text-xs font-semibold',
              filter === 'active' ? 'bg-orange-500/30 text-orange-300' : 'bg-slate-700 text-slate-400'
            )}>
              {activeCount}
            </span>
          </button>
          <button
            onClick={() => setFilter('pending')}
            className={cn(
              'px-4 py-1.5 rounded-full text-sm font-medium transition-colors shadow-sm border flex items-center gap-1.5',
              filter === 'pending'
                ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
            )}
          >
            <span>Pending</span>
            <span className={cn(
              'px-1.5 py-0.2 rounded-full text-xs font-semibold',
              filter === 'pending' ? 'bg-orange-500/30 text-orange-300' : 'bg-slate-700 text-slate-400'
            )}>
              {pendingCount}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input
              placeholder="Search customer, phone or plan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs bg-[#1a1f2e] border-slate-700/60"
            />
          </div>
          <Button
            size="icon"
            variant="outline"
            className="h-9 w-9 shrink-0 border-slate-700/60"
            onClick={() => fetchSessions()}
            disabled={loading}
            title="Refresh sessions"
          >
            <RefreshCw size={14} className={cn(loading && 'animate-spin text-orange-400')} />
          </Button>
        </div>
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
                  <p className="text-sm text-slate-500 mt-0.5">{session.phone || 'No phone provided'}</p>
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
                    {session.status === 'pending' ? (
                      <Button
                        size="sm"
                        variant="success"
                        className="h-8 gap-1.5 px-3 text-xs font-semibold"
                        onClick={() => handleCheckIn(session.sessionId)}
                        disabled={actionLoadingId === session.sessionId}
                        loading={actionLoadingId === session.sessionId}
                        title="Check In customer"
                      >
                        <Check size={14} /> Check In
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="danger"
                        className="h-8 gap-1.5 px-3 text-xs font-semibold"
                        onClick={() => handleCheckOut(session.sessionId)}
                        disabled={actionLoadingId === session.sessionId}
                        loading={actionLoadingId === session.sessionId}
                        title="Check Out customer"
                      >
                        <LogOut size={14} /> Check Out
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {loading && sessions.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-center bg-[#1a1f2e]">
            <RefreshCw size={26} className="text-orange-400 animate-spin mb-3" />
            <p className="text-slate-400 text-sm">Loading sessions from database...</p>
          </div>
        )}

        {!loading && filteredSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center h-48 text-center bg-[#1a1f2e]">
            <Users size={32} className="text-slate-700 mb-3" />
            <p className="text-slate-400 text-sm">
              {searchQuery ? `No ${filter} sessions matching "${searchQuery}"` : `No ${filter} sessions right now`}
            </p>
          </div>
        )}
      </div>

      <WalkInRegistration
        open={walkInOpen}
        onClose={() => {
          setWalkInOpen(false);
          fetchSessions();
        }}
      />
    </>
  );
}
