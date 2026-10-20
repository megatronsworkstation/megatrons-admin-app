'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, UserPlus } from 'lucide-react';
import { Dialog, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface WalkInRegistrationProps {
  open: boolean;
  onClose: () => void;
}

const PLAN_GROUPS = [
  {
    label: 'Basic Plans',
    options: [
      { id: 'basic-per-hour', label: 'Per Hour — ₦1,000' },
      { id: 'basic-4-hours', label: '4 Hours — ₦3,000' },
      { id: 'basic-daily', label: 'Daily — ₦4,500' },
      { id: 'basic-weekly', label: 'Weekly — ₦22,500' },
      { id: 'basic-monthly', label: 'Monthly — ₦75,000' },
    ],
  },
  {
    label: 'VIP Hall Package',
    options: [
      { id: 'vip-4-hours', label: '4 Hours — ₦5,000' },
      { id: 'vip-daily', label: 'Daily — ₦10,000' },
      { id: 'vip-weekly', label: 'Weekly — ₦40,000' },
      { id: 'vip-monthly', label: 'Monthly — ₦150,000' },
    ],
  },
  {
    label: 'Conference Hall',
    options: [
      { id: 'conference-20-capacity', label: '20 Capacity — ₦50,000' },
      { id: 'conference-45-60-capacity', label: '45–60 Capacity — ₦100,000' },
    ],
  },
] as const;

const PLAN_OPTIONS = PLAN_GROUPS.reduce<{ id: string; label: string }[]>(
  (options, group) => [...options, ...group.options],
  []
);

export function WalkInRegistration({ open, onClose }: WalkInRegistrationProps) {
  const [form, setForm] = useState({
    fullName: '',
    preferredName: '',
    phone: '',
    email: '',
    profession: '',
  });
  const [selectedPlanId, setSelectedPlanId] = useState(PLAN_OPTIONS[0].id);
  const [planMenuOpen, setPlanMenuOpen] = useState(false);
  const [activePlanIndex, setActivePlanIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const planMenuId = useId();
  const planSelectRef = useRef<HTMLDivElement>(null);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const selectedPlanIndex = PLAN_OPTIONS.findIndex((option) => option.id === selectedPlanId);
  const selectedPlan = PLAN_OPTIONS[selectedPlanIndex >= 0 ? selectedPlanIndex : 0];

  useEffect(() => {
    if (!planMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!planSelectRef.current?.contains(event.target as Node)) {
        setPlanMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [planMenuOpen]);

  const handlePlanKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActivePlanIndex((index) => (
        planMenuOpen
          ? (index + direction + PLAN_OPTIONS.length) % PLAN_OPTIONS.length
          : selectedPlanIndex
      ));
      setPlanMenuOpen(true);
      return;
    }

    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      setActivePlanIndex(event.key === 'Home' ? 0 : PLAN_OPTIONS.length - 1);
      setPlanMenuOpen(true);
      return;
    }

    if (event.key === 'Escape' && planMenuOpen) {
      event.preventDefault();
      setPlanMenuOpen(false);
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ') && planMenuOpen) {
      event.preventDefault();
      setSelectedPlanId(PLAN_OPTIONS[activePlanIndex].id);
      setPlanMenuOpen(false);
      return;
    }

    if ((event.key === 'Enter' || event.key === ' ') && !planMenuOpen) {
      event.preventDefault();
      setActivePlanIndex(selectedPlanIndex);
      setPlanMenuOpen(true);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate API call
    await new Promise((r) => setTimeout(r, 1200));
    setLoading(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setForm({ fullName: '', preferredName: '', phone: '', email: '', profession: '' });
      setSelectedPlanId(PLAN_OPTIONS[0].id);
      onClose();
    }, 1500);
  };

  return (
    <Dialog open={open} onClose={onClose} className="w-full max-w-md">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-green-500/20 border border-green-500/30 flex items-center justify-center">
            <UserPlus size={16} className="text-green-400" />
          </div>
          <div>
            <DialogTitle>Walk-In Registration</DialogTitle>
            <p className="text-xs text-slate-500 mt-0.5">Register a new customer at the front desk</p>
          </div>
        </div>
      </DialogHeader>

      <form onSubmit={handleSubmit}>
        <DialogBody className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Full Name *</label>
              <Input
                required
                value={form.fullName}
                onChange={set('fullName')}
                placeholder="Adaeze Nwosu"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Preferred Name</label>
              <Input
                value={form.preferredName}
                onChange={set('preferredName')}
                placeholder="Ada"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Phone *</label>
              <Input
                required
                type="tel"
                value={form.phone}
                onChange={set('phone')}
                placeholder="080XXXXXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Email</label>
              <Input
                type="email"
                value={form.email}
                onChange={set('email')}
                placeholder="ada@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-medium">Profession</label>
            <Input
              value={form.profession}
              onChange={set('profession')}
              placeholder="Software Engineer, Designer, Freelancer..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-medium">Initial Plan</label>
            <div className="relative" ref={planSelectRef}>
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={planMenuOpen}
                aria-controls={planMenuId}
                aria-activedescendant={planMenuOpen ? `${planMenuId}-option-${activePlanIndex}` : undefined}
                onClick={() => {
                  setActivePlanIndex(selectedPlanIndex);
                  setPlanMenuOpen((isOpen) => !isOpen);
                }}
                onKeyDown={handlePlanKeyDown}
                className={cn(
                  'flex w-full items-center justify-between rounded-md border border-slate-700 bg-[#1a1f2e] px-3 py-2 text-left text-sm text-slate-200 transition-colors focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500',
                  planMenuOpen && 'border-green-500 ring-1 ring-green-500'
                )}
              >
                <span>{selectedPlan.label}</span>
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className={cn('text-slate-400 transition-transform', planMenuOpen && 'rotate-180')}
                />
              </button>
              {planMenuOpen && (
                <div
                  id={planMenuId}
                  role="listbox"
                  aria-label="Initial plan"
                  className="absolute z-50 mt-1 max-h-72 w-full overflow-y-auto rounded-md border border-slate-700 bg-[#1a1f2e] p-1 shadow-xl"
                >
                  {PLAN_GROUPS.map((group) => (
                    <div key={group.label} role="group" aria-label={group.label}>
                      <div className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {group.label}
                      </div>
                      {group.options.map((option) => {
                        const index = PLAN_OPTIONS.findIndex((plan) => plan.id === option.id);
                        const isSelected = option.id === selectedPlanId;
                        const isActive = index === activePlanIndex;

                        return (
                          <div
                            key={option.id}
                            id={`${planMenuId}-option-${index}`}
                            role="option"
                            aria-selected={isSelected}
                            onMouseEnter={() => setActivePlanIndex(index)}
                            onClick={() => {
                              setSelectedPlanId(option.id);
                              setPlanMenuOpen(false);
                            }}
                            className={cn(
                              'cursor-pointer rounded px-3 py-2 text-sm transition-colors',
                              isActive || isSelected
                                ? 'bg-[#93e370] text-[#002b1a]'
                                : 'text-slate-200 hover:bg-[#93e370] hover:text-[#002b1a]'
                            )}
                          >
                            {option.label}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {success && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
              ✓ Customer registered & checked in successfully!
            </div>
          )}
        </DialogBody>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={loading}>
            {success ? '✓ Registered!' : 'Register & Check In'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
