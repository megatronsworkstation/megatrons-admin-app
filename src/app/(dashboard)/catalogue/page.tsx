'use client';

import React, { useState, useEffect } from 'react';
import { Archive, Check, Copy, Crown, Edit2, Laptop, Plug, Plus, Presentation, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fetchApi } from '@/lib/api';
import { PlanModal, ModalState } from '@/components/catalogue/PlanModal';
import { TypeModal, TypeModalState } from '@/components/catalogue/TypeModal';

type DurationUnit = 'MINUTES' | 'HOURS' | 'DAYS' | 'WEEKS' | 'MONTHS';
type DayCountingMode = 'CONSECUTIVE_DAYS' | 'ATTENDANCE_DAYS' | null;

export interface PlanType {
  id: string;
  name: 'BASIC' | 'VIP' | 'CONFERENCE' | 'ADDON';
  perks: string;
}

export interface Plan {
  id: string;
  title: string;
  icon: string;
  color: string;
  priceKobo: number;
  durationValue: number;
  durationUnit: DurationUnit;
  dayCountingMode: DayCountingMode;
  type: 'BASIC' | 'VIP' | 'CONFERENCE' | 'ADDON';
  status: 'ACTIVE' | 'ARCHIVED';
  perks: string;
}

const PLAN_ICON_CONFIG: Record<Plan['type'], { icon: LucideIcon; className: string }> = {
  ADDON: { icon: Plug, className: 'text-slate-400' },
  CONFERENCE: { icon: Presentation, className: 'text-blue-500' },
  VIP: { icon: Crown, className: 'text-[#D4AF37]' },
  BASIC: { icon: Laptop, className: 'text-[#93e370]' },
};

export default function CataloguePage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [types, setTypes] = useState<PlanType[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalState, setModalState] = useState<ModalState | null>(null);
  const [typeModalState, setTypeModalState] = useState<TypeModalState | null>(null);
  const [activeTab, setActiveTab] = useState<'PLANS' | 'TYPES'>('PLANS');

  useEffect(() => {
    if (activeTab === 'PLANS') {
      loadPlans();
    } else {
      loadTypes();
    }
  }, [activeTab]);

  const loadPlans = async () => {
    try {
      setLoading(true);
      const res = await fetchApi<{ items: Plan[] }>('/admin/plans');
      setPlans(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadTypes = async () => {
    try {
      setLoading(true);
      const res = await fetchApi<{ items: PlanType[] }>('/admin/types');
      setTypes(res.items);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const formatNaira = (kobo: number) => {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(kobo / 100);
  };

  const handleToggleStatus = async (plan: Plan) => {
    try {
      if (plan.status === 'ACTIVE') {
        await fetchApi(`/admin/plans/${plan.id}/archive`, { method: 'POST' });
      } else {
        await fetchApi(`/admin/plans/${plan.id}/restore`, { method: 'POST' });
      }
      loadPlans();
    } catch (err: any) {
      alert(err.message || 'Action failed');
    }
  };

  return (
    <>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1A2E22] dark:text-[#93e370] mb-2">CATALOGUE</h1>
          <p className="text-zinc-400">Manage your subscription plans, add-ons, and pricing tiers.</p>
        </div>
        {activeTab === 'PLANS' && (
          <Button 
            variant="primary" 
            onClick={() => setModalState({ mode: 'create' })}
          >
            <Plus size={16} className="mr-2" />
            New Plan
          </Button>
        )}
      </div>

      <div className="mb-6 flex space-x-2">
        <button
          onClick={() => setActiveTab('PLANS')}
          className={`px-4 py-2 text-sm font-medium rounded-full transition-colors ${
            activeTab === 'PLANS' ? 'bg-[#1A2E22] text-white' : 'bg-zinc-800/50 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Plans
        </button>
        <button
          onClick={() => setActiveTab('TYPES')}
          className={`px-4 py-2 text-sm font-medium rounded-full transition-colors ${
            activeTab === 'TYPES' ? 'bg-[#1A2E22] text-white' : 'bg-zinc-800/50 text-zinc-400 hover:text-zinc-200'
          }`}
        >
          Types
        </button>
      </div>

      <div className="bg-white border border-zinc-800 rounded-xl overflow-hidden">
        {activeTab === 'PLANS' ? (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-400 bg-zinc-800/50 border-b border-zinc-800">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Duration</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {plans.map((plan) => {
                const PlanIcon = PLAN_ICON_CONFIG[plan.type];
                const Icon = PlanIcon.icon;

                return (
                  <tr key={plan.id} className="hover:bg-zinc-800/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-zinc-800">
                        <Icon size={16} className={PlanIcon.className} />
                      </div>
                      <span className="font-medium text-zinc-200">{plan.title}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-zinc-200">{formatNaira(plan.priceKobo)}</td>
                  <td className="px-4 py-3">
                    <span className="text-zinc-300">
                      {plan.durationValue} {plan.durationUnit.toLowerCase()}
                    </span>
                    {plan.durationUnit !== 'HOURS' && plan.durationValue > 1 && (
                      <div className="text-[10px] text-zinc-500 uppercase mt-0.5">
                        {plan.dayCountingMode === 'ATTENDANCE_DAYS' ? 'Flexible' : 'Consecutive'}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-zinc-400">{plan.type}</td>
                  <td className="px-4 py-3">
                    {plan.status === 'ACTIVE' ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge
                        variant="default"
                        className="bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600"
                      >
                        Archived
                      </Badge>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setModalState({ mode: 'duplicate', plan })} title="Duplicate">
                        <Copy size={14} />
                      </Button>
                      <Button size="sm" variant="ghost" title="Edit" onClick={() => setModalState({ mode: 'edit', plan })}>
                        <Edit2 size={14} />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        onClick={() => handleToggleStatus(plan)}
                        title={plan.status === 'ACTIVE' ? 'Archive' : 'Restore'}
                      >
                        {plan.status === 'ACTIVE' ? <Archive size={14} className="text-amber-500" /> : <Check size={14} className="text-green-500" />}
                      </Button>
                    </div>
                  </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-zinc-400 bg-zinc-800/50 border-b border-zinc-800">
              <tr>
                <th className="px-4 py-3 font-medium w-48">Name</th>
                <th className="px-4 py-3 font-medium">Perks</th>
                <th className="px-4 py-3 font-medium text-right w-32">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {types.map(type => (
                <tr key={type.id} className="hover:bg-zinc-800/20 transition-colors">
                  <td className="px-4 py-3 font-semibold text-zinc-200">{type.name}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {type.perks ? type.perks.split(',').map(s => s.trim()).filter(Boolean).map((perk, i) => (
                        <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700">
                          {perk}
                        </span>
                      )                      ) : <span className="italic text-zinc-600 dark:text-zinc-400 text-xs">No perks assigned</span>}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="ghost" onClick={() => setTypeModalState({ type })} title="Edit Perks">
                      <Edit2 size={14} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && activeTab === 'PLANS' && plans.length === 0 && (
          <div className="py-12 text-center text-slate-500 text-sm">No plans found in catalogue.</div>
        )}
      </div>

      <PlanModal 
        modalState={modalState} 
        onClose={() => setModalState(null)} 
        onUpdated={loadPlans}
      />
      <TypeModal
        modalState={typeModalState}
        onClose={() => setTypeModalState(null)}
        onUpdated={loadTypes}
      />
    </>
  );
}
