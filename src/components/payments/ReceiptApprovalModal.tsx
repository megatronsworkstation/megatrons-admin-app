'use client';

import React, { useState } from 'react';
import { Check, X, ZoomIn, Building2, CheckCircle2, FileText, Image as ImageIcon, Copy } from 'lucide-react';
import { Dialog, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatKoboToNaira, cn } from '@/lib/utils';
import { format } from 'date-fns';

interface ReceiptApprovalModalProps {
  payment: any;
  onClose: () => void;
  onApprove: (transactionId: string) => void;
  onReject: (transactionId: string) => void;
}

export function ReceiptApprovalModal({ payment, onClose, onApprove, onReject }: ReceiptApprovalModalProps) {
  const [loading, setLoading] = useState<'approve' | 'reject' | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [viewMode, setViewMode] = useState<'slip' | 'image'>('slip');
  const [copied, setCopied] = useState(false);

  if (!payment) return null;

  const handleAction = async (action: 'approve' | 'reject') => {
    setLoading(action);
    const id = payment.id || payment.transactionId;
    if (action === 'approve') onApprove(id);
    else onReject(id);
    setLoading(null);
    onClose();
  };

  const ref = payment.paymentReference || payment.reference || 'N/A';
  const customerName = payment.customer?.name || payment.customerName || payment.customer?.email || 'Unknown Customer';
  const customerEmail = payment.customer?.email || '';
  const customerPhone = payment.customer?.phone || '';
  const customerId = payment.userId || payment.customer?.id || 'Unknown';
  const amount = payment.expectedAmountKobo ?? payment.amountKobo ?? 0;
  const planName = payment.plan?.title || payment.planName || 'Plan';
  const submittedDate = payment.submittedAt || payment.createdAt;
  const method = payment.paymentMethod || payment.paymentInstructions?.provider || 'bank_transfer';
  const pi = payment.paymentInstructions || {};
  const bankName = pi.bankName || 'Guarantee Trust Bank';
  const accountName = pi.accountName || 'Megatron Workstation';
  const accountNumber = pi.accountNumber || '0123456789';

  const receiptUrl = payment.receiptImageUrl || payment.receiptUrl || `https://placehold.co/600x800/101726/f97316?text=Bank+Transfer+Receipt%0A${encodeURIComponent(ref)}%0A${encodeURIComponent(Math.round(amount / 100).toLocaleString())}+NGN`;

  const handleCopyRef = () => {
    navigator.clipboard.writeText(ref);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={!!payment} onClose={onClose} className="w-full max-w-3xl">
      <DialogHeader>
        <div className="flex items-center justify-between pr-8">
          <div>
            <DialogTitle>Payment Verification</DialogTitle>
            <p className="text-xs text-slate-500 mt-0.5">Reference: <span className="font-mono text-orange-400 font-semibold">{ref}</span></p>
          </div>
          <Badge variant="warning">Pending Review</Badge>
        </div>
      </DialogHeader>

      <DialogBody className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left Column: Customer and Purchase Information */}
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-800/40 border border-slate-700/60">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-2 font-semibold">Customer Details</p>
            <p className="text-base font-semibold text-slate-100">{customerName}</p>
            {customerEmail && <p className="text-xs text-slate-400 mt-0.5">{customerEmail}</p>}
            {customerPhone && <p className="text-xs text-slate-400 mt-0.5">{customerPhone}</p>}
            <p className="text-[11px] text-slate-500 font-mono mt-2">ID: {customerId}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/60">
              <p className="text-xs text-slate-500">Amount Due</p>
              <p className="text-lg font-bold text-orange-400 mt-0.5">
                {formatKoboToNaira(amount)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/60">
              <p className="text-xs text-slate-500">Selected Plan</p>
              <p className="text-sm font-semibold text-slate-200 mt-0.5 line-clamp-1">{planName}</p>
            </div>
          </div>

          {payment.purchases && payment.purchases.length > 1 && (
            <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/60 max-h-36 overflow-y-auto">
              <p className="text-xs text-slate-500 mb-1.5 font-semibold">Passes in Order ({payment.purchases.length})</p>
              <div className="space-y-1.5">
                {payment.purchases.map((item: any, idx: number) => (
                  <div key={item.id || idx} className="flex justify-between items-center text-xs text-slate-300">
                    <span className="font-medium text-slate-200">{item.plan?.title || 'Pass'}</span>
                    <span className="text-slate-400 font-mono">{formatKoboToNaira(item.amountKobo || item.expectedAmountKobo)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/60">
            <p className="text-xs text-slate-500 mb-1">Date Submitted</p>
            <p className="text-sm text-slate-300">
              {submittedDate ? format(new Date(submittedDate), "dd MMM yyyy 'at' hh:mm a") : 'Pending'}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-slate-800/40 border border-slate-700/60">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-500">Narration / Reference</p>
              <button
                onClick={handleCopyRef}
                className="text-xs text-orange-400 hover:text-orange-300 flex items-center gap-1"
                title="Copy reference"
              >
                <Copy size={11} /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-sm font-mono text-slate-200 mt-1 font-semibold">{ref}</p>
          </div>
        </div>

        {/* Right Column: Receipt Evidence Showcase */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1 bg-slate-800/80 p-0.5 rounded-lg border border-slate-700">
              <button
                onClick={() => setViewMode('slip')}
                className={cn(
                  'px-2.5 py-1 text-xs rounded-md transition-colors flex items-center gap-1.5 font-medium',
                  viewMode === 'slip' ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                <FileText size={12} /> Digital Slip
              </button>
              <button
                onClick={() => setViewMode('image')}
                className={cn(
                  'px-2.5 py-1 text-xs rounded-md transition-colors flex items-center gap-1.5 font-medium',
                  viewMode === 'image' ? 'bg-orange-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                <ImageIcon size={12} /> Image Preview
              </button>
            </div>
            <button
              onClick={() => setZoomed(!zoomed)}
              className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 transition-colors px-2 py-1 rounded bg-slate-800 border border-slate-700"
            >
              <ZoomIn size={12} />
              {zoomed ? 'Compact' : 'Expand'}
            </button>
          </div>

          {/* Mode 1: Digital Banking Transfer Slip */}
          {viewMode === 'slip' ? (
            <div className={cn(
              'rounded-xl border border-slate-700/80 bg-[#141824] p-4 text-xs transition-all overflow-auto shadow-inner',
              zoomed ? 'min-h-[380px]' : 'h-72'
            )}>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold">
                    <Building2 size={13} />
                  </div>
                  <div>
                    <p className="font-bold text-slate-200 text-xs">{bankName}</p>
                    <p className="text-[10px] text-slate-500">Transaction Advice / E-Receipt</p>
                  </div>
                </div>
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium text-[11px]">
                  <CheckCircle2 size={11} /> Successful
                </div>
              </div>

              <div className="my-3 text-center py-2 bg-slate-800/30 rounded-lg border border-slate-800">
                <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-0.5">Transfer Amount</p>
                <p className="text-xl font-extrabold text-slate-100">{formatKoboToNaira(amount)}</p>
              </div>

              <div className="space-y-2 py-1 border-b border-slate-800/80">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Beneficiary:</span>
                  <span className="font-semibold text-slate-200 text-right">{accountName}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Account Number:</span>
                  <span className="font-mono text-slate-300 text-right">{accountNumber}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Payer / Customer:</span>
                  <span className="text-slate-200 text-right">{customerName}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Narration / Reference:</span>
                  <span className="font-mono text-orange-400 text-right font-medium">{ref}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Payment Channel:</span>
                  <span className="text-slate-300 text-right capitalize">{String(method).replace('_', ' ')}</span>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between text-[10px] text-slate-500">
                <span>Demo Receipt Preview</span>
                <span className="font-mono">{ref}</span>
              </div>
            </div>
          ) : (
            /* Mode 2: Placeholder Receipt Image */
            <div className={cn(
              'rounded-xl overflow-hidden border border-slate-700 bg-slate-900 transition-all flex flex-col',
              zoomed ? 'h-[380px]' : 'h-72'
            )}>
              <img
                src={receiptUrl}
                alt="Payment Receipt Evidence"
                className="w-full h-full object-contain bg-slate-950"
              />
            </div>
          )}
        </div>
      </DialogBody>

      <DialogFooter className="border-t border-slate-800 pt-3">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button
          variant="danger"
          loading={loading === 'reject'}
          onClick={() => handleAction('reject')}
        >
          <X size={14} /> Reject Payment
        </Button>
        <Button
          variant="success"
          loading={loading === 'approve'}
          onClick={() => handleAction('approve')}
        >
          <Check size={14} /> Verify & Approve
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
