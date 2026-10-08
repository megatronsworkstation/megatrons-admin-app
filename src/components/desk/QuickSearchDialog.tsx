'use client';

import React, { useState, useEffect } from 'react';
import { Search, UserCheck, Clock, X } from 'lucide-react';
import { useDeskStore } from '@/store/desk-store';
import { MOCK_CUSTOMER_SEARCH } from '@/lib/mock-data';
import type { CustomerSearchResult } from '@/types/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

export function QuickSearchDialog() {
  const { isQuickSearchOpen, closeQuickSearch } = useDeskStore();
  const [query, setQuery] = useState('');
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

  const results = query.length >= 2
    ? MOCK_CUSTOMER_SEARCH.filter((c) =>
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        c.phone.includes(query) ||
        c.email.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  const handleClose = () => {
    closeQuickSearch();
    setQuery('');
    setSelected(null);
  };

  const handleCheckIn = (customer: CustomerSearchResult) => {
    setSelected(customer);
    // In production: call API to create session
    setTimeout(handleClose, 1500);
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
          {query && (
            <button onClick={() => setQuery('')} className="text-slate-500 hover:text-slate-200">
              <X size={14} />
            </button>
          )}
          <kbd className="text-xs bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded font-mono border border-slate-700">ESC</kbd>
        </div>

        {/* Results */}
        <div className="max-h-96 overflow-y-auto">
          {query.length < 2 && (
            <div className="py-10 text-center text-slate-500 text-sm">
              Type at least 2 characters to search
            </div>
          )}
          {query.length >= 2 && results.length === 0 && (
            <div className="py-10 text-center text-slate-500 text-sm">
              No customers found for &quot;{query}&quot;
            </div>
          )}
          {results.map((customer) => (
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
                  {customer.activePlan && (
                    <Badge variant="success">{customer.activePlan}</Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-xs text-slate-500">{customer.phone}</p>
                  {customer.unitsRemaining !== undefined && (
                    <>
                      <span className="text-slate-700">·</span>
                      <span className="text-xs text-slate-400">
                        {customer.planType === 'hourly'
                          ? `${customer.unitsRemaining}m left`
                          : `${customer.unitsRemaining} days left`}
                      </span>
                    </>
                  )}
                  {customer.lastCheckIn && (
                    <>
                      <span className="text-slate-700">·</span>
                      <span className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock size={10} />
                        {formatDistanceToNow(new Date(customer.lastCheckIn))} ago
                      </span>
                    </>
                  )}
                </div>
              </div>
              <Button
                size="sm"
                variant={selected?.userId === customer.userId ? 'success' : 'primary'}
                onClick={() => handleCheckIn(customer)}
                disabled={!customer.activePlan}
                loading={selected?.userId === customer.userId}
              >
                {selected?.userId === customer.userId ? (
                  <><UserCheck size={12} /> Checked In!</>
                ) : (
                  <><UserCheck size={12} /> Check In</>
                )}
              </Button>
            </div>
          ))}
        </div>

        {/* Footer hint */}
        <div className="px-4 py-2.5 border-t border-slate-800 bg-slate-900/50 flex items-center gap-4 text-xs text-slate-500">
          <span><kbd className="font-mono">↑↓</kbd> Navigate</span>
          <span><kbd className="font-mono">⏎</kbd> Check In</span>
          <span><kbd className="font-mono">ESC</kbd> Close</span>
        </div>
      </div>
    </div>
  );
}
