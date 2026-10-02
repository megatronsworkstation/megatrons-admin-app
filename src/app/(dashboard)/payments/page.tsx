'use client';

import React, { useState } from 'react';
import { CreditCard, Eye, Check, X, Filter } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ReceiptApprovalModal } from '@/components/payments/ReceiptApprovalModal';
import { MOCK_PAYMENT_RECORDS } from '@/lib/mock-data';
import type { PaymentRecord, PaymentStatus } from '@/types/admin';
import { formatKoboToNaira } from '@/lib/utils';
import { format } from 'date-fns';

const STATUS_BADGE: Record<PaymentStatus, React.ReactNode> = {
  pending: <Badge variant="warning">Pending</Badge>,
  successful: <Badge variant="success">Verified</Badge>,
  failed: <Badge variant="danger">Rejected</Badge>,
};

export default function PaymentsPage() {
  const [payments, setPayments] = useState<PaymentRecord[]>(MOCK_PAYMENT_RECORDS);
  const [selectedPayment, setSelectedPayment] = useState<PaymentRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');

  const filtered = statusFilter === 'all' ? payments : payments.filter((p) => p.status === statusFilter);
  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const dailyTotal = payments.filter((p) => p.status === 'successful').reduce((sum, p) => sum + p.amountKobo, 0);

  const handleApprove = (id: string) => {
    setPayments((prev) => prev.map((p) => p.transactionId === id ? { ...p, status: 'successful' as const } : p));
  };

  const handleReject = (id: string) => {
    setPayments((prev) => prev.map((p) => p.transactionId === id ? { ...p, status: 'failed' as const } : p));
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Payments</h1>
          <p className="text-sm text-slate-500 mt-0.5">Verify bank transfers and manage transactions</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs text-slate-500">Verified Today</p>
            <p className="text-lg font-bold text-green-400">{formatKoboToNaira(dailyTotal)}</p>
          </div>
        </div>
      </div>

      {/* Pending queue */}
      {pendingPayments.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <h2 className="text-sm font-semibold text-slate-300">Awaiting Verification</h2>
            <Badge variant="warning">{pendingPayments.length}</Badge>
          </div>
          <div className="space-y-2">
            {pendingPayments.map((payment) => (
              <div
                key={payment.transactionId}
                className="flex items-center justify-between p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <CreditCard size={18} className="text-amber-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-200">{payment.customerName}</p>
                    <p className="text-xs text-slate-500">
                      {payment.planName} · {payment.reference} ·{' '}
                      {format(new Date(payment.submittedAt), 'HH:mm')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-orange-400 font-bold text-lg">
                    {formatKoboToNaira(payment.amountKobo)}
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelectedPayment(payment)}>
                      <Eye size={12} /> Review
                    </Button>
                    <Button size="sm" variant="success" onClick={() => handleApprove(payment.transactionId)}>
                      <Check size={12} /> Verify
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleReject(payment.transactionId)}>
                      <X size={12} /> Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex items-center gap-2 mb-4">
        <Filter size={14} className="text-slate-500" />
        {(['all', 'pending', 'successful', 'failed'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
              statusFilter === f
                ? 'bg-orange-500 text-white'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Full transaction table */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60">
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Customer</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Plan</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Method</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Reference</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Amount</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Date</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Status</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((payment, i) => (
              <tr
                key={payment.transactionId}
                className={`border-b border-slate-800/60 last:border-0 hover:bg-slate-800/20 transition-colors ${
                  i % 2 === 0 ? '' : 'bg-slate-900/20'
                }`}
              >
                <td className="px-4 py-3 font-medium text-slate-200">{payment.customerName}</td>
                <td className="px-4 py-3 text-slate-400">{payment.planName}</td>
                <td className="px-4 py-3">
                  <span className="text-xs capitalize text-slate-400">
                    {payment.paymentMethod.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{payment.reference}</td>
                <td className="px-4 py-3 font-semibold text-slate-100">{formatKoboToNaira(payment.amountKobo)}</td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {format(new Date(payment.submittedAt), 'dd MMM, HH:mm')}
                </td>
                <td className="px-4 py-3">{STATUS_BADGE[payment.status]}</td>
                <td className="px-4 py-3">
                  {payment.status === 'pending' && payment.receiptImageUrl && (
                    <Button size="sm" variant="ghost" onClick={() => setSelectedPayment(payment)}>
                      <Eye size={12} /> View
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-slate-500 text-sm">No transactions found</div>
        )}
      </div>

      <ReceiptApprovalModal
        payment={selectedPayment}
        onClose={() => setSelectedPayment(null)}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </>
  );
}
