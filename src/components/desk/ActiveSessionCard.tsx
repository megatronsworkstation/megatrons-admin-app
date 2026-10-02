'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Pause, Play, Plus, LogOut, Timer, Clock } from 'lucide-react';
import { cn, formatDuration } from '@/lib/utils';
import { useDeskStore } from '@/store/desk-store';
import type { ActiveSession } from '@/types/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format, formatDistanceToNow } from 'date-fns';

interface ActiveSessionCardProps {
  session: ActiveSession;
}

function getSecondsRemaining(expectedCheckout?: string): number {
  if (!expectedCheckout) return Infinity;
  return Math.max(0, Math.floor((new Date(expectedCheckout).getTime() - Date.now()) / 1000));
}

export function ActiveSessionCard({ session }: ActiveSessionCardProps) {
  const { pauseSession, resumeSession, extendSession, checkOutSession } = useDeskStore();
  const [secondsLeft, setSecondsLeft] = useState(() => getSecondsRemaining(session.expectedCheckoutTime));

  useEffect(() => {
    if (session.planType !== 'hourly' || session.status === 'paused') return;
    const interval = setInterval(() => {
      setSecondsLeft(getSecondsRemaining(session.expectedCheckoutTime));
    }, 1000);
    return () => clearInterval(interval);
  }, [session.planType, session.status, session.expectedCheckoutTime]);

  const isExpiring = secondsLeft <= 30 * 60 && secondsLeft > 5 * 60;
  const isCritical = secondsLeft <= 5 * 60 && secondsLeft > 0;
  const isExpired = secondsLeft === 0 && session.planType === 'hourly';

  const statusBadge = () => {
    if (isExpired) return <Badge variant="danger">EXPIRED</Badge>;
    if (session.status === 'paused') return <Badge variant="muted">Paused</Badge>;
    if (session.status === 'extended') return <Badge variant="warning">Extended</Badge>;
    return <Badge variant="success">Active</Badge>;
  };

  const cardClass = cn(
    'rounded-xl border bg-[#1a1f2e] p-4 flex flex-col gap-3 transition-all duration-300',
    isExpired && 'border-red-500/60 animate-pulse-red shadow-red-500/20 shadow-lg',
    isCritical && !isExpired && 'border-red-500/40 shadow-red-500/10 shadow-md',
    isExpiring && 'border-amber-500/40 pulse-amber',
    !isExpired && !isCritical && !isExpiring && 'border-slate-700/60'
  );

  return (
    <div className={cardClass}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-slate-100 truncate">
              {session.preferredName || session.customerName.split(' ')[0]}
            </p>
            {session.deskNumber && (
              <span className="text-xs text-slate-500 bg-slate-800 px-1.5 py-0.5 rounded">D{session.deskNumber}</span>
            )}
          </div>
          <p className="text-xs text-slate-500 truncate mt-0.5">{session.phone}</p>
        </div>
        {statusBadge()}
      </div>

      {/* Plan info */}
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Clock size={12} />
        <span className="font-medium text-slate-300">{session.planName}</span>
        <span className="text-slate-600">·</span>
        <span>In {formatDistanceToNow(new Date(session.checkInTime))} ago</span>
      </div>

      {/* Timer / Units */}
      {session.planType === 'hourly' ? (
        <div
          className={cn(
            'flex items-center gap-2 font-mono text-2xl font-bold tracking-tight',
            isExpired && 'text-red-400',
            isCritical && !isExpired && 'text-red-400',
            isExpiring && 'text-amber-400',
            !isExpired && !isCritical && !isExpiring && 'text-slate-100'
          )}
        >
          <Timer size={18} className="flex-shrink-0" />
          {isExpired ? 'TIME UP' : formatDuration(secondsLeft)}
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-orange-500 rounded-full transition-all"
              style={{
                width: `${Math.round((session.unitsRemaining / session.unitsTotal) * 100)}%`,
              }}
            />
          </div>
          <span className="text-xs text-slate-400 whitespace-nowrap">
            {session.unitsRemaining}/{session.unitsTotal}{' '}
            {session.planType === 'daily' ? 'days' : 'mo'}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-1.5 flex-wrap">
        {session.status === 'paused' ? (
          <Button size="sm" variant="success" onClick={() => resumeSession(session.sessionId)}>
            <Play size={12} /> Resume
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => pauseSession(session.sessionId)}>
            <Pause size={12} /> Pause
          </Button>
        )}
        {session.planType === 'hourly' && (
          <Button size="sm" variant="outline" onClick={() => extendSession(session.sessionId, 60)}>
            <Plus size={12} /> +1hr
          </Button>
        )}
        <Button size="sm" variant="danger" onClick={() => checkOutSession(session.sessionId)}>
          <LogOut size={12} /> Out
        </Button>
      </div>
    </div>
  );
}
