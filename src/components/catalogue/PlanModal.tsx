import React, { useState, useEffect } from 'react';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, DialogBody } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { fetchApi } from '@/lib/api';
import type { Plan } from '@/app/(dashboard)/catalogue/page';

export type ModalState = { mode: 'create' | 'edit' | 'duplicate'; plan?: Plan };

export function PlanModal({
  modalState,
  onClose,
  onUpdated,
}: {
  modalState: ModalState | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<Partial<Plan>>({});

  useEffect(() => {
    if (modalState) {
      if (modalState.mode === 'create') {
        setFormData({
          title: '',
          priceKobo: 0,
          durationValue: 1,
          durationUnit: 'DAYS',
          dayCountingMode: null,
          type: 'BASIC',
        });
      } else if (modalState.plan) {
        setFormData({
          ...modalState.plan,
          title: modalState.mode === 'duplicate' ? `${modalState.plan.title} (Copy)` : modalState.plan.title,
        });
      }
    }
  }, [modalState]);

  if (!modalState) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);

      const payload = {
        title: formData.title,
        priceKobo: Number(formData.priceKobo),
        durationValue: Number(formData.durationValue),
        durationUnit: formData.durationUnit,
        dayCountingMode: formData.durationUnit === 'HOURS' ? undefined : (formData.dayCountingMode || undefined),
        type: formData.type || 'BASIC',
      };

      if (modalState.mode === 'edit' && modalState.plan) {
        await fetchApi(`/admin/plans/${modalState.plan.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await fetchApi('/admin/plans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      onUpdated();
      onClose();
    } catch (err: any) {
      console.error(err);
      alert(err?.message || 'Failed to save plan');
    } finally {
      setLoading(false);
    }
  };

  const isMultiDay = formData.durationUnit !== 'HOURS' && (formData.durationValue || 1) > 1;

  return (
    <Dialog open={!!modalState} onClose={onClose} className="w-full max-w-md">
      <DialogHeader>
        <DialogTitle>
          {modalState.mode === 'create' && 'Create New Plan'}
          {modalState.mode === 'edit' && 'Edit Plan'}
          {modalState.mode === 'duplicate' && 'Duplicate Plan'}
        </DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit}>
        <DialogBody className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          <div>
            <label className="text-xs font-semibold text-zinc-400">Plan Title</label>
            <Input
              required
              value={formData.title || ''}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="catalogue-plan-select bg-zinc-800 border-zinc-700 mt-1 text-zinc-200 focus:border-[#52D06D] focus:ring-[#52D06D]"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-400">Price (₦)</label>
              <Input
                type="number"
                required
                min={0}
                value={formData.priceKobo !== undefined ? formData.priceKobo / 100 : ''}
                onChange={(e) => setFormData({ ...formData, priceKobo: Number(e.target.value) * 100 })}
                className="catalogue-plan-select bg-zinc-800 border-zinc-700 mt-1 text-zinc-200 focus:border-[#52D06D] focus:ring-[#52D06D]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-400">Category</label>
              <Select
                value={formData.type || 'BASIC'}
                onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                className="catalogue-plan-select bg-zinc-800 border-zinc-700 mt-1 text-zinc-200 focus:border-[#52D06D] focus:ring-[#52D06D]"
              >
                <option value="BASIC">Basic Workspace</option>
                <option value="VIP">VIP Suite</option>
                <option value="CONFERENCE">Conference Room</option>
                <option value="ADDON">Add-on (No Perks)</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-zinc-400">Duration</label>
              <Input
                type="number"
                required
                min={1}
                value={formData.durationValue !== undefined ? formData.durationValue : 1}
                onChange={(e) => setFormData({ ...formData, durationValue: Number(e.target.value) })}
                className="catalogue-plan-select bg-zinc-800 border-zinc-700 mt-1 text-zinc-200 focus:border-[#52D06D] focus:ring-[#52D06D]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-zinc-400">Unit</label>
              <Select
                value={formData.durationUnit || 'DAYS'}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setFormData({ 
                    ...formData, 
                    durationUnit: val,
                    dayCountingMode: val === 'HOURS' ? null : formData.dayCountingMode
                  });
                }}
                className="bg-zinc-800 border-zinc-700 mt-1 text-zinc-200"
              >
                <option value="HOURS">Hours</option>
                <option value="DAYS">Days</option>
              </Select>
            </div>
          </div>

          {isMultiDay && (
            <div>
              <label className="text-xs font-semibold text-zinc-400">Day Counting Mode</label>
              <Select
                value={formData.dayCountingMode || ''}
                onChange={(e) => setFormData({ ...formData, dayCountingMode: (e.target.value || null) as any })}
                className="bg-zinc-800 border-zinc-700 mt-1 text-zinc-200"
                required={isMultiDay}
              >
                <option value="">-- Select Mode --</option>
                <option value="ATTENDANCE_DAYS">Attendance Days (Flexible)</option>
              </Select>
            </div>
          )}


        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? 'Saving...' : 'Save Plan'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
