'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Copy, Ellipsis, Layers, Package, Pencil, Plus, TriangleAlert } from 'lucide-react';
import { parseAsStringLiteral, useQueryState } from 'nuqs';
import { useMemo, useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { toast } from 'sonner';
import { PerksDialog } from '@/components/catalogue/perks-dialog';
import { PlanDialog, type PlanDialogMode } from '@/components/catalogue/plan-editor';
import { isCatalogueQuery, planDuration, splitPerks, tierLabel, TIERS, type Plan, type PlanTypeRecord } from '@/components/catalogue/plan-utils';
import { Button, IconButton } from '@/components/ui/button';
import { Chip, Count } from '@/components/ui/chip';
import { ActionItem, ActionMenu } from '@/components/ui/menu';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { notifyError } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { haptic } from '@/lib/device';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PlanIcon } from '@/components/catalogue/plan-icon';

const TABS = ['plans', 'types'] as const;

const tabClass = cn(
  'flex h-9 cursor-default items-center gap-1.5 rounded-full px-4 text-sm font-medium text-fg-2 outline-none transition-colors touch:h-11',
  'data-hovered:text-fg data-selected:bg-fg data-selected:text-bg data-focus-visible:ring-2 data-focus-visible:ring-accent',
);

const th = 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3';

/** On sale first, then by type, then hours before days and cheapest first. */
function sortPlans(plans: Plan[]) {
  const tier = (p: Plan) => TIERS.findIndex((t) => t.id === p.type);
  return [...plans].sort(
    (a, b) =>
      (a.status === b.status ? 0 : a.status === 'ACTIVE' ? -1 : 1) ||
      tier(a) - tier(b) ||
      (a.durationUnit === b.durationUnit ? 0 : a.durationUnit === 'HOURS' ? -1 : 1) ||
      a.priceKobo - b.priceKobo,
  );
}

function StatusChip({ plan }: { plan: Plan }) {
  return plan.status === 'ACTIVE' ? <Chip tone="success">Active</Chip> : <Chip>Archived</Chip>;
}

