'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, 
  subDays, subWeeks, subMonths, parseISO, eachDayOfInterval, isSameMonth, isSameDay, addMonths 
} from 'date-fns';
import { Search, Calendar, ChevronDown, ChevronLeft, ChevronRight, Eye, Check, X, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ReceiptApprovalModal } from '@/components/payments/ReceiptApprovalModal';
import { formatKoboToNaira, cn } from '@/lib/utils';
import { fetchApi } from '@/lib/api';
import { useAdminEventListener } from '@/context/AdminRealtimeContext';


const STATUS_BADGE: Record<string, React.ReactNode> = {
  PENDING_VERIFICATION: <Badge variant="warning">Pending Review</Badge>,
  VERIFIED: <Badge variant="success">Verified</Badge>,
  REJECTED: <Badge variant="danger">Rejected</Badge>,
  AWAITING_RECEIPT: <Badge variant="muted">Awaiting Receipt</Badge>,
};

// --- CUSTOM COMPONENTS MATCHING SESSIONS PAGE ---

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
          <div className="absolute top-full right-0 lg:left-0 mt-1 w-[220px] bg-[#1e2433] border border-slate-700/60 rounded-md shadow-xl z-50 overflow-hidden py-1">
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

// --- MAIN PAYMENTS PAGE ---

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Filters matching sessions page style
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [preset, setPreset] = useState<string>('all-time');
  const [date1, setDate1] = useState<string>('');
  const [date2, setDate2] = useState<string>('');

  const loadPurchases = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetchApi<{ items: any[] }>('/admin/purchases');
      setPayments(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadPurchases();
  }, []);

  // When a customer submits a receipt or checks out, update staff table in real-time
  useAdminEventListener('PURCHASE_SUBMITTED', () => {
    loadPurchases(true);
  });

  useAdminEventListener('RECEIPT_REPLACED', () => {
    loadPurchases(true);
  });

  useAdminEventListener('PURCHASE_VERIFIED', (event) => {
    setPayments((prev) =>
      prev.map((p) =>
        p.id === event.purchaseId || p.paymentReference === event.paymentReference
          ? { ...p, status: 'VERIFIED' }
          : p,
      ),
    );
  });

  useAdminEventListener('PURCHASE_REJECTED', (event) => {
    setPayments((prev) =>
      prev.map((p) =>
        p.id === event.purchaseId || p.paymentReference === event.paymentReference
          ? { ...p, status: 'REJECTED' }
          : p,
      ),
    );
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

  const filteredPayments = useMemo(() => {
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

    const query = searchQuery.trim().toLowerCase();

    return payments.filter((p) => {
      // 1. Search filter
      const customerName = (p.customer?.name || '').toLowerCase();
      const customerEmail = (p.customer?.email || '').toLowerCase();
      const customerPhone = (p.customer?.phone || '').toLowerCase();
      const ref = (p.paymentReference || '').toLowerCase();
      const planTitle = (p.plan?.title || '').toLowerCase();

      const matchesSearch = !query || 
        customerName.includes(query) || 
        customerEmail.includes(query) || 
        customerPhone.includes(query) || 
        ref.includes(query) ||
        planTitle.includes(query);

      // 2. Status filter
      const matchesStatus = statusFilter === 'all' || p.status === statusFilter;

      // 3. Date filter
      let matchesDate = true;
      if (startD && endD) {
        const rawDate = p.submittedAt || p.createdAt;
        if (rawDate) {
          const itemDate = new Date(rawDate);
          matchesDate = itemDate >= startOfDay(startD) && itemDate <= endOfDay(endD);
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [payments, searchQuery, statusFilter, date1, date2]);

  const handleApprove = async (id: string) => {
    try {
      await fetchApi(`/admin/purchases/${id}/verify`, { 
        method: 'POST', 
        body: JSON.stringify({ verifiedPaymentReference: 'admin-verified' }) 
      });
      setPayments((prev) => prev.map((p) => p.id === id ? { ...p, status: 'VERIFIED' } : p));
      setSelectedPayment(null);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to verify');
    }
  };

  const handleReject = async (id: string) => {
    try {
      await fetchApi(`/admin/purchases/${id}/reject`, { 
        method: 'POST', 
        body: JSON.stringify({ reason: 'Invalid receipt' }) 
      });
      setPayments((prev) => prev.map((p) => p.id === id ? { ...p, status: 'REJECTED' } : p));
      setSelectedPayment(null);
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to reject');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setPreset('all-time');
    setDate1('');
    setDate2('');
  };

  const hasActiveFilters = searchQuery || statusFilter !== 'all' || date1 || date2 || preset !== 'all-time';

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Payments</h1>
          <p className="text-sm text-slate-500 mt-0.5">Search and verify customer payments and transfers</p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => loadPurchases(false)} 
          disabled={loading}
          className="gap-2 border-slate-700/60 bg-[#1a1f2e] text-slate-300 hover:text-white"
        >

          <RefreshCw size={14} className={cn(loading && "animate-spin")} /> Refresh
        </Button>
      </div>

      {/* Row: Search, Status, Preset Timeframe, and Custom Date Pills */}
      <div className="flex flex-col lg:flex-row items-center gap-3 mb-6">
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input
            placeholder="Search by customer name, email, or transfer ref..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-11 bg-[#1a1f2e] w-full border-slate-700/60 h-11 shadow-sm text-slate-200 placeholder:text-slate-500"
          />
        </div>
        
        <div className="flex flex-wrap lg:flex-nowrap gap-3 w-full lg:w-auto">
          {/* Status Dropdown */}
          <CustomSelect
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="Status..."
            options={[
              { label: 'All Statuses', value: 'all' },
              { label: 'Pending Review', value: 'PENDING_VERIFICATION' },
              { label: 'Verified', value: 'VERIFIED' },
              { label: 'Rejected', value: 'REJECTED' },
              { label: 'Awaiting Receipt', value: 'AWAITING_RECEIPT' },
            ]}
            className="w-full lg:w-44"
          />

          {/* Timeframe Preset Dropdown */}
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
              { label: 'Last Month', value: 'last-month' },
            ]}
            className="w-full lg:w-40"
          />
          
          {/* From Date Pill */}
          <DatePickerPill 
            date={date1} 
            onChange={(val: string) => { setDate1(val); setPreset(''); }} 
            placeholder="From Date" 
          />
          
          {/* To Date Pill */}
          <DatePickerPill 
            date={date2} 
            onChange={(val: string) => { setDate2(val); setPreset(''); }} 
            placeholder="To Date" 
          />

          {/* Clear Filters Button if any are active */}
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-11 px-3 text-slate-400 hover:text-slate-200"
              title="Reset all filters"
            >
              <X size={16} />
            </Button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-auto shadow-md">
        <table className="w-full text-sm">
          <thead className="bg-[#1a1f2e] border-b border-slate-700/60 sticky top-0 z-10">
            <tr>
              <th className="text-left px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Date</th>
              <th className="text-left px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Customer</th>
              <th className="text-left px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Reference</th>
              <th className="text-left px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Plan</th>
              <th className="text-left px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Amount</th>
              <th className="text-left px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Status</th>
              <th className="text-right px-5 py-3.5 text-xs text-slate-500 font-semibold uppercase tracking-wider">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-16 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <RefreshCw size={20} className="animate-spin text-orange-400" />
                    <p className="text-sm">Loading payments...</p>
                  </div>
                </td>
              </tr>
            ) : filteredPayments.map((payment) => (
              <tr key={payment.id} className="border-b border-slate-700/40 last:border-0 hover:bg-slate-800/30 transition-colors">
                <td className="px-5 py-4 text-slate-300 whitespace-nowrap">
                  {format(new Date(payment.submittedAt || payment.createdAt), 'MMM d, yyyy h:mm a')}
                </td>
                <td className="px-5 py-4">
                  <p className="font-semibold text-slate-200">{payment.customer?.name || 'Unknown Customer'}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{payment.customer?.email || payment.userId}</p>
                </td>
                <td className="px-5 py-4">
                  <span className="font-mono text-xs text-slate-400 bg-slate-800/70 px-2 py-1 rounded border border-slate-700/50">
                    {payment.paymentReference || 'N/A'}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <Badge variant="outline" className="text-slate-300 border-slate-700 font-normal">
                    {payment.plan?.title || 'Standard Plan'}
                  </Badge>
                </td>
                <td className="px-5 py-4 font-bold text-slate-100 whitespace-nowrap">
                  {formatKoboToNaira(payment.expectedAmountKobo)}
                </td>
                <td className="px-5 py-4 whitespace-nowrap">
                  {STATUS_BADGE[payment.status] || <Badge>{payment.status}</Badge>}
                </td>
                <td className="px-5 py-4 text-right whitespace-nowrap">
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="h-8 gap-1.5 text-slate-300 hover:text-white hover:bg-slate-800" 
                    onClick={() => setSelectedPayment(payment)}
                  >
                    <Eye size={14} /> Review
                  </Button>
                </td>
              </tr>
            ))}
            {!loading && filteredPayments.length === 0 && (
              <tr>
                <td colSpan={7} className="px-5 py-16 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <p className="text-base font-medium text-slate-400">No payments found</p>
                    <p className="text-xs text-slate-600 max-w-sm">
                      {hasActiveFilters 
                        ? 'Try adjusting your search query, status, or date range to see results.' 
                        : 'No payments have been recorded in the system yet.'}
                    </p>
                    {hasActiveFilters && (
                      <Button variant="outline" size="sm" onClick={resetFilters} className="mt-3 text-xs border-slate-700">
                        Clear all filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Review Modal */}
      <ReceiptApprovalModal
        onClose={() => setSelectedPayment(null)}
        payment={selectedPayment}
        onApprove={(id) => handleApprove(id || selectedPayment?.id)}
        onReject={(id) => handleReject(id || selectedPayment?.id)}
      />
    </>
  );
}
