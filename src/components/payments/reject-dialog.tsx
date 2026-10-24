'use client';

import { CircleX, Mail } from 'lucide-react';
import { useState } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { firstName, naira } from '@/lib/format';
import type { Order } from '@/lib/queries';
import { cn } from '@/lib/utils';

export const REJECT_REASONS = [
  'Amount is less than the order',
  "Money hasn't arrived after 24 hours",
  'Paid to the wrong account',
  'Receipt is unreadable',
  'Receipt already used for another order',
  'Other',
] as const;

/** Pick a reason the customer will read. The caller sends it after a short undo window. */
export function RejectDialog({ order, isOpen, onOpenChange, onConfirm }: { order: Order; isOpen: boolean; onOpenChange: (open: boolean) => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState<string>(REJECT_REASONS[0]);
  const [detail, setDetail] = useState('');
  const name = firstName(order.customer.name);
  const text = [reason === 'Other' ? '' : reason, detail.trim()].filter(Boolean).join('. ');
  const passes = order.purchases.length;

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Reject ${name}'s payment?`}
      description={`Order ${order.reference} · ${naira(order.totalKobo)}${passes > 1 ? ` · all ${passes} passes are rejected` : ''}`}
      width={600}
      footer={
        <div className="flex items-center gap-2.5">
          <p className="hidden flex-1 text-xs text-fg-3 sm:block">You&apos;ll have 5 seconds to undo.</p>
          <Button onPress={() => onOpenChange(false)} className="max-sm:flex-1">
            Cancel
          </Button>
          <Button
            variant="danger-solid"
            icon={CircleX}
            isDisabled={!text}
            className="max-sm:flex-1"
            onPress={() => {
              onConfirm(text);
              onOpenChange(false);
            }}
          >
            Reject & email {name}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 py-5">
        <RadioGroup value={reason} onChange={setReason} aria-label="Why?" className="grid gap-2 sm:grid-cols-2">
          {REJECT_REASONS.map((r) => (
            <Radio
              key={r}
              value={r}
              className={cn(
                'flex min-h-11 cursor-default items-center gap-2.5 rounded-xl border px-3 py-2 text-[13px] font-medium outline-none transition-colors touch:min-h-12',
                'border-line bg-surface-2 text-fg-2 data-hovered:border-line-strong data-focus-visible:ring-2 data-focus-visible:ring-accent',
                'data-selected:border-danger data-selected:bg-danger-soft data-selected:font-semibold data-selected:text-fg',
              )}
            >
              {({ isSelected }) => (
                <>
                  <span className={cn('size-[18px] shrink-0 rounded-full border', isSelected ? 'border-[5px] border-danger' : 'border-line-strong')} />
                  {r}
                </>
              )}
            </Radio>
          ))}
        </RadioGroup>
        <TextField
          label={reason === 'Other' ? 'Reason' : 'Add detail (optional)'}
          value={detail}
          onChange={setDetail}
          placeholder={reason === REJECT_REASONS[0] ? `e.g. We received ₦35,000. The order total is ${naira(order.totalKobo)}.` : ''}
          isRequired={reason === 'Other'}
        />
        <div className="rounded-xl border border-line bg-surface-2 p-3.5">
          <p className="flex items-center gap-2 text-xs font-semibold text-fg-3">
            <Mail className="size-3.5" aria-hidden /> Reason {name} will be sent
          </p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-fg-2">{text || 'Add a reason.'}</p>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
