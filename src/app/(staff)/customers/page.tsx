'use client';

import { ChevronRight, Search, TriangleAlert, UserPlus, Users, X } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';
import { GridList, GridListItem, Input, SearchField } from 'react-aria-components';
import { AddCustomerDialog } from '@/components/customers/dialogs';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { Segmented } from '@/components/ui/segmented';
import { $api, type Schemas } from '@/lib/api/client';
import { describeError } from '@/lib/api/errors';
import { day, maskPhone, naira } from '@/lib/format';
import { useCustomerParam } from '@/lib/ui-state';

type Customer = Schemas['AdminUser'] & {
  sessionsCount?: number;
  totalSpendKobo?: number;
  lastVisitAt?: string | null;
};

const FILTERS = ['all', 'active', 'suspended', 'deactivated'] as const;

export default function CustomersPage() {
  const [q, setQ] = useQueryState('q', { defaultValue: '' });
  const [filter, setFilter] = useQueryState('filter', parseAsStringLiteral(FILTERS).withDefault('all'));
  const [, setCustomerParam] = useCustomerParam();
  const [input, setInput] = useState(q);
  const [adding, setAdding] = useState(false);

  // Debounce the server search; the URL follows so the view can be shared or reloaded.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (input.trim() !== q) setQ(input.trim() || null);
    }, 300);
    return () => window.clearTimeout(id);
  }, [input, q, setQ]);

  const status = filter === 'suspended' ? 'SUSPENDED' : filter === 'deactivated' ? 'DEACTIVATED' : undefined;
  const query = $api.useInfiniteQuery(
    'get',
    '/v1/admin/users',
    { params: { query: { role: 'USER', limit: 30, order: 'desc', sort: 'createdAt', ...(q ? { search: q } : {}), ...(status ? { status } : {}) } } },
    { initialPageParam: undefined, getNextPageParam: (last) => last.nextCursor ?? undefined },
  );

  const customers = useMemo(() => {
    const all = (query.data?.pages.flatMap((p) => p.items) ?? []) as Customer[];
    return filter === 'active' ? all.filter((c) => c.hasActiveSession && c.status === 'ACTIVE') : all;
  }, [query.data, filter]);

  const open = (id: string) => setCustomerParam(id);

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Customers</h1>
          <p className="mt-0.5 text-[13px] text-fg-3">
            {query.isPending ? 'Loading…' : `${customers.length} shown${query.hasNextPage ? ' · more below' : ''}`}
          </p>
        </div>
        <Button icon={UserPlus} onPress={() => setAdding(true)}>
          <span className="max-sm:hidden">Add customer</span>
          <span className="sm:hidden">Add</span>
        </Button>
      </header>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <SearchField aria-label="Search customers" value={input} onChange={setInput} className="relative md:w-[360px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
          <Input
            placeholder="Name, phone or email"
            className="h-10 w-full rounded-[10px] border border-line bg-surface-2 pl-9 pr-9 text-sm text-fg outline-none placeholder:text-fg-3 data-focused:border-accent touch:h-12 touch:text-base [&::-webkit-search-cancel-button]:hidden"
          />
          {input ? (
            <button type="button" aria-label="Clear search" onClick={() => setInput('')} className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-fg-3 hover:text-fg touch:size-9">
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </SearchField>
        <div className="overflow-x-auto">
          <Segmented
            label="Filter customers"
            size="sm"
            value={filter}
            onChange={(v) => setFilter(v === 'all' ? null : v)}
            options={[
              { id: 'all', label: 'All' },
              { id: 'active', label: 'Pass active' },
              { id: 'suspended', label: 'Suspended' },
              { id: 'deactivated', label: 'Deactivated' },
            ]}
          />
        </div>
      </div>
      {filter === 'active' ? <p className="text-xs text-fg-3">Filtered from the customers loaded so far. Load more to see older accounts.</p> : null}

      {query.isError ? (
        <Notice tone="danger" icon={TriangleAlert} title="Couldn't load customers" action={<Button size="sm" onPress={() => query.refetch()}>Retry</Button>}>
          {describeError(query.error)}
        </Notice>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface md:rounded-[14px]">
          <div aria-hidden className="hidden h-9 items-center gap-4 bg-surface-2 px-4 text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3 lg:flex">
            <span className="w-64 shrink-0">Customer</span>
            <span className="flex-1 text-right">Sessions</span>
            <span className="flex-1 text-right">Total spend</span>
            <span className="flex-1 text-right">Last visit</span>
            <span className="flex-1 text-right">Joined</span>
            <span className="w-4 shrink-0" />
          </div>
          {query.isPending ? (
            <SkeletonRows rows={6} />
          ) : customers.length ? (
            <GridList aria-label="Customers" items={customers} onAction={(key) => open(String(key))} className="divide-y divide-line outline-none">
              {(c) => (
                <GridListItem
                  id={c.id}
                  textValue={c.name ?? c.email}
                  className="flex min-h-[60px] cursor-default items-center gap-4 px-4 py-2.5 outline-none data-focus-visible:bg-surface-2 data-hovered:bg-surface-2/60 data-pressed:bg-surface-2 touch:min-h-[68px]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3 lg:w-64 lg:flex-initial lg:shrink-0">
                    <Avatar name={c.name ?? c.email} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[15px] font-semibold md:text-sm">{c.name ?? c.email}</p>
                        {c.status === 'SUSPENDED' ? <Chip tone="danger">Suspended</Chip> : null}
                        {c.status === 'DEACTIVATED' ? <Chip tone="danger">Deactivated</Chip> : null}
                      </div>
                      <p className="truncate text-[13px] text-fg-3 md:text-xs">
                        {c.email}
                        <span className="lg:hidden"> · {maskPhone(c.phone)}</span>
                      </p>
                    </div>
                  </div>
                  <p className="hidden flex-1 text-right text-[13px] font-medium text-fg-2 lg:block">
                    {c.sessionsCount ?? 0}
                  </p>
                  <p className="hidden flex-1 text-right font-display text-[13px] font-semibold text-fg lg:block">
                    {naira(c.totalSpendKobo ?? 0)}
                  </p>
                  <p className="hidden flex-1 text-right text-[13px] text-fg-2 lg:block">
                    {c.lastVisitAt ? day(c.lastVisitAt) : '—'}
                  </p>
                  <p className="hidden flex-1 text-right text-[13px] text-fg-2 lg:block">
                    {day(c.createdAt)}
                  </p>
                  <div className="flex flex-col items-end gap-0.5 lg:hidden">
                    <p className="font-display text-[13px] font-semibold text-fg">{naira(c.totalSpendKobo ?? 0)}</p>
                    <p className="text-[11px] text-fg-3">
                      {c.sessionsCount ?? 0} {c.sessionsCount === 1 ? 'session' : 'sessions'} · {c.lastVisitAt ? day(c.lastVisitAt) : 'No visit'}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-fg-3" aria-hidden />
                </GridListItem>
              )}
            </GridList>
          ) : (
            <EmptyState icon={Users} title={q ? `No one found for “${q}”` : 'No customers here'} action={!q && filter === 'all' ? <Button icon={UserPlus} onPress={() => setAdding(true)}>Add customer</Button> : undefined}>
              {q ? 'Check the spelling or try their phone number or email.' : filter === 'all' ? 'Customers appear here when they sign up or are added at the desk.' : 'Nobody matches this filter right now.'}
            </EmptyState>
          )}
        </div>
      )}

      {query.hasNextPage ? (
        <div className="flex justify-center">
          <Button isPending={query.isFetchingNextPage} onPress={() => query.fetchNextPage()}>
            Load more
          </Button>
        </div>
      ) : null}

      <AddCustomerDialog isOpen={adding} onOpenChange={setAdding} onCreated={(c) => open(c.id)} />
    </div>
  );
}
