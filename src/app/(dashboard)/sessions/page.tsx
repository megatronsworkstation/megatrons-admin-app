'use client';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, 
  subDays, subWeeks, subMonths, parseISO, eachDayOfInterval, isSameMonth, isSameDay, addMonths 
} from 'date-fns';
import { Search, Calendar, ChevronDown, ChevronLeft, ChevronRight, Download, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { fetchApi } from '@/lib/api';
import { useAdminEventListener } from '@/context/AdminRealtimeContext';

// --- CUSTOM COMPONENTS FOR FULLY STYLED DARK THEME UI ---

function CustomSelect({ value, onChange, options, placeholder, className }: any) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((o: any) => o.value === value)?.label || placeholder;

  return (
    <div className={cn("relative", className)}>
      <div 
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full h-11 px-4 bg-[#1a1f2e] border border-slate-700/60 rounded-md cursor-pointer hover:border-slate-500 transition-colors shadow-sm whitespace-nowrap"
      >
        <span className={value ? 'text-slate-200' : 'text-slate-500 font-medium'}>
          {selectedLabel}
        </span>
        <ChevronDown size={14} className={cn("text-slate-500 transition-transform duration-200 ml-3", open && "rotate-180")} />
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full right-0 lg:left-0 mt-1 w-[200px] bg-[#1e2433] border border-slate-700/60 rounded-md shadow-xl z-50 overflow-hidden py-1">
            {options.map((o: any) => (
              <div
                key={o.value}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={cn(
                  "flex items-center justify-between px-4 py-2.5 text-sm cursor-pointer transition-colors",
                  o.value === value ? "bg-orange-500/10 text-orange-400 font-medium" : "text-slate-300 hover:bg-slate-800"
                )}
              >
                {o.label}
                {o.value === value && <Check size={14} className="text-orange-400" />}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function DatePickerPill({ date, onChange, placeholder }: any) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(date ? parseISO(date) : new Date());

  useEffect(() => {
    if (date) setViewDate(parseISO(date));
  }, [date]);

  const days = useMemo(() => {
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(viewDate)),
      end: endOfWeek(endOfMonth(viewDate))
    });
  }, [viewDate]);

  return (
    <div className="relative">
      <div 
        onClick={() => setOpen(!open)}
        className={cn(
          "flex items-center gap-2.5 h-11 px-4 bg-[#1a1f2e] border border-slate-700/60 rounded-md cursor-pointer hover:border-slate-500 transition-colors shadow-sm whitespace-nowrap",
          open && "border-orange-500/50 ring-1 ring-orange-500/50"
        )}
      >
        <Calendar size={15} className={open ? "text-orange-400" : "text-slate-500"} />
        <span className={date ? 'text-slate-200' : 'text-slate-500 font-medium'}>
          {date ? format(parseISO(date), 'MMM dd, yyyy') : placeholder}
        </span>
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setOpen(false); }} />
          <div 
            className="absolute top-full right-0 mt-2 p-4 bg-[#1e2433] border border-slate-700 shadow-2xl rounded-xl z-50 w-[280px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <button 
                onClick={() => setViewDate(subMonths(viewDate, 1))}
                className="p-1.5 hover:bg-slate-700 rounded-md text-slate-400 hover:text-slate-200 transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="font-bold text-slate-200 text-sm">{format(viewDate, 'MMMM yyyy')}</div>
              <button 
                onClick={() => setViewDate(addMonths(viewDate, 1))}
                className="p-1.5 hover:bg-slate-700 rounded-md text-slate-400 hover:text-slate-200 transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 uppercase mb-2">
              {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <div key={d}>{d}</div>)}
            </div>
            
            <div className="grid grid-cols-7 gap-1">
              {days.map(d => {
                const isSelected = date && isSameDay(d, parseISO(date));
                const isCurrentMonth = isSameMonth(d, viewDate);
                const isToday = isSameDay(d, new Date());
                
                return (
                  <button
                    key={d.toISOString()}
                    onClick={() => { onChange(format(d, 'yyyy-MM-dd')); setOpen(false); }}
                    className={cn(
                      "w-8 h-8 rounded-md text-sm flex items-center justify-center transition-all",
                      isSelected ? "bg-orange-500 text-white font-bold shadow-md shadow-orange-500/20" : 
                      isCurrentMonth ? "text-slate-200 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-800",
                      !isSelected && isToday && "border border-orange-500/50 text-orange-400"
                    )}
                  >
                    {format(d, 'd')}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// --- MAIN PAGE ---

export default function SessionsPage() {
  const [mounted, setMounted] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [date1, setDate1] = useState<string>('');
  const [date2, setDate2] = useState<string>('');
  const [preset, setPreset] = useState<string>('all-time');
  
  const [visibleCount, setVisibleCount] = useState(50);

  const loadSessions = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetchApi<{ items: any[] }>('/admin/sessions');
      setSessions(res.items || []);
    } catch (err) {
      console.error('Failed to load session history:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
    loadSessions();
  }, [loadSessions]);

  // Real-time synchronization when sessions change
  useAdminEventListener('SESSION_STARTED', () => {
    loadSessions(true);
  });
  useAdminEventListener('CHECK_IN_RECORDED', () => {
    loadSessions(true);
  });
  useAdminEventListener('SESSION_TERMINATED', () => {
    loadSessions(true);
  });

  const applyPreset = (type: string) => {
    setPreset(type);
    const now = new Date();
    switch (type) {
      case 'all-time':
        setDate1('');
        setDate2('');
        break;
      case 'today':
        setDate1(format(now, 'yyyy-MM-dd'));
        setDate2('');
        break;
      case 'yesterday':
        setDate1(format(subDays(now, 1), 'yyyy-MM-dd'));
        setDate2('');
        break;
      case 'this-week':
        setDate1(format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
        setDate2(format(endOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
        break;
      case 'last-week':
        const lastW = subWeeks(now, 1);
        setDate1(format(startOfWeek(lastW, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
        setDate2(format(endOfWeek(lastW, { weekStartsOn: 1 }), 'yyyy-MM-dd'));
        break;
      case 'this-month':
        setDate1(format(startOfMonth(now), 'yyyy-MM-dd'));
        setDate2(format(endOfMonth(now), 'yyyy-MM-dd'));
        break;
      case 'last-month':
        const lastM = subMonths(now, 1);
        setDate1(format(startOfMonth(lastM), 'yyyy-MM-dd'));
        setDate2(format(endOfMonth(lastM), 'yyyy-MM-dd'));
        break;
    }
  };

  const filteredLogs = useMemo(() => {
    let d1 = date1 ? parseISO(date1) : null;
    let d2 = date2 ? parseISO(date2) : null;

    let startD: Date | null = null;
    let endD: Date | null = null;

    if (d1 && d2) {
      startD = d1 < d2 ? d1 : d2;
      endD = d1 > d2 ? d1 : d2;
    } else if (d1) {
      startD = d1;
      endD = d1;
    } else if (d2) {
      startD = d2;
      endD = d2;
    }

    return sessions.filter((s) => {
      const customerName = s.customer?.name || s.customerName || s.customer?.email || 'Customer';
      const phone = s.customer?.phone || s.phone || '';
      const query = searchQuery.toLowerCase();
      const matchesSearch = customerName.toLowerCase().includes(query) || phone.includes(query);

      let matchesDate = true;
      if (startD && endD) {
        const sessionDate = new Date(s.startedAt || s.checkInTime);
        matchesDate = sessionDate >= startOfDay(startD) && sessionDate <= endOfDay(endD);
      }

      return matchesSearch && matchesDate;
    });
  }, [searchQuery, date1, date2, sessions]);

  const displayedLogs = filteredLogs.slice(0, visibleCount);
  const hasMore = visibleCount < filteredLogs.length;

  const exportCsv = () => {
    if (filteredLogs.length === 0) return;
    const headers = ['Customer Name', 'Phone', 'Email', 'Plan', 'Check-In Time', 'Status', 'Staff'];
    const rows = filteredLogs.map((log) => [
      `"${log.customer?.name || log.customerName || ''}"`,
      `"${log.customer?.phone || log.phone || ''}"`,
      `"${log.customer?.email || ''}"`,
      `"${log.plan?.title || log.planName || ''}"`,
      `"${log.startedAt || log.checkInTime || ''}"`,
      `"${log.effectiveStatus || log.status || ''}"`,
      `"${log.authorizedBy || 'Front Desk'}"`,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `sessions-history-${format(new Date(), 'yyyy-MM-dd')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!mounted) return null;

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Session History</h1>
          <p className="text-sm text-slate-500 mt-0.5">Historical log of all past and current sessions</p>
        </div>
        <Button variant="outline" className="gap-2" onClick={exportCsv} disabled={filteredLogs.length === 0}>
          <Download size={16} /> Export CSV
        </Button>
      </div>

      {/* Row: Search, Preset Dropdown, and Custom Date Pills */}
      <div className="flex flex-col lg:flex-row items-center gap-3 mb-6">
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input
            placeholder="Search by customer name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 bg-[#1a1f2e] w-full border-slate-700/60 h-11 shadow-sm"
          />
        </div>
        
        <div className="flex flex-wrap lg:flex-nowrap gap-3 w-full lg:w-auto">
          <CustomSelect
            value={preset}
            onChange={applyPreset}
            placeholder="Timeframe..."
            options={[
              { label: 'All Time', value: 'all-time' },
              { label: 'Today', value: 'today' },
              { label: 'Yesterday', value: 'yesterday' },
              { label: 'This Week', value: 'this-week' },
              { label: 'Last Week', value: 'last-week' },
              { label: 'This Month', value: 'this-month' },
              { label: 'Last Month', value: 'last-month' }
            ]}
            className="w-full lg:w-44"
          />
          
          <DatePickerPill 
            date={date1} 
            onChange={(val: string) => { setDate1(val); setPreset(''); }} 
            placeholder="From Date" 
          />
          
          <DatePickerPill 
            date={date2} 
            onChange={(val: string) => { setDate2(val); setPreset(''); }} 
            placeholder="To Date" 
          />
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-auto max-h-[calc(100vh-280px)] relative shadow-md">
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
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-16 text-center">
                  <Loader2 className="w-6 h-6 text-orange-500 animate-spin mx-auto mb-2" />
                  <p className="text-slate-400 text-sm">Loading session history...</p>
                </td>
              </tr>
            ) : (
              <>
                {displayedLogs.map((log) => {
                  const customerName = log.customer?.name || log.customerName || log.customer?.email || 'Customer';
                  const phone = log.customer?.phone || log.phone || 'N/A';
                  const planName = log.plan?.title || log.planName || 'Workspace Pass';
                  const checkInTime = log.startedAt || log.checkInTime;
                  const authorizedBy = log.authorizedBy || 'Front Desk';
                  const isSubscription = planName.toLowerCase().includes('month') || planName.toLowerCase().includes('week') || log.plan?.durationUnit === 'MONTHS';
                  const status = log.effectiveStatus || log.status;

                  return (
                    <tr key={log.id || log.logId} className="border-b border-slate-700/40 last:border-0 hover:bg-slate-800/30 transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-200 text-base">{customerName}</p>
                        <p className="text-sm text-slate-500 mt-0.5">{phone}</p>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-300 font-medium">{planName}</span>
                          {status === 'ACTIVE' && (
                            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-xs">Active</Badge>
                          )}
                          {status === 'TERMINATED' && (
                            <Badge variant="outline" className="bg-red-500/10 text-red-400 border-red-500/20 text-xs">Ended</Badge>
                          )}
                          {status === 'EXPIRED' && (
                            <Badge variant="outline" className="bg-zinc-800 text-zinc-400 border-zinc-700 text-xs">Expired</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="text-slate-300 font-medium">{checkInTime ? format(new Date(checkInTime), 'MMM dd, yyyy') : 'N/A'}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{checkInTime ? format(new Date(checkInTime), 'hh:mm a') : ''}</div>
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
                            {authorizedBy.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-slate-300">{authorizedBy}</span>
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
              </>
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
