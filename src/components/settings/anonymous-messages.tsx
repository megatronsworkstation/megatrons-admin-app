'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { Check, Copy, Download, Link2, MessageSquareText, RefreshCw, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { notifyDone, notifyError } from '@/lib/actions';
import { copyAnonymousCardImage, downloadAnonymousCardImage } from './anonymous-share-image';
import { SectionTitle } from './sections';

type AnonymousPart = {
  id: string;
  partNumber: number;
  message: string;
  createdAt: string;
};

type AnonymousThread = {
  threadId: string;
  partCount: number;
  createdAt: string;
  lastMessageAt: string;
  parts: AnonymousPart[];
};

type AnonymousPage = {
  items: AnonymousThread[];
  nextCursor: string | null;
};

async function fetchAnonymousThreads(cursor?: string | null): Promise<AnonymousPage> {
  const params = new URLSearchParams({ limit: '20' });
  if (cursor) params.set('cursor', cursor);
  const res = await fetch(`/api/v1/admin/anonymous?${params.toString()}`, {
    credentials: 'include',
  });
  if (!res.ok) {
    let message = `Couldn't load anonymous messages (${res.status}).`;
    try {
      const body = (await res.json()) as { message?: string };
      if (body?.message) message = body.message;
    } catch {
      // Ignore parse errors
    }
    throw new Error(message);
  }
  return (await res.json()) as AnonymousPage;
}

function formatTimestamp(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-NG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function AnonymousMessages() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyCopyId, setBusyCopyId] = useState<string | null>(null);
  const [busyDownloadId, setBusyDownloadId] = useState<string | null>(null);

  const query = useInfiniteQuery({
    queryKey: ['admin-anonymous-messages'],
    queryFn: ({ pageParam }) => fetchAnonymousThreads(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  const threads = query.data?.pages.flatMap((p) => p.items) ?? [];

  async function handleCopy(thread: AnonymousThread) {
    setBusyCopyId(thread.threadId);
    try {
      await copyAnonymousCardImage(thread);
      setCopiedId(thread.threadId);
      notifyDone('Image copied', 'Ready to paste and share.');
      window.setTimeout(() => {
        setCopiedId((current) => (current === thread.threadId ? null : current));
      }, 2000);
    } catch (err) {
      notifyError("Couldn't copy image", err as never);
    } finally {
      setBusyCopyId(null);
    }
  }

  async function handleDownload(thread: AnonymousThread) {
    setBusyDownloadId(thread.threadId);
    try {
      await downloadAnonymousCardImage(thread);
      notifyDone('Image downloaded', 'Saved as a PNG ready to share.');
    } catch (err) {
      notifyError("Couldn't download image", err as never);
    } finally {
      setBusyDownloadId(null);
    }
  }

  return (
    <section className="space-y-5 pb-28 md:pb-0">
      <SectionTitle
        title="Anonymous messages"
        right={
          <Button
            variant="secondary"
            icon={RefreshCw}
            onPress={() => void query.refetch()}
            isPending={query.isFetching && !query.isFetchingNextPage}
          >
            Refresh
          </Button>
        }
      >
        Questions, suggestions, and feedback submitted via /anonymous.
      </SectionTitle>

      {query.isPending ? (
        <SkeletonRows rows={3} />
      ) : query.isError ? (
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't load messages">
          {query.error instanceof Error ? query.error.message : 'Check your connection and try again.'}
        </Notice>
      ) : threads.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="No anonymous messages yet">
          Submissions sent from /anonymous will appear here.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {threads.map((thread) => (
            <article
              key={thread.threadId}
              className="rounded-2xl border border-line bg-surface p-4 sm:p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-fg-3">
                <time dateTime={thread.createdAt}>{formatTimestamp(thread.createdAt)}</time>
                {thread.partCount > 1 ? (
                  <Chip tone="accent" icon={Link2}>
                    {thread.partCount} chained parts
                  </Chip>
                ) : (
                  <span>Single message</span>
                )}
              </div>

              <div className="space-y-3">
                {thread.parts.map((part, idx) => (
                  <div
                    key={part.id}
                    className={
                      thread.partCount > 1
                        ? 'relative border-l-2 border-line-strong pl-3.5'
                        : ''
                    }
                  >
                    {thread.partCount > 1 ? (
                      <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold text-fg-3">
                        <span>Part {part.partNumber}</span>
                        {idx > 0 ? (
                          <span className="font-normal">
                            · {formatTimestamp(part.createdAt)}
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-fg">
                      {part.message}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-line pt-3">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={copiedId === thread.threadId ? Check : Copy}
                  onPress={() => void handleCopy(thread)}
                  isPending={busyCopyId === thread.threadId}
                >
                  {copiedId === thread.threadId ? 'Copied' : 'Copy'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={Download}
                  onPress={() => void handleDownload(thread)}
                  isPending={busyDownloadId === thread.threadId}
                >
                  Download
                </Button>
              </div>
            </article>
          ))}

          {query.hasNextPage ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                onPress={() => void query.fetchNextPage()}
                isPending={query.isFetchingNextPage}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
