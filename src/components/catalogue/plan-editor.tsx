'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, CalendarCheck, Check, Clock4, X } from 'lucide-react';
import { useState } from 'react';
import { Input, Label, NumberField } from 'react-aria-components';
import { Logo } from '@/components/brand/logo';
import { Button, IconButton } from '@/components/ui/button';
import { inputClass, NairaField, TextField } from '@/components/ui/field';
import { SectionLabel } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';
import { isCatalogueQuery, planLength, splitPerks, tierLabel, TIERS, type Plan, type PlanTier, type PlanTypeRecord } from './plan-utils';

export type EditorMode = { kind: 'new'; template?: Plan } | { kind: 'edit'; plan: Plan };

interface Draft {
  title: string;
  priceNaira: number;
  durationValue: number;
  durationUnit: Plan['durationUnit'];
  type: PlanTier;
}

function initialDraft(mode: EditorMode): Draft {
  const source = mode.kind === 'edit' ? mode.plan : mode.template;
  if (!source) return { title: '', priceNaira: NaN, durationValue: 4, durationUnit: 'HOURS', type: 'BASIC' };
  return {
    title: mode.kind === 'new' ? `${source.title} (copy)` : source.title,
    priceNaira: source.priceKobo / 100,
    durationValue: source.durationValue,
    durationUnit: source.durationUnit,
    type: source.type,
  };
}

/** A plan is either hours from check-in, or a number of visits. There is no calendar-day option. */
function DayRule({ value, unit }: { value: number; unit: Plan['durationUnit'] }) {
  const n = Number.isFinite(value) && value > 0 ? value : 0;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-surface-2 p-3.5">
      {unit === 'DAYS' ? <CalendarCheck className="mt-px size-[18px] shrink-0 text-accent-fg" aria-hidden /> : <Clock4 className="mt-px size-[18px] shrink-0 text-accent-fg" aria-hidden />}
      <div className="min-w-0">
        <p className="text-sm font-semibold">{unit === 'DAYS' ? 'Counts only the days they come in' : 'Starts at check-in'}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-fg-2">
          {unit === 'DAYS'
            ? `${n || 'Each'} visit${n === 1 ? '' : 's'}, used whenever they come. Unused days wait for them, and ${n || 'all the'} days in a row works too. Coming back on the same day doesn't use another.`
            : `Runs ${n ? planLength(n, 'HOURS') : 'the set hours'} from the moment they check in. If they arrive late, the time can be cut at closing (see Settings, Check-in rules).`}
        </p>
      </div>
    </div>
  );
}

