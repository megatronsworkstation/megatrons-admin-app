'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button as AriaButton, Radio, RadioGroup } from 'react-aria-components';
import { actionsClass } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { isPlanIcon, PLAN_ICON_NAMES, PLAN_ICONS, type PlanIconName } from './plan-icon';
import { isCatalogueQuery, splitPerks, tierLabel, type PlanTypeRecord } from './plan-utils';

function defaultIconForTier(tier: PlanTypeRecord): PlanIconName {
  if (isPlanIcon(tier.icon)) return tier.icon;
  if (tier.name === 'VIP') return 'crown';
  if (tier.name === 'CONFERENCE') return 'presentation';
  if (tier.name === 'ADDON') return 'laptop';
  return 'clock';
}

/** Edit what every plan in a tier includes and its shared icon. */
export function PerksDialog({ tier, isOpen, onOpenChange }: { tier: PlanTypeRecord; isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const client = useQueryClient();
  const [perks, setPerks] = useState(() => splitPerks(tier.perks));
  const [icon, setIcon] = useState<PlanIconName>(() => defaultIconForTier(tier));
  const [next, setNext] = useState('');
  const save = $api.useMutation('patch', '/v1/admin/types/{id}', {
    onSettled: () => client.invalidateQueries({ predicate: (q) => isCatalogueQuery(q.queryKey) }),
  });

  useEffect(() => {
    setPerks(splitPerks(tier.perks));
    setIcon(defaultIconForTier(tier));
  }, [tier]);

  const add = () => {
    const items = splitPerks(next).filter((p) => !perks.some((x) => x.toLowerCase() === p.toLowerCase()));
    if (items.length) setPerks((list) => [...list, ...items]);
    setNext('');
  };
  const dirty = perks.join(',') !== splitPerks(tier.perks).join(',') || icon !== defaultIconForTier(tier);

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Edit ${tierLabel(tier.name)}`}
      description="Icon and perks are shared by every plan in this tier."
      width={540}
      footer={
        <div className={actionsClass}>
          <Button onPress={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            icon={Check}
            isDisabled={!dirty}
            isPending={save.isPending}
            onPress={async () => {
              try {
                await save.mutateAsync({
                  params: { path: { id: tier.id } },
                  body: { perks: perks.join(', '), icon } as any,
                });
                notifyDone(`${tierLabel(tier.name)} saved`);
                onOpenChange(false);
              } catch (e) {
                notifyError("Couldn't save changes", e as never);
              }
            }}
          >
            Save changes
          </Button>
        </div>
      }
    >
      <div className="space-y-5 px-6 py-5">
        <div className="space-y-1.5">
          <p className="text-[13px] font-medium text-fg-2">Icon</p>
          <RadioGroup aria-label="Type icon" value={icon} onChange={(v) => setIcon(v as PlanIconName)} className="space-y-1">
            <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-line bg-surface-2/40 p-2">
              {PLAN_ICON_NAMES.map((name) => {
                const IconComponent = PLAN_ICONS[name];
                return (
                  <Radio
                    key={name}
                    value={name}
                    aria-label={name}
                    className={cn(
                      'flex size-9 cursor-default items-center justify-center rounded-lg border outline-none transition-colors touch:size-10',
                      'data-focus-visible:ring-2 data-focus-visible:ring-accent',
                      'border-line text-fg-2 data-hovered:border-line-strong data-hovered:text-fg',
                      'data-selected:border-accent data-selected:bg-accent-soft data-selected:text-accent-fg',
                    )}
                  >
                    <IconComponent className="size-4" aria-hidden />
                  </Radio>
                );
              })}
            </div>
          </RadioGroup>
          <p className="text-xs text-fg-3">All plans in this tier will display this icon.</p>
        </div>

        <div className="space-y-2">
          <p className="text-[13px] font-medium text-fg-2">Perks</p>
          {perks.length ? (
            <ul className="flex flex-wrap gap-2" aria-label="Perks">
              {perks.map((p) => (
                <li key={p} className="flex h-8 items-center gap-1 rounded-full bg-surface-3 pl-3 pr-1 text-[13px] font-medium touch:h-10">
                  {p}
                  <AriaButton
                    aria-label={`Remove ${p}`}
                    onPress={() => setPerks((list) => list.filter((x) => x !== p))}
                    className="flex size-6 cursor-default items-center justify-center rounded-full text-fg-3 outline-none data-hovered:bg-surface-2 data-hovered:text-fg data-focus-visible:ring-2 data-focus-visible:ring-accent touch:size-8"
                  >
                    <X className="size-3.5" aria-hidden />
                  </AriaButton>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-fg-3">No perks yet.</p>
          )}
          <div
            className="flex items-end gap-2 pt-1"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          >
            <TextField label="Add a perk" value={next} onChange={setNext} placeholder="e.g. Free coffee" className="flex-1" />
            <Button icon={Plus} isDisabled={!next.trim()} onPress={add} className="mb-px touch:h-12">
              Add
            </Button>
          </div>
        </div>
      </div>
    </ResponsiveDialog>
  );
}
