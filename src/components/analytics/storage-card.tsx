'use client';

import { ArrowRight, HardDrive } from 'lucide-react';
import { LinkButton } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { fileSize } from '@/lib/format';
import { useStorageUsage } from '@/lib/storage-cleanup';
import { cn } from '@/lib/utils';
import { ReportCard } from './charts';

/** Extra: receipt storage against the plan's limit (Supabase Free is 1 GB), with a way to free space. */
export function StorageCard() {
  const usage = useStorageUsage();
  const u = usage.data;
  const code = (usage.error as unknown as { code?: string } | null)?.code;
  const used = u ? (u.totalBytes ?? u.receiptsBytes) : 0;
  const pct = u?.limitBytes ? Math.min(100, (used / u.limitBytes) * 100) : null;
  const tone = pct == null ? 'bg-accent' : pct >= 90 ? 'bg-danger' : pct >= 75 ? 'bg-warning' : 'bg-accent';

  return (
    <ReportCard
      title="Receipt storage"
      right={
        <LinkButton size="sm" variant="ghost" href="/settings?tab=policies" icon={ArrowRight}>
          Clean storage
        </LinkButton>
      }
    >
      {usage.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : !u ? (
        <p className="py-4 text-center text-sm text-fg-3">
          {code === 'NOT_FOUND' || code === 'NOT_IMPLEMENTED' ? 'Storage figures need the API update (megatrons-api#17).' : "Couldn't load storage figures."}
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <HardDrive className="size-4 self-center text-fg-3" aria-hidden />
            <p className="font-display text-2xl font-semibold tracking-tight">{fileSize(used)}</p>
            <p className="text-sm text-fg-2">{u.limitBytes ? `of ${fileSize(u.limitBytes)}${pct != null ? ` · ${Math.round(pct)}% used` : ''}` : 'used'}</p>
          </div>
          {u.limitBytes ? (
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-surface-3"
              role="progressbar"
              aria-label="Storage used"
              aria-valuenow={Math.round(pct ?? 0)}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className={cn('h-full rounded-full transition-[width]', tone)} style={{ width: `${Math.max(pct ?? 0, used ? 1 : 0)}%` }} />
            </div>
          ) : null}
          <p className="text-xs text-fg-3">
            {u.receiptsCount.toLocaleString()} receipts · {fileSize(u.receiptsBytes)}
            {u.totalBytes != null && u.totalBytes !== u.receiptsBytes ? ` · ${fileSize(u.totalBytes - u.receiptsBytes)} other files` : ''}
            {u.driver === 'supabase' ? ' · Supabase Storage' : ' · S3'}
            {pct != null && pct >= 75 ? ' · Cleaning old receipts in Settings frees space.' : ''}
          </p>
        </div>
      )}
    </ReportCard>
  );
}
