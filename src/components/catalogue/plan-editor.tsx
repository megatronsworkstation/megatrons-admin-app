'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, Check, Clock4 } from 'lucide-react';
import { useState } from 'react';
import { Input, Label, NumberField, Radio, RadioGroup } from 'react-aria-components';
import { Logo } from '@/components/brand/logo';
import { actionsClass } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { inputClass, NairaField, TextField } from '@/components/ui/field';
import { SectionLabel } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { Segmented } from '@/components/ui/segmented';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api, type ApiFailure } from '@/lib/api/client';
import { naira } from '@/lib/format';
import { cn } from '@/lib/utils';
import { freeIcon, isPlanIcon, PLAN_ICON_NAMES, PLAN_ICONS, PlanIcon, type PlanIconName } from './plan-icon';
import { isCatalogueQuery, planLength, splitPerks, tierLabel, TIERS, type Plan, type PlanTier, type PlanTypeRecord } from './plan-utils';

/** Same three ways in as before: New Plan, Edit, and Duplicate (a new plan filled in from another). */
export type PlanDialogMode = { kind: 'create' } | { kind: 'edit'; plan: Plan } | { kind: 'duplicate'; plan: Plan };

interface Draft {
  title: string;
  priceNaira: number;
  durationValue: number;
  durationUnit: Plan['durationUnit'];
  type: PlanTier;
  /** Picked by staff; null means "a suitable free one", worked out from the plan's kind. */
  icon: PlanIconName | null;
}

function initialDraft(mode: PlanDialogMode): Draft {
  if (mode.kind === 'create') return { title: '', priceNaira: NaN, durationValue: 1, durationUnit: 'DAYS', type: 'BASIC', icon: null };
  const p = mode.plan;
  return {
    title: mode.kind === 'duplicate' ? `${p.title} (Copy)` : p.title,
    priceNaira: p.priceKobo / 100,
    durationValue: p.durationValue,
    durationUnit: p.durationUnit,
    type: p.type,
    // A duplicate needs its own icon, so it starts on a free one.
    icon: mode.kind === 'edit' && isPlanIcon(p.icon) ? p.icon : null,
  };
}

const TITLES: Record<PlanDialogMode['kind'], string> = { create: 'Create new plan', edit: 'Edit plan', duplicate: 'Duplicate plan' };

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
            ? `${n || 'Each'} visit${n === 1 ? '' : 's'}, used whenever they come. Unused days wait for them, and coming ${n > 1 ? `${n} days` : 'every day'} in a row works too. Coming back on the same day doesn't use another.`
            : `Runs ${n ? planLength(n, 'HOURS') : 'the set hours'} from the moment they check in. If they arrive late, the time can be cut at closing (Settings → Policies).`}
        </p>
      </div>
    </div>
  );
}

/** The plan card as customers see it in the app. */
function Preview({ draft, perks, icon }: { draft: Draft; perks: string[]; icon: PlanIconName }) {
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
        <p className="flex items-center gap-2 font-display text-xl font-semibold text-[#F3FFEB]">
          <PlanIcon plan={{ ...draft, icon }} className="size-5 text-[#AAFF7E]" />
          {draft.title.trim() || 'Plan name'}
        </p>
        <p className="text-[13px] text-[#B2C8B6]">{[price, length, perks.join(', ')].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  );
}

/** Every plan on sale has its own icon. Taken ones are greyed out and say which plan has them. */
function IconPicker({ value, takenBy, onChange }: { value: PlanIconName; takenBy: Map<string, string>; onChange: (icon: PlanIconName) => void }) {
  return (
    <RadioGroup aria-label="Icon" value={value} onChange={(v) => onChange(v as PlanIconName)} className="space-y-1.5">
      <p className="text-[13px] font-medium text-fg-2">Icon</p>
      <div className="flex flex-wrap gap-1.5">
        {PLAN_ICON_NAMES.map((name) => {
          const Icon = PLAN_ICONS[name];
          const owner = takenBy.get(name);
          return (
            <Radio
              key={name}
              value={name}
              isDisabled={!!owner}
              aria-label={owner ? `${name}, used by ${owner}` : name}
              className={cn(
                'flex size-10 cursor-default items-center justify-center rounded-lg border outline-none transition-colors touch:size-11',
                'data-focus-visible:ring-2 data-focus-visible:ring-accent',
                'border-line text-fg-2 data-hovered:border-line-strong data-hovered:text-fg',
                'data-selected:border-accent data-selected:bg-accent-soft data-selected:text-accent-fg',
                'data-disabled:opacity-30',
              )}
            >
              <span title={owner ? `Used by ${owner}` : undefined} className="flex size-full items-center justify-center">
                <Icon className="size-[18px]" aria-hidden />
              </span>
            </Radio>
          );
        })}
      </div>
      <p className="text-xs text-fg-3">Each plan on sale has its own icon. Greyed-out ones are taken (hover to see by which plan).</p>
    </RadioGroup>
  );
}

