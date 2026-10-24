'use client';

import { format } from 'date-fns';
import { HardDrive, Info, Trash2, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { actionsClass } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { Notice, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError } from '@/lib/actions';
import { fileSize, wat } from '@/lib/format';
import { MIN_DAYS, useCleanStorage, useCleanupPreview } from '@/lib/storage-cleanup';
import { SectionTitle } from './sections';

const date = (iso: string) => format(wat(iso), 'd MMM yyyy');

/** Extra: frees storage by deleting receipt files of passes that ended over 3 months ago. Not part of Save. */
export function StorageCleanup() {
  const preview = useCleanupPreview(MIN_DAYS);
  const clean = useCleanStorage();
  // One key per cleanup attempt, so pressing again after a dropped connection can't run it twice.
  const [attempt, setAttempt] = useState<string | null>(null);
  const p = preview.data;
  // Before the API update the route doesn't exist yet (404 / 501): say so instead of "failed".
  const code = (preview.error as unknown as { code?: string } | null)?.code;
  const missing = code === 'NOT_FOUND' || code === 'NOT_IMPLEMENTED';

  async function run() {
    if (!attempt) return;
    try {
      const r = await clean.mutateAsync({ olderThanDays: MIN_DAYS, reason: 'Storage cleanup from Settings', idempotencyKey: attempt });
      notifyDone(
        `Deleted ${r.deleted.toLocaleString()} receipt${r.deleted === 1 ? '' : 's'}`,
        // The API deletes in batches; `remaining` says how many old receipts are still left for another run.
        `${fileSize(r.bytes)} freed${r.remaining ? ` · ${r.remaining.toLocaleString()} more left, run it again` : ''}${r.failed ? ` · ${r.failed} couldn't be deleted, try again later` : ''}`,
      );
      setAttempt(null);
    } catch (e) {
      notifyError("Couldn't clean storage", e as never);
    }
  }

  return (
    <section className="space-y-4">
      <SectionTitle
        title={
          <>
            <HardDrive className="size-4 text-accent-fg" aria-hidden /> Receipt storage
          </>
        }
      >
        Receipts are kept while a pass is in use and for 3 months after it ends. Cleaning deletes the receipt files of passes that ended before then. Orders,
        payments and reviews stay.
      </SectionTitle>

      {preview.isPending ? (
        <Skeleton className="h-20 w-full rounded-2xl" />
      ) : missing ? (
        <Notice tone="neutral" icon={Info} title="Cleanup isn't available yet">
          It needs the API update that adds receipt cleanup (megatrons-api#17).
        </Notice>
      ) : preview.isError || !p ? (
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't check storage" action={<Button size="sm" onPress={() => preview.refetch()}>Retry</Button>}>
          Check your connection and try again.
        </Notice>
      ) : (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-4">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-display text-lg font-semibold">
              {p.receipts ? `${p.receipts.toLocaleString()} receipt${p.receipts === 1 ? '' : 's'} · ${fileSize(p.bytes)}` : 'Nothing to clean'}
            </p>
            <p className="text-[13px] text-fg-2">
              {p.receipts
                ? `From ${p.orders.toLocaleString()} order${p.orders === 1 ? '' : 's'} whose passes ended before ${date(p.cutoff)}.`
                : `No pass that ended before ${date(p.cutoff)} still has a receipt file.`}
            </p>
            {p.purgedSoFar ? (
              <p className="text-xs text-fg-3">
                Cleaned so far: {p.purgedSoFar.toLocaleString()} receipts · {fileSize(p.purgedBytesSoFar)}
              </p>
            ) : null}
          </div>
          <Button variant="danger-soft" icon={Trash2} isDisabled={!p.receipts} onPress={() => setAttempt(crypto.randomUUID())}>
            Clean storage…
          </Button>
        </div>
      )}

      <ResponsiveDialog
        isOpen={!!attempt && !!p}
        onOpenChange={(open) => !open && setAttempt(null)}
        title={p ? `Delete ${p.receipts.toLocaleString()} receipt file${p.receipts === 1 ? '' : 's'}?` : 'Clean storage'}
        width={500}
        footer={
          <div className={actionsClass}>
            <Button onPress={() => setAttempt(null)}>Cancel</Button>
            <Button variant="danger-solid" icon={Trash2} isPending={clean.isPending} onPress={run}>
              Delete {fileSize(p?.bytes ?? 0)}
            </Button>
          </div>
        }
      >
        {p ? (
          <p className="px-6 py-5 text-sm text-fg-2">
            These are receipts for passes that ended before {date(p.cutoff)}. The files can&apos;t be recovered. Order, payment and review records stay, and
            staff will see &ldquo;Receipt deleted after 3 months&rdquo; instead of the image.
          </p>
        ) : null}
      </ResponsiveDialog>
    </section>
  );
}
