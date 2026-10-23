'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Star, UserPlus } from 'lucide-react';
import { Dialog, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const PLAN_GROUPS = [
  {
    label: 'Basic Plans',
    options: [
      { value: 'basic-hourly', label: 'Per Hour — ₦1,000' },
      { value: 'basic-4-hours', label: '4 Hours — ₦3,000' },
      { value: 'basic-daily', label: 'Daily — ₦4,500' },
      { value: 'basic-weekly', label: 'Weekly — ₦22,500' },
      { value: 'basic-monthly', label: 'Monthly — ₦75,000' },
    ],
  },
  {
    label: 'VIP Hall Package',
    vip: true,
    options: [
      { value: 'vip-4-hours', label: '4 Hours — ₦5,000' },
      { value: 'vip-daily', label: 'Daily — ₦10,000' },
      { value: 'vip-weekly', label: 'Weekly — ₦40,000' },
      { value: 'vip-monthly', label: 'Monthly — ₦150,000' },
    ],
  },
  {
    label: 'Conference Hall',
    conference: true,
    options: [
      { value: 'conference-20-capacity', label: '20 Capacity — ₦50,000' },
      { value: 'conference-45-60-capacity', label: '45–60 Capacity — ₦100,000' },
    ],
  },
];

function PlanDropdown({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedPlan = PLAN_GROUPS.flatMap((group) =>
    group.options.map((option) => ({ ...option, vip: group.vip }))
  ).find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !dropdownRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-sm text-[#475569] transition-colors hover:border-slate-300 focus:outline-none focus:ring-1 focus:ring-[#1A2E22] dark:border-slate-700 dark:bg-[var(--card)] dark:text-white"
      >
        <span className="flex items-center gap-2">
          {selectedPlan?.vip && <Star size={15} aria-hidden="true" className="fill-[#D4AF37] text-[#D4AF37]" />}
          {selectedPlan?.label || 'Choose a plan'}
        </span>
        <ChevronDown size={16} className="text-slate-500" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Initial Plan"
          className="absolute bottom-full z-20 mb-1 max-h-56 w-full overflow-y-auto rounded-md border border-slate-200 bg-white dark:bg-[var(--card)] dark:border-slate-700 py-1 shadow-xl"
        >
          {PLAN_GROUPS.map((group) => (
            <div key={group.label}>
              <div className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold ${group.vip ? 'text-[#D4AF37]' : group.conference ? 'text-[#52D06D]' : 'text-[#36454F] dark:text-white'}`}>
                {group.vip && <Star size={13} aria-hidden="true" className="fill-[#D4AF37] text-[#D4AF37]" />}
                {group.label}
              </div>
              {group.options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={value === option.value}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-black dark:text-white hover:bg-[#52D06D] hover:text-[#102719] aria-selected:bg-[#52D06D] aria-selected:font-medium aria-selected:text-[#102719]"
                >
                  {option.label}
                  {value === option.value && <Check size={15} aria-hidden="true" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface WalkInRegistrationProps {
  open: boolean;
  onClose: () => void;
}

export function WalkInRegistration({ open, onClose }: WalkInRegistrationProps) {
  const [form, setForm] = useState({
    fullName: '',
    preferredName: '',
    phone: '',
    email: '',
    profession: '',
    planType: 'basic-hourly',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    // Simulate API call
    await new Promise((r) => setTimeout(r, 1200));
    setLoading(false);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setForm({ fullName: '', preferredName: '', phone: '', email: '', profession: '', planType: 'basic-hourly' });
      onClose();
    }, 1500);
  };

  return (
    <Dialog open={open} onClose={onClose} className="w-full max-w-md">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-green-500/10 border border-green-500/20 flex items-center justify-center">
            <UserPlus size={16} className="text-green-700" />
          </div>
          <div>
            <DialogTitle className="text-[#1A2E22] dark:text-white">Walk-In Registration</DialogTitle>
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
                className="text-[#1A2E22]"
                value={form.fullName}
                onChange={set('fullName')}
                placeholder="Adaeze Nwosu"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Preferred Name</label>
              <Input
                className="text-[#1A2E22]"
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
                className="text-[#1A2E22]"
                value={form.phone}
                onChange={set('phone')}
                placeholder="080XXXXXXXX"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Email</label>
              <Input
                type="email"
                className="text-[#1A2E22]"
                value={form.email}
                onChange={set('email')}
                placeholder="ada@example.com"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-medium">Profession</label>
            <Input
              className="text-[#1A2E22]"
              value={form.profession}
              onChange={set('profession')}
              placeholder="Software Engineer, Designer, Freelancer..."
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-medium">Initial Plan</label>
                    <PlanDropdown
                      value={form.planType}
                      onChange={(planType) => setForm((current) => ({ ...current, planType }))}
                    />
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