/** Create, edit or duplicate a plan. Edits apply to new sales only; passes already bought keep what they paid for. */
export function PlanDialog({ mode, types, plans, onClose }: { mode: PlanDialogMode; types: PlanTypeRecord[]; plans: Plan[]; onClose: () => void }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(mode));
  const refresh = () => client.invalidateQueries({ predicate: (q) => isCatalogueQuery(q.queryKey) });
  const create = $api.useMutation('post', '/v1/admin/plans', { onSettled: refresh });
  const update = $api.useMutation('patch', '/v1/admin/plans/{id}', { onSettled: refresh });

  const editing = mode.kind === 'edit' ? mode.plan : null;
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  // Icons other plans on sale already use (this plan's own doesn't count).
  const takenBy = new Map(plans.filter((p) => p.status === 'ACTIVE' && p.id !== editing?.id).map((p) => [p.icon, p.title]));
  const icon = draft.icon && !takenBy.has(draft.icon) ? draft.icon : freeIcon(draft, new Set(takenBy.keys()));

  const priceKobo = Number.isFinite(draft.priceNaira) ? Math.round(draft.priceNaira * 100) : 0;
  const titleOk = draft.title.trim().length >= 2 && draft.title.trim().length <= 80;
  const durationOk = Number.isInteger(draft.durationValue) && draft.durationValue >= 1 && draft.durationValue <= 366;
  const valid = titleOk && priceKobo > 0 && durationOk;
  const dirty = mode.kind !== 'edit' || JSON.stringify({ ...draft, icon }) !== JSON.stringify({ ...initialDraft(mode), icon: mode.plan.icon });
  const perks = splitPerks(types.find((t) => t.name === draft.type)?.perks);
  const saving = create.isPending || update.isPending;

  async function save() {
    const body = {
      title: draft.title.trim(),
      type: draft.type,
      priceKobo,
      durationValue: draft.durationValue,
      durationUnit: draft.durationUnit,
      // Day plans always count the days the customer comes in; hour plans have no day rule.
      dayCountingMode: draft.durationUnit === 'DAYS' ? ('ATTENDANCE_DAYS' as const) : null,
      // APIs before megatrons-api#17 ignore it, and every plan shows its kind's icon.
      icon,
    };
    try {
      const plan = editing ? await update.mutateAsync({ params: { path: { id: editing.id } }, body }) : await create.mutateAsync({ body });
      notifyDone(editing ? `${plan.title} is updated` : `${plan.title} is on sale`, editing ? 'New sales use the new details.' : undefined);
      onClose();
    } catch (e) {
      // Someone took this icon meanwhile. The refetch greys it out and moves this plan to a free one.
      const iconTaken = (e as ApiFailure & { fieldErrors?: Record<string, string[]> })?.fieldErrors?.['body.icon']?.[0];
      if (iconTaken) notifyError('Pick another icon', e as never, `${iconTaken} Another free icon is selected now, so save again.`);
      else notifyError(editing ? "Couldn't save the plan" : "Couldn't create the plan", e as never);
    }
  }

  return (
    <ResponsiveDialog
      isOpen
      onOpenChange={(open) => !open && onClose()}
      title={TITLES[mode.kind]}
      description={editing ? 'Changes apply to new sales only. Passes already bought keep their price and length.' : 'It goes on sale as soon as you save.'}
      width={560}
      footer={
        <div className={actionsClass}>
          <Button variant="ghost" onPress={onClose}>
            Cancel
          </Button>
          <Button variant="primary" icon={Check} isDisabled={!valid || !dirty} isPending={saving} onPress={save}>
            Save plan
          </Button>
        </div>
      }
    >
      <div className="space-y-5 px-6 py-5">
        <TextField
          label="Plan title"
          value={draft.title}
          onChange={(v) => set('title', v)}
          placeholder="e.g. 10-Day Pass"
          isInvalid={draft.title.length > 0 && !titleOk}
          errorMessage="Use 2 to 80 characters."
          autoFocus={mode.kind === 'create'}
        />

        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <NairaField label="Price" value={draft.priceNaira} onChange={(v) => set('priceNaira', v)} />
          <div className="space-y-1.5">
            <p className="text-[13px] font-medium text-fg-2">Duration</p>
            <div className="flex items-center gap-2.5">
              <NumberField aria-label="Duration" value={draft.durationValue} onChange={(v) => set('durationValue', v)} minValue={1} maxValue={366} step={1} className="w-24">
                <Label className="sr-only">Duration</Label>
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
        </div>

        <DayRule value={draft.durationValue} unit={draft.durationUnit} />

        <div className="space-y-1.5">
          <p className="text-[13px] font-medium text-fg-2">Type</p>
          <Segmented label="Type" value={draft.type} onChange={(v) => set('type', v)} options={TIERS.map((t) => ({ id: t.id, label: t.label }))} size="sm" block />
          <p className="text-xs text-fg-3">{perks.length ? `Includes the ${tierLabel(draft.type)} perks: ${perks.join(', ')}.` : `The ${tierLabel(draft.type)} type has no perks yet.`}</p>
        </div>

        <IconPicker value={icon} takenBy={takenBy} onChange={(v) => set('icon', v)} />

        <Preview draft={draft} perks={perks} icon={icon} />
      </div>
    </ResponsiveDialog>
  );
}
