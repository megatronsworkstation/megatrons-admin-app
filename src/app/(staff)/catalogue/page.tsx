'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Copy, Ellipsis, Package, Pencil, Plus, Sparkles, TriangleAlert } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo, useState } from 'react';
import { GridList, GridListItem } from 'react-aria-components';
import { ConfirmArchive, PlanEditor, type EditorMode } from '@/components/catalogue/plan-editor';
import { PerksDialog } from '@/components/catalogue/perks-dialog';
import { isCatalogueQuery, planSummary, splitPerks, TIERS, type Plan, type PlanTypeRecord } from '@/components/catalogue/plan-utils';
import { Button, IconButton } from '@/components/ui/button';
import { ActionItem, ActionMenu } from '@/components/ui/menu';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { useMediaQuery } from '@/lib/device';
import { naira } from '@/lib/format';

const byLengthThenPrice = (a: Plan, b: Plan) =>
  a.durationUnit === b.durationUnit ? a.priceKobo - b.priceKobo || a.durationValue - b.durationValue : a.durationUnit === 'HOURS' ? -1 : 1;

function PlanRows({ plans, onOpen, onDuplicate, onToggleSale }: { plans: Plan[]; onOpen: (p: Plan) => void; onDuplicate: (p: Plan) => void; onToggleSale: (p: Plan) => void }) {
  return (
    <GridList
      aria-label="Plans"
      items={plans}
      onAction={(key) => {
        const plan = plans.find((p) => p.id === key);
        if (plan) onOpen(plan);
      }}
      className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface outline-none md:rounded-[14px]"
    >
      {(plan) => (
        <GridListItem
          id={plan.id}
          textValue={plan.title}
          className="flex min-h-[60px] cursor-default items-center gap-3 py-2 pl-4 pr-2 outline-none data-focus-visible:bg-surface-2 data-hovered:bg-surface-2/60 data-pressed:bg-surface-2 touch:min-h-[68px]"
        >
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold md:text-sm">{plan.title}</p>
            <p className="truncate text-xs text-fg-3">{planSummary(plan)}</p>
          </div>
          <p className="shrink-0 font-display text-[15px] font-semibold">{naira(plan.priceKobo)}</p>
          <ActionMenu label={`Actions for ${plan.title}`} trigger={<IconButton icon={Ellipsis} label="More actions" size="sm" />}>
            <ActionItem id="edit" icon={Pencil} onAction={() => onOpen(plan)}>
              Edit
            </ActionItem>
            <ActionItem id="duplicate" icon={Copy} onAction={() => onDuplicate(plan)}>
              Duplicate
            </ActionItem>
            {plan.status === 'ACTIVE' ? (
              <ActionItem id="archive" icon={Archive} danger onAction={() => onToggleSale(plan)}>
                Stop selling…
              </ActionItem>
            ) : (
              <ActionItem id="restore" icon={ArchiveRestore} onAction={() => onToggleSale(plan)}>
                Put back on sale
              </ActionItem>
            )}
          </ActionMenu>
        </GridListItem>
      )}
    </GridList>
  );
}

