'use client';

import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Dialog, DialogHeader, DialogTitle, DialogBody, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';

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
    planType: 'hourly',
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
      setForm({ fullName: '', preferredName: '', phone: '', email: '', profession: '', planType: 'hourly' });
      onClose();
    }, 1500);
  };

  return (
    <Dialog open={open} onClose={onClose} className="w-full max-w-md">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-orange-500/20 border border-orange-500/30 flex items-center justify-center">
            <UserPlus size={16} className="text-orange-400" />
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
            <Select value={form.planType} onChange={set('planType')}>
              <option value="hourly">4-Hour Pass — ₦2,500</option>
              <option value="daily">10-Day Pass — ₦35,000</option>
              <option value="daily">20-Day Pass — ₦50,000</option>
              <option value="monthly">Monthly Membership — ₦150,000</option>
            </Select>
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