function DurationCell({ plan }: { plan: Plan }) {
  return (
    <div>
      <p>{planDuration(plan.durationValue, plan.durationUnit)}</p>
      {plan.durationUnit === 'DAYS' && plan.durationValue > 1 ? <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-fg-3">Days they come in</p> : null}
    </div>
  );
}

/** The plan's own icon in a tile (each plan on sale has a different one). */
function PlanIconTile({ plan }: { plan: Plan }) {
  return (
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-3', plan.status !== 'ACTIVE' && 'opacity-60')}>
      <PlanIcon plan={plan} className="text-accent-fg" />
    </span>
  );
}

interface RowActions {
  onEdit: (p: Plan) => void;
  onDuplicate: (p: Plan) => void;
  onToggle: (p: Plan) => void;
  busyId: string | null;
}

/** Desktop and tablet: his table, same columns and the same three row actions. */
function PlansTable({ plans, onEdit, onDuplicate, onToggle, busyId }: { plans: Plan[] } & RowActions) {
  return (
    <div className="hidden overflow-x-auto rounded-[14px] border border-line bg-surface md:block">
      <table className="w-full text-sm">
        <thead className="border-b border-line bg-surface-2">
          <tr>
            <th className={th}>Name</th>
            <th className={th}>Price</th>
            <th className={th}>Duration</th>
            <th className={th}>Type</th>
            <th className={th}>Status</th>
            <th className={cn(th, 'text-right')}>Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {plans.map((plan) => (
            <tr key={plan.id} className="transition-colors hover:bg-surface-2/60">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <PlanIconTile plan={plan} />
                  <span className={cn('font-semibold', plan.status !== 'ACTIVE' && 'text-fg-2')}>{plan.title}</span>
                </div>
              </td>
              <td className="px-4 py-3 font-display font-semibold">{naira(plan.priceKobo)}</td>
              <td className="px-4 py-3 text-fg-2">
                <DurationCell plan={plan} />
              </td>
              <td className="px-4 py-3 text-fg-2">{tierLabel(plan.type)}</td>
              <td className="px-4 py-3">
                <StatusChip plan={plan} />
              </td>
              <td className="px-3 py-2">
                <div className="flex items-center justify-end gap-0.5">
                  <IconButton icon={Copy} label={`Duplicate ${plan.title}`} size="sm" onPress={() => onDuplicate(plan)} />
                  <IconButton icon={Pencil} label={`Edit ${plan.title}`} size="sm" onPress={() => onEdit(plan)} />
                  {plan.status === 'ACTIVE' ? (
                    <IconButton icon={Archive} label={`Archive ${plan.title}`} size="sm" isDisabled={busyId === plan.id} onPress={() => onToggle(plan)} className="text-warning" />
                  ) : (
                    <IconButton icon={ArchiveRestore} label={`Restore ${plan.title}`} size="sm" isDisabled={busyId === plan.id} onPress={() => onToggle(plan)} className="text-success" />
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phone: the same rows, stacked, with the row actions in a menu. */
function PlansList({ plans, onEdit, onDuplicate, onToggle, busyId }: { plans: Plan[] } & RowActions) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:hidden">
      {plans.map((plan) => (
        <li key={plan.id} className="flex min-h-[68px] items-center gap-3 py-2.5 pl-3.5 pr-2">
          <PlanIconTile plan={plan} />
          <div className="min-w-0 flex-1">
            <p className={cn('truncate text-[15px] font-semibold', plan.status !== 'ACTIVE' && 'text-fg-2')}>{plan.title}</p>
            <p className="truncate text-[13px] text-fg-3">
              {planDuration(plan.durationValue, plan.durationUnit)} · {tierLabel(plan.type)}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <p className="font-display text-[15px] font-semibold">{naira(plan.priceKobo)}</p>
            {plan.status !== 'ACTIVE' ? <StatusChip plan={plan} /> : null}
          </div>
          <ActionMenu label={`Actions for ${plan.title}`} trigger={<IconButton icon={Ellipsis} label="More actions" />}>
            <ActionItem id="edit" icon={Pencil} onAction={() => onEdit(plan)}>
              Edit
            </ActionItem>
            <ActionItem id="duplicate" icon={Copy} onAction={() => onDuplicate(plan)}>
              Duplicate
            </ActionItem>
            {plan.status === 'ACTIVE' ? (
              <ActionItem id="archive" icon={Archive} isDisabled={busyId === plan.id} onAction={() => onToggle(plan)}>
                Archive
              </ActionItem>
            ) : (
              <ActionItem id="restore" icon={ArchiveRestore} isDisabled={busyId === plan.id} onAction={() => onToggle(plan)}>
                Restore
              </ActionItem>
            )}
          </ActionMenu>
        </li>
      ))}
    </ul>
  );
}

function PerkChips({ perks }: { perks: string }) {
  const list = splitPerks(perks);
  if (!list.length) return <span className="text-xs italic text-fg-3">No perks assigned</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((perk) => (
        <span key={perk} className="inline-flex h-6 items-center rounded-full border border-line bg-surface-2 px-2.5 text-xs font-medium text-fg-2">
          {perk}
        </span>
      ))}
    </div>
  );
}

function TypesTable({ types, onEdit }: { types: PlanTypeRecord[]; onEdit: (t: PlanTypeRecord) => void }) {
  const ordered = [...types].sort((a, b) => TIERS.findIndex((t) => t.id === a.name) - TIERS.findIndex((t) => t.id === b.name));
  return (
    <>
      <div className="hidden overflow-x-auto rounded-[14px] border border-line bg-surface md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-surface-2">
            <tr>
              <th className={cn(th, 'w-48')}>Name</th>
              <th className={th}>Perks</th>
              <th className={cn(th, 'w-32 text-right')}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {ordered.map((type) => (
              <tr key={type.id} className="transition-colors hover:bg-surface-2/60">
                <td className="px-4 py-3 font-semibold">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-7 items-center justify-center rounded-lg border border-line bg-surface-2 text-fg-2">
                      <PlanIcon plan={{ icon: type.icon, type: type.name, durationUnit: 'DAYS', durationValue: 1 }} className="size-4" />
                    </div>
                    <span>{tierLabel(type.name)}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <PerkChips perks={type.perks} />
                </td>
                <td className="px-3 py-2 text-right">
                  <IconButton icon={Pencil} label={`Edit perks for ${tierLabel(type.name)}`} size="sm" onPress={() => onEdit(type)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:hidden">
        {ordered.map((type) => (
          <li key={type.id} className="flex items-start gap-3 py-3 pl-4 pr-2">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex size-6 items-center justify-center rounded-md border border-line bg-surface-2 text-fg-2">
                  <PlanIcon plan={{ icon: type.icon, type: type.name, durationUnit: 'DAYS', durationValue: 1 }} className="size-3.5" />
                </div>
                <p className="text-[15px] font-semibold">{tierLabel(type.name)}</p>
              </div>
              <PerkChips perks={type.perks} />
            </div>
            <Button size="sm" variant="ghost" icon={Pencil} onPress={() => onEdit(type)}>
              Edit
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CataloguePage() {
  const client = useQueryClient();
  const [tab, setTab] = useQueryState('tab', parseAsStringLiteral(TABS).withDefault('plans'));
  const [dialog, setDialog] = useState<PlanDialogMode | null>(null);
  const [perksFor, setPerksFor] = useState<PlanTypeRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // All plans, on sale and archived, like the original table. Status is a column.
  const plansQuery = $api.useQuery('get', '/v1/admin/plans', { params: { query: { limit: 100 } } });
  const typesQuery = $api.useQuery('get', '/v1/admin/types', {});
  const refresh = () => client.invalidateQueries({ predicate: (q) => isCatalogueQuery(q.queryKey) });
  const archive = $api.useMutation('post', '/v1/admin/plans/{id}/archive', { onSettled: refresh });
  const restore = $api.useMutation('post', '/v1/admin/plans/{id}/restore', { onSettled: refresh });

  const plans = useMemo(() => sortPlans(plansQuery.data?.items ?? []), [plansQuery.data]);
  const types = typesQuery.data?.items ?? [];
  const onSale = plans.filter((p) => p.status === 'ACTIVE').length;

  /** One click, as before. Archiving can be undone straight from the toast. */
  async function toggle(plan: Plan) {
    setBusyId(plan.id);
    const path = { params: { path: { id: plan.id } } };
    try {
      if (plan.status === 'ACTIVE') {
        await archive.mutateAsync(path);
        haptic('success');
        toast.success(`${plan.title} is archived`, {
          description: 'It’s off sale in the app and at the desk. Passes already bought still work.',
          action: {
            label: 'Undo',
            onClick: () => restore.mutateAsync(path).catch((e) => notifyError("Couldn't restore it", e as never)),
          },
        });
      } else {
        await restore.mutateAsync(path);
        haptic('success');
        toast.success(`${plan.title} is back on sale`);
      }
    } catch (e) {
      notifyError(plan.status === 'ACTIVE' ? "Couldn't archive the plan" : "Couldn't restore the plan", e as never);
    } finally {
      setBusyId(null);
    }
  }

  const actions: RowActions = {
    onEdit: (plan) => setDialog({ kind: 'edit', plan }),
    onDuplicate: (plan) => setDialog({ kind: 'duplicate', plan }),
    onToggle: toggle,
    busyId,
  };

  const failed = (what: string, retry: () => void) => (
    <Notice tone="danger" icon={TriangleAlert} title={`Couldn't load the ${what}`} action={<Button size="sm" onPress={retry}>Retry</Button>}>
      Check your connection and try again.
    </Notice>
  );
  const loading = (
    <div className="rounded-2xl border border-line bg-surface">
      <SkeletonRows rows={4} />
    </div>
  );

  return (
    <div className="mx-auto max-w-[1180px] space-y-5 px-4 pb-8 pt-[max(12px,env(safe-area-inset-top))] md:px-7 md:pt-6">
      <header className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold tracking-tight md:text-[26px]">Catalogue</h1>
          <p className="mt-0.5 text-[13px] text-fg-2">Manage your plans, add-ons and pricing tiers.</p>
        </div>
        {tab === 'plans' ? (
          <Button variant="primary" icon={Plus} onPress={() => setDialog({ kind: 'create' })} className="max-md:h-11">
            New plan
          </Button>
        ) : null}
      </header>

      <Tabs selectedKey={tab} onSelectionChange={(k) => setTab(k === 'types' ? 'types' : null)}>
        <TabList aria-label="Catalogue" className="flex gap-2">
          <Tab id="plans" className={tabClass}>
            {({ isSelected }) => (
              <>
                <Layers className="size-4" aria-hidden />
                Plans
                {plansQuery.data ? <span className={cn('text-xs font-semibold', isSelected ? 'text-bg/70' : 'text-fg-3')}>{onSale}</span> : null}
              </>
            )}
          </Tab>
          <Tab id="types" className={tabClass}>
            <Package className="size-4" aria-hidden />
            Types
          </Tab>
        </TabList>

        <TabPanel id="plans" className="pt-5 outline-none">
          {plansQuery.isError ? (
            failed('plans', () => plansQuery.refetch())
          ) : plansQuery.isPending ? (
            loading
          ) : plans.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface">
              <EmptyState icon={Package} title="No plans in the catalogue" action={<Button variant="primary" icon={Plus} onPress={() => setDialog({ kind: 'create' })}>New plan</Button>}>
                Customers can&apos;t buy anything in the app or at the desk until a plan is on sale.
              </EmptyState>
            </div>
          ) : (
            <>
              {onSale === 0 ? (
                <Notice tone="warning" icon={TriangleAlert} title="Nothing is on sale" className="mb-4">
                  Every plan is archived, so customers can&apos;t buy a pass. Restore one, or create a new plan.
                </Notice>
              ) : null}
              <PlansTable plans={plans} {...actions} />
              <PlansList plans={plans} {...actions} />
              <p className="mt-2.5 flex items-center gap-1.5 px-1 text-xs text-fg-3">
                <Count value={onSale} /> on sale · {plans.length - onSale} archived. Edits apply to new sales only.
              </p>
            </>
          )}
        </TabPanel>

        <TabPanel id="types" className="pt-5 outline-none">
          {typesQuery.isError ? (
            failed('types', () => typesQuery.refetch())
          ) : typesQuery.isPending ? (
            loading
          ) : types.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface">
              <EmptyState icon={Package} title="No types yet">The API sets up the plan types. Check back once it has.</EmptyState>
            </div>
          ) : (
            <>
              <TypesTable types={types} onEdit={setPerksFor} />
              <p className="mt-2.5 px-1 text-xs text-fg-3">Perks show on every plan of that type, in the app and at the desk.</p>
            </>
          )}
        </TabPanel>
      </Tabs>

      {dialog ? (
        <PlanDialog key={dialog.kind === 'create' ? 'create' : `${dialog.kind}:${dialog.plan.id}`} mode={dialog} types={types} plans={plans} onClose={() => setDialog(null)} />
      ) : null}
      {perksFor ? <PerksDialog key={perksFor.id} tier={perksFor} isOpen onOpenChange={(o) => !o && setPerksFor(null)} /> : null}
    </div>
  );
}
