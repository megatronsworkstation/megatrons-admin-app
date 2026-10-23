'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { 
  format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, 
  subDays, subWeeks, subMonths, parseISO, eachDayOfInterval, isSameMonth, isSameDay, addMonths 
} from 'date-fns';
import { Search, Calendar, ChevronDown, ChevronLeft, ChevronRight, Download, Check } from 'lucide-react';
import { MOCK_SESSION_LOGS } from '@/lib/mock-data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// --- CUSTOM COMPONENTS FOR FULLY STYLED DARK THEME UI ---

function CustomSelect({ value, onChange, options, placeholder, className }: any) {
  const [open, setOpen] = useState(false);
  const selectedLabel = options.find((o: any) => o.value === value)?.label || placeholder;

  return (
    <div className={cn("relative", className)}>
      <div 
        onClick={() => setOpen(!open)}
        className="flex items-center justify-between w-full h-11 px-4 bg-white border border-slate-700/60 rounded-md cursor-pointer hover:border-slate-500 transition-colors shadow-sm whitespace-nowrap"
      >
        <span className={cn(value ? 'text-slate-200' : 'text-slate-500 font-medium', 'dark:text-white')}>
          {selectedLabel}
        </span>
        <ChevronDown size={14} className={cn("text-slate-500 transition-transform duration-200 ml-3", open && "rotate-180")} />
      </div>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute top-full right-0 lg:left-0 mt-1 w-[200px] bg-white dark:bg-[var(--card)] border border-slate-700/60 rounded-md shadow-xl z-50 overflow-hidden py-1">
            {options.map((o: any) => (
              <div
                key={o.value}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={cn(
                  "flex items-center justify-between px-4 py-2.5 text-sm cursor-pointer transition-colors",
                  o.value === value ? "bg-[#1A2E22]/10 text-[#1A2E22] font-medium dark:text-white" : "text-slate-300 hover:bg-slate-800 dark:text-white"
                )}
              >
                {o.label}
                {o.value === value && <Check size={14} className="text-[#1A2E22] dark:text-white" />}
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

  // Ensure calendar updates view if external date changes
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
          "flex items-center gap-2.5 h-11 px-4 bg-white border border-slate-700/60 rounded-md cursor-pointer hover:border-slate-500 transition-colors shadow-sm whitespace-nowrap",
          open && "border-[#1A2E22]/50 ring-1 ring-[#1A2E22]/50"
        )}
      >
        <Calendar size={15} className={cn(open ? "text-[#1A2E22]" : "text-slate-500", 'dark:text-white')} />
        <span className={cn(date ? 'text-slate-200' : 'text-slate-500 font-medium', 'dark:text-white')}>
          {date ? format(parseISO(date), 'MMM dd, yyyy') : placeholder}
        </span>
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={(e) => { e.stopPropagation(); setOpen(false); }} />
          <div 
            className="absolute top-full right-0 mt-2 p-4 bg-white dark:bg-[var(--card)] border border-slate-700 shadow-2xl rounded-xl z-50 w-[280px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <button 
                onClick={() => setViewDate(subMonths(viewDate, 1))}
                className="p-1.5 hover:bg-slate-700 rounded-md text-slate-400 hover:text-slate-200 dark:text-white dark:hover:text-white transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="font-bold text-slate-200 dark:text-white text-sm">{format(viewDate, 'MMMM yyyy')}</div>
              <button 
                onClick={() => setViewDate(addMonths(viewDate, 1))}
                className="p-1.5 hover:bg-slate-700 rounded-md text-slate-400 hover:text-slate-200 dark:text-white dark:hover:text-white transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
            
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 dark:text-white uppercase mb-2">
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
                      isSelected ? "bg-[#1A2E22] text-white font-bold shadow-md shadow-[#1A2E22]/20" :
                      isCurrentMonth ? "text-slate-200 hover:bg-slate-700" : "text-slate-600 hover:bg-slate-800",
                      !isSelected && isToday && "border border-[#1A2E22]/50 text-[#1A2E22]",
                      "dark:text-white"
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
  const [searchQuery, setSearchQuery] = useState('');
  
  const [date1, setDate1] = useState<string>('');
  const [date2, setDate2] = useState<string>('');
  const [preset, setPreset] = useState<string>('today');
  
  const [visibleCount, setVisibleCount] = useState(50);

  // Generate extended logs safely on the client to avoid hydration mismatch on Dates
  const extendedLogs = useMemo(() => {
    return Array.from({ length: 150 }).map((_, i) => {
      const base = MOCK_SESSION_LOGS[i % MOCK_SESSION_LOGS.length];
      return {
        ...base,
        logId: `${base.logId}_${i}`,
        // Stagger by roughly 7 hours to span backwards across a month or two
        checkInTime: new Date(Date.now() - i * 1000 * 60 * 60 * 7).toISOString(),
      };
    });
  }, []);

  useEffect(() => {
    setMounted(true);
    // Initialize default filter to "today" safely on the client
    setDate1(format(new Date(), 'yyyy-MM-dd'));
  }, []);

  const applyPreset = (type: string) => {
    setPreset(type);
    const now = new Date();
    switch (type) {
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
      // Smart sorting regardless of which date is picked first
      startD = d1 < d2 ? d1 : d2;
      endD = d1 > d2 ? d1 : d2;
    } else if (d1) {
      startD = d1;
      endD = d1;
    } else if (d2) {
      startD = d2;
      endD = d2;
    }

    return extendedLogs.filter((log) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch = log.customerName.toLowerCase().includes(query) || log.phone.includes(query);

      let matchesDate = true;
      if (startD && endD) {
        const logDate = new Date(log.checkInTime);
        matchesDate = logDate >= startOfDay(startD) && logDate <= endOfDay(endD);
      }

      return matchesSearch && matchesDate;
    });
  }, [searchQuery, date1, date2, extendedLogs]);

  const displayedLogs = filteredLogs.slice(0, visibleCount);
  const hasMore = visibleCount < filteredLogs.length;

  if (!mounted) return null; // Avoid hydration mismatch

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">SESSION HISTORY</h1>
          <p className="text-sm text-slate-500 mt-0.5">Historical log of all past and current sessions</p>
        </div>
        <Button variant="outline" className="gap-2">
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
            className="pl-11 bg-white w-full border-slate-700/60 h-11 shadow-sm"
          />
        </div>
        
        <div className="flex flex-wrap lg:flex-nowrap gap-3 w-full lg:w-auto">
          <CustomSelect
            value={preset}
            onChange={applyPreset}
            placeholder="Timeframe..."
            options={[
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
      <div className="rounded-xl border border-slate-700/60 bg-white overflow-auto max-h-[calc(100vh-280px)] relative shadow-md">
        <table className="w-full text-sm relative">
          <thead className="sticky top-0 z-10 bg-white shadow-[inset_0_-1px_0_0_rgba(51,65,85,0.6)]">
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
          <div className="p-4 border-t border-slate-700/60 bg-white/80 flex justify-center sticky bottom-0 z-10 backdrop-blur-sm">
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
