'use client';

import React, { useState } from 'react';
import { Check, X, ZoomIn, ExternalLink } from 'lucide-react';
import { Dialog, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { PaymentRecord } from '@/types/admin';
import { formatKoboToNaira } from '@/lib/utils';
import { format } from 'date-fns';

interface ReceiptApprovalModalProps {
  payment: PaymentRecord | null;
  onClose: () => void;
  onApprove: (transactionId: string) => void;
  onReject: (transactionId: string) => void;
}

export function ReceiptApprovalModal({ payment, onClose, onApprove, onReject }: ReceiptApprovalModalProps) {
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null);
  const [zoomed, setZoomed] = useState(false);

  if (!payment) return null;

  const handleAction = async (action: 'approve' | 'reject') => {
    setLoading(action);
    await new Promise((r) => setTimeout(r, 900));
    if (action === 'approve') onApprove(payment.transactionId);
    else onReject(payment.transactionId);
    setLoading(null);
    onClose();
  };

  return (
    <Dialog open={!!payment} onClose={onClose} className="w-full max-w-2xl">
      <DialogHeader>
        <div className="flex items-center justify-between pr-8">
          <div>
            <DialogTitle>Payment Verification</DialogTitle>
            <p className="text-xs text-slate-500 mt-0.5">Ref: {payment.reference}</p>
          </div>
          <Badge variant="warning">Pending Review</Badge>
        </div>
      </DialogHeader>

      <DialogBody className="grid grid-cols-2 gap-6">
        {/* Customer details */}
        <div className="space-y-4">
          <div>
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">Customer</p>
            <p className="text-base font-semibold text-slate-100">{payment.customerName}</p>
            <p className="text-sm text-slate-400 mt-1">ID: {payment.userId}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
              <p className="text-xs text-slate-500">Amount</p>
              <p className="text-lg font-bold text-orange-400 mt-0.5">
                {formatKoboToNaira(payment.amountKobo)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
              <p className="text-xs text-slate-500">Plan</p>
              <p className="text-sm font-semibold text-slate-200 mt-0.5">{payment.planName}</p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
            <p className="text-xs text-slate-500 mb-1">Submitted</p>
            <p className="text-sm text-slate-300">
              {format(new Date(payment.submittedAt), "dd MMM yyyy 'at' HH:mm")}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
            <p className="text-xs text-slate-500 mb-1">Payment Method</p>
            <p className="text-sm text-slate-300 capitalize">{payment.paymentMethod.replace('_', ' ')}</p>
          </div>
        </div>

        {/* Receipt image */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 uppercase tracking-wider">Transfer Receipt</p>
            <button
              onClick={() => setZoomed(!zoomed)}
              className="text-xs text-slate-500 hover:text-slate-200 flex items-center gap-1 transition-colors"
            >
              <ZoomIn size={12} />
              {zoomed ? 'Normal' : 'Zoom'}
            </button>
          </div>
          {payment.receiptImageUrl ? (
            <div className={`rounded-lg overflow-hidden border border-slate-700 ${zoomed ? 'h-80' : 'h-52'} transition-all`}>
              <img
                src={payment.receiptImageUrl}
                alt="Payment Receipt"
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="h-52 rounded-lg border border-dashed border-slate-700 flex items-center justify-center text-slate-500 text-sm">
              No receipt image uploaded
            </div>
          )}
        </div>
      </DialogBody>

      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button
          variant="danger"
          loading={loading === 'reject'}
          onClick={() => handleAction('reject')}
        >
          <X size={14} /> Reject
        </Button>
        <Button
          variant="success"
          loading={loading === 'approve'}
          onClick={() => handleAction('approve')}
        >
          <Check size={14} /> Verify & Activate
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