export default function CataloguePage() {
  const client = useQueryClient();
  const [status, setStatus] = useQueryState('status', parseAsStringLiteral(['ACTIVE', 'ARCHIVED'] as const).withDefault('ACTIVE'));
  const [planParam, setPlanParam] = useQueryState('plan');
  const [template, setTemplate] = useState<Plan | undefined>();
  const [perksTier, setPerksTier] = useState<PlanTypeRecord | null>(null);
  const [archiving, setArchiving] = useState<Plan | null>(null);
  const wide = useMediaQuery('(min-width: 1100px)', true);

  const onSale = $api.useQuery('get', '/v1/admin/plans', { params: { query: { status: 'ACTIVE', limit: 100 } } });
  const archived = $api.useQuery('get', '/v1/admin/plans', { params: { query: { status: 'ARCHIVED', limit: 100 } } });
  const types = $api.useQuery('get', '/v1/admin/types', {});
  const refresh = () => client.invalidateQueries({ predicate: (q) => isCatalogueQuery(q.queryKey) });
  const archive = $api.useMutation('post', '/v1/admin/plans/{id}/archive', { onSettled: refresh });
  const restore = $api.useMutation('post', '/v1/admin/plans/{id}/restore', { onSettled: refresh });

  const list = status === 'ACTIVE' ? onSale : archived;
  const plans = useMemo(() => list.data?.items ?? [], [list.data]);
  const allPlans = useMemo(() => [...(onSale.data?.items ?? []), ...(archived.data?.items ?? [])], [onSale.data, archived.data]);
  const tierRecords = types.data?.items ?? [];

  const mode: EditorMode | null =
    planParam === 'new'
      ? { kind: 'new', template }
      : planParam
        ? (() => {
            const plan = allPlans.find((p) => p.id === planParam);
            return plan ? { kind: 'edit', plan } : null;
          })()
        : null;

  const open = (plan: Plan) => setPlanParam(plan.id);
  const startNew = (from?: Plan) => {
    setTemplate(from);
    setPlanParam('new');
  };
  const close = () => {
    setPlanParam(null);
    setTemplate(undefined);
  };

  async function toggleSale(plan: Plan) {
    if (plan.status === 'ACTIVE') {
      setArchiving(plan);
      return;
    }
    try {
      await restore.mutateAsync({ params: { path: { id: plan.id } } });
      notifyDone(`${plan.title} is back on sale`);
    } catch (e) {
      notifyError("Couldn't put it back on sale", e as never);
    }
  }

  const editor = mode ? (
    <PlanEditor
      key={mode.kind === 'edit' ? mode.plan.id : `new:${template?.id ?? ''}`}
      mode={mode}
      types={tierRecords}
      onClose={close}
      onSaved={(p) => {
        if (p.status !== status) setStatus(p.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE');
      }}
    />
  ) : null;

  return (
    <div className="flex h-full min-h-0">
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[980px] space-y-6 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:space-y-5 md:px-7 md:pt-6">
          <header className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Catalogue</h1>
            <Segmented
              label="Show"
              value={status}
              onChange={setStatus}
              size="sm"
              options={[
                { id: 'ACTIVE', label: 'On sale', count: onSale.data?.items.length },
                { id: 'ARCHIVED', label: 'Archived', count: archived.data?.items.length },
              ]}
            />
            <div className="flex-1" />
            <Button variant="primary" icon={Plus} onPress={() => startNew()} className="max-md:h-11">
              New plan
            </Button>
          </header>

          {list.isError ? (
            <Notice tone="danger" icon={TriangleAlert} title="Couldn't load the plans" action={<Button size="sm" onPress={() => list.refetch()}>Retry</Button>}>
              Check your connection and try again.
            </Notice>
          ) : list.isPending ? (
            <div className="rounded-2xl border border-line bg-surface">
              <SkeletonRows rows={4} />
            </div>
          ) : plans.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface">
              {status === 'ACTIVE' ? (
                <EmptyState icon={Package} title="Nothing on sale" action={<Button variant="primary" icon={Plus} onPress={() => startNew()}>New plan</Button>}>
                  Customers can&apos;t buy anything in the app or at the desk until a plan is on sale.
                </EmptyState>
              ) : (
                <EmptyState icon={Archive} title="Nothing archived">Plans you stop selling show up here, ready to put back on sale.</EmptyState>
              )}
            </div>
          ) : (
            TIERS.map((tier) => {
              const inTier = plans.filter((p) => p.type === tier.id).sort(byLengthThenPrice);
              if (!inTier.length) return null;
              const record = tierRecords.find((t) => t.name === tier.id);
              const perks = splitPerks(record?.perks);
              return (
                <section key={tier.id} className="space-y-2.5">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-[17px] font-semibold md:text-[15px]">{tier.label}</h2>
                    <p className="min-w-0 flex-1 truncate text-xs text-fg-3">{perks.length ? perks.join(' · ') : 'No perks yet'}</p>
                    {record ? (
                      <Button size="sm" variant="ghost" icon={Sparkles} onPress={() => setPerksTier(record)}>
                        Edit perks
                      </Button>
                    ) : null}
                  </div>
                  <PlanRows plans={inTier} onOpen={open} onDuplicate={startNew} onToggleSale={toggleSale} />
                </section>
              );
            })
          )}
        </div>
      </div>

      {editor && wide ? <aside aria-label="Plan editor" className="flex w-[460px] shrink-0 animate-panel-in flex-col border-l border-line">{editor}</aside> : null}
      {editor && !wide ? (
        <ResponsiveDialog isOpen onOpenChange={(o) => !o && close()} title={mode?.kind === 'edit' ? `Edit ${mode.plan.title}` : 'New plan'} bare width={560}>
          {editor}
        </ResponsiveDialog>
      ) : null}

      {perksTier ? <PerksDialog key={perksTier.id} tier={perksTier} isOpen onOpenChange={(o) => !o && setPerksTier(null)} /> : null}
      {archiving ? (
        <ConfirmArchive
          plan={archiving}
          isOpen
          onOpenChange={(o) => !o && setArchiving(null)}
          pending={archive.isPending}
          onConfirm={async () => {
            try {
              await archive.mutateAsync({ params: { path: { id: archiving.id } } });
              notifyDone(`${archiving.title} is no longer on sale`);
              setArchiving(null);
            } catch (e) {
              notifyError("Couldn't stop selling it", e as never);
            }
          }}
        />
      ) : null}
    </div>
  );
}