function Preview({ draft, perks }: { draft: Draft; perks: string[] }) {
  const price = Number.isFinite(draft.priceNaira) && draft.priceNaira > 0 ? naira(Math.round(draft.priceNaira * 100)) : '₦—';
  const length = draft.durationValue > 0 ? planLength(draft.durationValue, draft.durationUnit) : '';
  return (
    <div className="space-y-2">
      <SectionLabel>How customers see it</SectionLabel>
      <div className="space-y-2.5 rounded-2xl border border-[#AAFF7E33] p-4" style={{ background: 'linear-gradient(140deg, #001E12, #002B1A)' }}>
        <div className="flex items-center justify-between">
          <Logo className="h-6 w-[22px] text-[#AAFF7E]" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#AAFF7E]">{tierLabel(draft.type)}</span>
        </div>
        <p className="font-display text-xl font-semibold text-[#F3FFEB]">{draft.title.trim() || 'Plan name'}</p>
        <p className="text-[13px] text-[#B2C8B6]">{[price, length, perks.join(', ')].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}

export function ConfirmArchive({ plan, isOpen, onOpenChange, onConfirm, pending }: { plan: Plan; isOpen: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => void; pending: boolean }) {
  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Stop selling ${plan.title}?`}
      description="It disappears from the app and the desk."
      width={500}
      footer={
        <div className="flex justify-end gap-2">
          <Button onPress={() => onOpenChange(false)}>Keep selling</Button>
          <Button variant="danger-solid" icon={Archive} isPending={pending} onPress={onConfirm}>
            Stop selling
          </Button>
        </div>
      }
    >
      <p className="px-6 py-5 text-sm leading-relaxed text-fg-2">
        Customers who already bought it keep their passes, at the price and length they paid for. You can put it back on sale at any time.
      </p>
    </ResponsiveDialog>
  );
}

/** Create or edit a plan. Changes apply to new sales only; passes already bought keep what they paid for. */
export function PlanEditor({ mode, types, onClose, onSaved }: { mode: EditorMode; types: PlanTypeRecord[]; onClose: () => void; onSaved?: (plan: Plan) => void }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(mode));
  const [archiveOpen, setArchiveOpen] = useState(false);
  const refresh = () => client.invalidateQueries({ predicate: (q) => isCatalogueQuery(q.queryKey) });
  const create = $api.useMutation('post', '/v1/admin/plans', { onSettled: refresh });
  const update = $api.useMutation('patch', '/v1/admin/plans/{id}', { onSettled: refresh });
  const archive = $api.useMutation('post', '/v1/admin/plans/{id}/archive', { onSettled: refresh });
  const restore = $api.useMutation('post', '/v1/admin/plans/{id}/restore', { onSettled: refresh });

  const editing = mode.kind === 'edit' ? mode.plan : null;
  const original = initialDraft(mode);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const priceKobo = Number.isFinite(draft.priceNaira) ? Math.round(draft.priceNaira * 100) : 0;
  const titleOk = draft.title.trim().length >= 2 && draft.title.trim().length <= 80;
  const durationOk = Number.isInteger(draft.durationValue) && draft.durationValue >= 1 && draft.durationValue <= 366;
  const valid = titleOk && priceKobo > 0 && durationOk;
  const dirty = mode.kind === 'new' || JSON.stringify(draft) !== JSON.stringify(original);
  const perks = splitPerks(types.find((t) => t.name === draft.type)?.perks);
  const saving = create.isPending || update.isPending;

  async function save() {
    const body = {
      title: draft.title.trim(),
      type: draft.type,
      priceKobo,
      durationValue: draft.durationValue,
      durationUnit: draft.durationUnit,
      dayCountingMode: draft.durationUnit === 'DAYS' ? ('ATTENDANCE_DAYS' as const) : null,
    };
    try {
      const plan = editing
        ? await update.mutateAsync({ params: { path: { id: editing.id } }, body })
        : await create.mutateAsync({ body });
      notifyDone(editing ? `${plan.title} is updated` : `${plan.title} is on sale`, editing ? 'New sales use the new details.' : undefined);
      onSaved?.(plan);
      onClose();
    } catch (e) {
      notifyError(editing ? "Couldn't save the plan" : "Couldn't create the plan", e as never);
    }
  }

  async function setOnSale(onSale: boolean) {
    if (!editing) return;
    try {
      if (onSale) await restore.mutateAsync({ params: { path: { id: editing.id } } });
      else await archive.mutateAsync({ params: { path: { id: editing.id } } });
      notifyDone(onSale ? `${editing.title} is back on sale` : `${editing.title} is no longer on sale`);
      setArchiveOpen(false);
      onClose();
    } catch (e) {
      notifyError(onSale ? "Couldn't put it back on sale" : "Couldn't stop selling it", e as never);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <header className="flex items-start gap-3 border-b border-line py-4 pl-6 pr-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-semibold">{editing ? `Edit ${editing.title}` : 'New plan'}</h2>
          <p className="mt-0.5 text-xs text-fg-3">{editing ? 'Changes apply to new sales only. Passes already bought keep their price and length.' : 'It goes on sale as soon as you save.'}</p>
        </div>
        <IconButton icon={X} label="Close" onPress={onClose} />
      </header>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-6 py-5">
        <div className="grid grid-cols-[1fr_150px] gap-3">
          <TextField
            label="Name"
            value={draft.title}
            onChange={(v) => set('title', v)}
            placeholder="e.g. 10-Day Pass"
            isInvalid={draft.title.length > 0 && !titleOk}
            errorMessage="Use 2 to 80 characters."
            autoFocus={mode.kind === 'new'}
          />
          <NairaField label="Price" value={draft.priceNaira} onChange={(v) => set('priceNaira', v)} />
        </div>

        <div className="space-y-1.5">
          <p className="text-[13px] font-medium text-fg-2">Length</p>
          <div className="flex items-center gap-2.5">
            <NumberField aria-label="Length" value={draft.durationValue} onChange={(v) => set('durationValue', v)} minValue={1} maxValue={366} step={1} className="w-24">
              <Label className="sr-only">Length</Label>
              <Input inputMode="numeric" className={cn(inputClass, 'font-semibold')} />
            </NumberField>
            <Segmented
              label="Unit"
              value={draft.durationUnit}
              onChange={(v) => set('durationUnit', v)}
              options={[
                { id: 'HOURS', label: 'Hours' },
                { id: 'DAYS', label: 'Days' },
              ]}
            />
          </div>
        </div>

        <DayRule value={draft.durationValue} unit={draft.durationUnit} />

        <div className="space-y-1.5">
          <p className="text-[13px] font-medium text-fg-2">Tier</p>
          <Segmented label="Tier" value={draft.type} onChange={(v) => set('type', v)} options={TIERS.map((t) => ({ id: t.id, label: t.label }))} size="sm" block />
          <p className="text-xs text-fg-3">{perks.length ? `Includes the ${tierLabel(draft.type)} perks: ${perks.join(', ')}.` : `The ${tierLabel(draft.type)} tier has no perks yet.`}</p>
        </div>

        <Preview draft={draft} perks={perks} />
      </div>

      <footer className="flex items-center gap-2 border-t border-line px-6 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        {editing ? (
          editing.status === 'ACTIVE' ? (
            <Button variant="danger" icon={Archive} onPress={() => setArchiveOpen(true)}>
              Stop selling…
            </Button>
          ) : (
            <Button icon={ArchiveRestore} isPending={restore.isPending} onPress={() => setOnSale(true)}>
              Put back on sale
            </Button>
          )
        ) : null}
        <div className="flex-1" />
        <Button variant="primary" icon={Check} isDisabled={!valid || !dirty} isPending={saving} onPress={save}>
          {editing ? 'Save changes' : 'Create plan'}
        </Button>
      </footer>
      {editing ? <ConfirmArchive plan={editing} isOpen={archiveOpen} onOpenChange={setArchiveOpen} onConfirm={() => setOnSale(false)} pending={archive.isPending} /> : null}
    </div>
  );
}
