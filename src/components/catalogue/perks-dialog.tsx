'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { actionsClass } from '@/components/ui/actions';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api } from '@/lib/api/client';
import { isCatalogueQuery, splitPerks, tierLabel, type PlanTypeRecord } from './plan-utils';

/** Edit what every plan in a tier includes. Customers see these on each plan in the tier. */
export function PerksDialog({ tier, isOpen, onOpenChange }: { tier: PlanTypeRecord; isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const client = useQueryClient();
  const [perks, setPerks] = useState(() => splitPerks(tier.perks));
  const [next, setNext] = useState('');
  const save = $api.useMutation('patch', '/v1/admin/types/{id}', {
    onSettled: () => client.invalidateQueries({ predicate: (q) => isCatalogueQuery(q.queryKey) }),
  });

  const add = () => {
    const items = splitPerks(next).filter((p) => !perks.some((x) => x.toLowerCase() === p.toLowerCase()));
    if (items.length) setPerks((list) => [...list, ...items]);
    setNext('');
  };
  const dirty = perks.join(',') !== splitPerks(tier.perks).join(',');

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Edit perks for ${tierLabel(tier.name)}`}
      description="Shown on every plan in this tier, in the app and at the desk."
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
                await save.mutateAsync({ params: { path: { id: tier.id } }, body: { perks: perks.join(', ') } });
                notifyDone(`${tierLabel(tier.name)} perks saved`);
                onOpenChange(false);
              } catch (e) {
                notifyError("Couldn't save the perks", e as never);
              }
            }}
          >
            Save perks
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 py-5">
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
          className="flex items-end gap-2"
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
    </ResponsiveDialog>
  );
}
