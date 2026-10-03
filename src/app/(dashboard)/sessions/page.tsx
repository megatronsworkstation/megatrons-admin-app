'use client';

import React, { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { Search, Calendar, ChevronDown, Download } from 'lucide-react';
import { MOCK_SESSION_LOGS } from '@/lib/mock-data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// Generate 150 mock items by duplicating the existing mock logs for visual scaffolding
const EXTENDED_LOGS = Array.from({ length: 150 }).map((_, i) => {
  const base = MOCK_SESSION_LOGS[i % MOCK_SESSION_LOGS.length];
  return {
    ...base,
    logId: `${base.logId}_${i}`,
    // Stagger dates slightly to simulate history going back many days
    checkInTime: new Date(new Date(base.checkInTime).getTime() - i * 1000 * 60 * 60 * 5).toISOString(),
  };
});

export default function SessionsPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [visibleCount, setVisibleCount] = useState(50);

  // Filtering logic
  const filteredLogs = useMemo(() => {
    return EXTENDED_LOGS.filter((log) => {
      // Search match
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        log.customerName.toLowerCase().includes(query) ||
        log.phone.includes(query);

      // Date match (simple string comparison for demo)
      let matchesDate = true;
      if (dateFrom || dateTo) {
        const checkInDate = new Date(log.checkInTime);
        if (dateFrom && checkInDate < new Date(dateFrom)) matchesDate = false;
        // Add one day to dateTo to include the whole end day
        if (dateTo && checkInDate > new Date(new Date(dateTo).getTime() + 86400000)) matchesDate = false;
      }

      return matchesSearch && matchesDate;
    });
  }, [searchQuery, dateFrom, dateTo]);

  const displayedLogs = filteredLogs.slice(0, visibleCount);
  const hasMore = visibleCount < filteredLogs.length;

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Session History</h1>
          <p className="text-sm text-slate-500 mt-0.5">Historical log of all past and current sessions</p>
        </div>
        <Button variant="outline" className="gap-2">
          <Download size={16} /> Export CSV
        </Button>
      </div>

      {/* Filters Form */}
      <div className="flex flex-col md:flex-row gap-4 mb-6 p-4 rounded-xl border border-slate-700/60 bg-[#1a1f2e] shadow-sm">
        <div className="flex-1">
          <label className="text-xs text-slate-500 mb-1.5 block font-medium uppercase tracking-wider">Search</label>
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <Input
              placeholder="Customer name or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-slate-900/50"
            />
          </div>
        </div>
        <div className="w-full md:w-48">
          <label className="text-xs text-slate-500 mb-1.5 block font-medium uppercase tracking-wider">From Date</label>
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="bg-slate-900/50 [color-scheme:dark]"
          />
        </div>
        <div className="w-full md:w-48">
          <label className="text-xs text-slate-500 mb-1.5 block font-medium uppercase tracking-wider">To Date</label>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="bg-slate-900/50 [color-scheme:dark]"
          />
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-auto max-h-[calc(100vh-280px)] relative">
        <table className="w-full text-sm relative">
          <thead className="sticky top-0 z-10 bg-[#1a1f2e] shadow-[inset_0_-1px_0_0_rgba(51,65,85,0.6)]">
            <tr>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Customer</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Plan</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Check-In</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Type</th>
              <th className="text-left px-5 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Staff</th>
            </tr>
          </thead>
          <tbody>
            {displayedLogs.map((log) => {
              const isSubscription = log.planName.toLowerCase().includes('month') || log.planName.toLowerCase().includes('week');
              return (
                <tr key={log.logId} className="border-b border-slate-700/40 last:border-0 hover:bg-slate-800/30 transition-colors">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-200 text-base">{log.customerName}</p>
                    <p className="text-sm text-slate-500 mt-0.5">{log.phone}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span className="text-slate-300 font-medium">{log.planName}</span>
                  </td>
                  <td className="px-5 py-4 whitespace-nowrap">
                    <div className="text-slate-300 font-medium">{format(new Date(log.checkInTime), 'MMM dd, yyyy')}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{format(new Date(log.checkInTime), 'hh:mm a')}</div>
                  </td>
                  <td className="px-5 py-4">
                    {isSubscription ? (
                      <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/20">Subscription</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-slate-500/10 text-slate-400 border-slate-500/30">One-off</Badge>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-slate-700 flex items-center justify-center text-xs font-bold text-slate-300">
                        {log.authorizedBy.charAt(0)}
                      </div>
                      <span className="text-slate-300">{log.authorizedBy}</span>
                    </div>
                  </td>
                </tr>
              );
            })}
            {displayedLogs.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center">
                  <Calendar size={32} className="text-slate-700 mx-auto mb-3" />
                  <p className="text-slate-400 text-sm">No sessions found matching your filters.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        
        {hasMore && (
          <div className="p-4 border-t border-slate-700/60 bg-[#1a1f2e]/80 flex justify-center sticky bottom-0 z-10 backdrop-blur-sm">
            <Button 
              variant="secondary" 
              onClick={() => setVisibleCount((prev) => prev + 50)}
              className="gap-2 shadow-lg"
            >
              <ChevronDown size={16} /> Load More ({filteredLogs.length - visibleCount} remaining)
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
