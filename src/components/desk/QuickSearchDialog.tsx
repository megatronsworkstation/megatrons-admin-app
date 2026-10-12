'use client';

import React, { useState, useEffect } from 'react';
import { Search, UserCheck, X, Loader2 } from 'lucide-react';
import { useDeskStore } from '@/store/desk-store';
import { fetchApi } from '@/lib/api';
import type { CustomerSearchResult } from '@/types/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function QuickSearchDialog() {
  const { isQuickSearchOpen, closeQuickSearch, sessions, checkInSession } = useDeskStore();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CustomerSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<CustomerSearchResult | null>(null);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        if (isQuickSearchOpen) closeQuickSearch();
        else useDeskStore.getState().openQuickSearch();
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, [isQuickSearchOpen, closeQuickSearch]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    let active = true;
    setSearching(true);
    const timeout = setTimeout(async () => {
      try {
        const data = await fetchApi<{ items: any[] }>(`/admin/users?search=${encodeURIComponent(query.trim())}`);
        if (!active) return;
        const mapped: CustomerSearchResult[] = (data.items || []).map((u) => {
          const userSession = sessions.find((s) => s.userId === u.id);
          return {
            userId: u.id,
            name: u.name || 'Customer',
            phone: u.phone || '',
            email: u.email,
            activePlan: userSession?.planName,
            planType: userSession?.planType,
            unitsRemaining: userSession?.unitsRemaining,
          };
        });
        setResults(mapped);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timeout);
    };
  }, [query, sessions]);

  const handleClose = () => {
    closeQuickSearch();
    setQuery('');
    setSelected(null);
    setResults([]);
  };

  const handleCheckIn = async (customer: CustomerSearchResult) => {
    const pendingSession = sessions.find((s) => s.userId === customer.userId && s.status === 'pending');
    if (pendingSession) {
      setSelected(customer);
      await checkInSession(pendingSession.sessionId);
      setTimeout(handleClose, 1000);
    }
  };

  if (!isQuickSearchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={handleClose} />
      <div className="relative z-10 w-full max-w-lg bg-[#1a1f2e] border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-700">
          <Search size={16} className="text-slate-400 flex-shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, phone, or email..."
            className="flex-1 bg-transparent text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none"
          />
          {searching && <Loader2 size={14} className="text-orange-400 animate-spin" />}
          {query && !searching && (
            <button onClick={() => setQuery('')} className="text-slate-500 hover:text-slate-200">
              <X size={14} />
            </button>
          )}
          <kbd className="text-xs bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded font-mono border border-slate-700">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {query.trim().length < 2 && (
            <div className="py-10 text-center text-slate-500 text-sm">
              Type at least 2 characters to search customers
            </div>
          )}
          {query.trim().length >= 2 && !searching && results.length === 0 && (
            <div className="py-10 text-center text-slate-500 text-sm">
              No customers found for &quot;{query}&quot;
            </div>
          )}
          {results.map((customer) => {
            const pendingSession = sessions.find((s) => s.userId === customer.userId && s.status === 'pending');
            const activeSession = sessions.find((s) => s.userId === customer.userId && s.status === 'active');
            const canCheckIn = !!pendingSession;

            return (
              <div
                key={customer.userId}
                className={cn(
                  'flex items-center justify-between px-4 py-3 hover:bg-slate-800/50 transition-colors border-b border-slate-800/50 last:border-0',
                  selected?.userId === customer.userId && 'bg-green-500/10'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-200">{customer.name}</p>
                    {activeSession && (
                      <Badge variant="success">Active · {activeSession.planName}</Badge>
                    )}
                    {pendingSession && !activeSession && (
                      <Badge variant="warning">Pending · {pendingSession.planName}</Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <p className="text-xs text-slate-500">{customer.phone || customer.email}</p>
                    {customer.unitsRemaining !== undefined && (
                      <>
                        <span className="text-slate-700">·</span>
                        <span className="text-xs text-slate-400">
                          {customer.planType === 'hourly'
                            ? `${customer.unitsRemaining}m remaining`
                            : `${customer.unitsRemaining} units left`}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {canCheckIn ? (
                  <Button
                    size="sm"
                    variant={selected?.userId === customer.userId ? 'success' : 'primary'}
                    onClick={() => handleCheckIn(customer)}
                    loading={selected?.userId === customer.userId}
                  >
                    {selected?.userId === customer.userId ? (
                      <><UserCheck size={12} /> Checked In!</>
                    ) : (
                      <><UserCheck size={12} /> Check In</>
                    )}
                  </Button>
                ) : activeSession ? (
                  <span className="text-xs text-green-400 font-medium px-2 py-1 bg-green-500/10 rounded">In Session</span>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-900/50 flex items-center gap-4 text-xs text-slate-500">
          <span><kbd className="font-mono">ESC</kbd> Close</span>
          <span><kbd className="font-mono">Ctrl+K</kbd> Toggle</span>
        </div>
      </div>
    </div>
  );
}
