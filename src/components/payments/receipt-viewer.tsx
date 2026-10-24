'use client';

import { ArchiveX, ExternalLink, FileWarning, Maximize2, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { TransformComponent, TransformWrapper, useControls } from 'react-zoom-pan-pinch';
import { IconButton, LinkButton } from '@/components/ui/button';
import { Notice, Skeleton } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import type { Schemas } from '@/lib/api/client';
import { dayTime } from '@/lib/format';
import { useReceiptUrl } from '@/lib/queries';
import { purgedAt } from '@/lib/storage-cleanup';
import { cn } from '@/lib/utils';

const PdfReceipt = dynamic(() => import('./pdf-receipt'), { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> });

type Receipt = Schemas['AdminReceiptMeta'];

function Toolbar({ onRotate, onFull, label }: { onRotate: () => void; onFull?: () => void; label: string }) {
  const { zoomIn, zoomOut } = useControls();
  return (
    <div className="flex items-center gap-1.5 border-t border-line bg-surface px-2.5 py-2">
      <IconButton icon={ZoomOut} label="Zoom out" outlined size="sm" onPress={() => zoomOut()} />
      <IconButton icon={ZoomIn} label="Zoom in" outlined size="sm" onPress={() => zoomIn()} />
      <IconButton icon={RotateCw} label="Rotate" outlined size="sm" onPress={onRotate} />
      {onFull ? <IconButton icon={Maximize2} label="Full screen" outlined size="sm" onPress={onFull} /> : null}
      <span className="ml-auto text-xs text-fg-3">{label}</span>
    </div>
  );
}

function Stage({ url, pdf, rotation, height, onPdfFail }: { url: string; pdf: boolean; rotation: number; height: number; onPdfFail: () => void }) {
  return (
    <TransformComponent wrapperStyle={{ width: '100%', height }} contentStyle={{ width: '100%', minHeight: height, justifyContent: 'center', alignItems: 'center' }}>
      {pdf ? (
        <div style={{ transform: `rotate(${rotation}deg)` }} className="py-3">
          <PdfReceipt url={url} width={Math.min(560, height * 0.7)} onFail={onPdfFail} />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL from private storage
        <img
          src={url}
          alt="Payment receipt"
          style={{ transform: `rotate(${rotation}deg)`, maxHeight: height - 24 }}
          className="max-w-full rounded-md object-contain shadow-lg transition-transform"
        />
      )}
    </TransformComponent>
  );
}

/** The real uploaded receipt (image or PDF), with zoom, rotate and full screen. Pinch also zooms. */
export function ReceiptViewer({ purchaseId, receipt, height = 360, className }: { purchaseId: string; receipt: Receipt | null; height?: number; className?: string }) {
  // A receipt deleted by the storage cleanup has no file to fetch.
  const deleted = purgedAt(receipt);
  const { data, isPending, isError, error, refetch } = useReceiptUrl(purchaseId, deleted ? null : (receipt?.id ?? null));
  const [rotation, setRotation] = useState(0);
  const [full, setFull] = useState(false);
  const [pdfFailed, setPdfFailed] = useState(false);

  if (!receipt) {
    return <Notice tone="warning" icon={FileWarning} title="No receipt uploaded yet" className={className} />;
  }
  if (deleted) {
    return (
      <Notice tone="neutral" icon={ArchiveX} title="Receipt deleted after 3 months" className={className}>
        The file was removed on {dayTime(deleted)} to save storage. The payment and review records are kept.
      </Notice>
    );
  }
  // The file itself is gone (e.g. saved by an old API version without the bytes): show the API's reason.
  if (isError && (error as unknown as { code?: string } | null)?.code === 'NOT_FOUND') {
    return (
      <Notice tone="warning" icon={FileWarning} title="This receipt file isn't available" className={className}>
        {(error as unknown as { message?: string }).message ?? 'Ask the customer to upload it again.'}
      </Notice>
    );
  }
  if (isError) {
    return (
      <Notice tone="danger" icon={FileWarning} title="Couldn't load the receipt" className={className} action={<LinkButton size="sm" onPress={() => refetch()}>Retry</LinkButton>}>
        The link may have expired. Retry to get a fresh one.
      </Notice>
    );
  }
  if (isPending || !data) return <Skeleton className={cn('w-full rounded-2xl', className)} />;

  const pdf = receipt.contentType === 'application/pdf';
  const label = `Version ${receipt.version}${pdf ? ' · PDF' : ''}`;
  const rotate = () => setRotation((r) => (r + 90) % 360);

  if (pdf && pdfFailed) {
    return (
      <Notice tone="neutral" icon={FileWarning} title="This PDF can't be shown here" className={className} action={<LinkButton size="sm" icon={ExternalLink} href={data.url} target="_blank">Open</LinkButton>}>
        Open it in a new tab to check it.
      </Notice>
    );
  }

  return (
    <>
      <div className={cn('overflow-hidden rounded-2xl border border-line bg-surface-2', className)}>
        <TransformWrapper minScale={1} maxScale={6} centerOnInit>
          <Stage url={data.url} pdf={pdf} rotation={rotation} height={height} onPdfFail={() => setPdfFailed(true)} />
          <Toolbar onRotate={rotate} onFull={() => setFull(true)} label={label} />
        </TransformWrapper>
      </div>
      <ResponsiveDialog isOpen={full} onOpenChange={setFull} title="Receipt" description={label} width={900}>
        <TransformWrapper minScale={1} maxScale={8} centerOnInit>
          <Stage url={data.url} pdf={pdf} rotation={rotation} height={720} onPdfFail={() => setPdfFailed(true)} />
          <Toolbar onRotate={rotate} label={label} />
        </TransformWrapper>
      </ResponsiveDialog>
    </>
  );
}
