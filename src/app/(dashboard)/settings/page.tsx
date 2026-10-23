'use client';

import React, { useState, useEffect } from 'react';
import {
  Settings,
  Calendar,
  Sliders,
  Save,
  Check,
  AlertCircle,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  Building2,
} from 'lucide-react';
import { fetchApi } from '@/lib/api';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type WeekDayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

const DAY_LABELS: Record<WeekDayKey, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

interface DayHours {
  open: string;
  close: string;
}

type DayConfig = DayHours | 'closed';

interface OverrideItem {
  date: string;
  closed?: boolean;
  open?: string;
  close?: string;
  note?: string;
}

interface PaymentDestination {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  active: boolean;
}

interface AdminConfigResponse {
  timezone: string;
  dayCountingMode: 'ATTENDANCE_DAYS' | 'CALENDAR_DAYS';
  lateHourlyPolicy: 'ALLOW_SHORTENED_WITH_ACK' | 'BLOCK_LATE_ACTIVATION';
  schedule: {
    weekly: Record<string, DayConfig>;
    overrides: OverrideItem[];
  };
  paymentDestinations: PaymentDestination[];
  support: {
    email?: string;
    phone?: string;
    whatsapp?: string;
  };
  today: {
    date: string;
    open: boolean;
    isOpenNow: boolean;
    opensAt: string | null;
    closesAt: string | null;
  };
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-orange-500/50',
        checked ? 'bg-orange-500' : 'bg-slate-700'
      )}
    >
      <span className="sr-only">{label || 'Toggle switch'}</span>
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
  );
}

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'schedule' | 'policies'>('schedule');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form State
  const [weeklySchedule, setWeeklySchedule] = useState<Record<WeekDayKey, DayConfig>>({
    mon: { open: '09:00', close: '20:00' },
    tue: { open: '09:00', close: '20:00' },
    wed: { open: '09:00', close: '20:00' },
    thu: { open: '09:00', close: '20:00' },
    fri: { open: '09:00', close: '20:00' },
    sat: { open: '09:00', close: '20:00' },
    sun: 'closed',
  });
  const [overrides, setOverrides] = useState<OverrideItem[]>([]);

  // Single working bank account
  const [bankId, setBankId] = useState('primary');
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  const [dayCountingMode, setDayCountingMode] = useState<'ATTENDANCE_DAYS' | 'CALENDAR_DAYS'>('ATTENDANCE_DAYS');
  const [lateHourlyPolicy, setLateHourlyPolicy] = useState<'ALLOW_SHORTENED_WITH_ACK' | 'BLOCK_LATE_ACTIVATION'>('ALLOW_SHORTENED_WITH_ACK');
  const [support, setSupport] = useState<{ email?: string; phone?: string; whatsapp?: string }>({});
  const [todayInfo, setTodayInfo] = useState<AdminConfigResponse['today'] | null>(null);

  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // Form helpers for adding overrides
  const [showAddOverride, setShowAddOverride] = useState(false);
  const [newOverrideDate, setNewOverrideDate] = useState('');
  const [newOverrideClosed, setNewOverrideClosed] = useState(true);
  const [newOverrideOpen, setNewOverrideOpen] = useState('09:00');
  const [newOverrideClose, setNewOverrideClose] = useState('16:00');
  const [newOverrideNote, setNewOverrideNote] = useState('');

  const loadConfig = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchApi<AdminConfigResponse>('/admin/config');
      if (data.schedule?.weekly) {
        setWeeklySchedule(data.schedule.weekly as Record<WeekDayKey, DayConfig>);
      }
      if (data.schedule?.overrides) {
        setOverrides(data.schedule.overrides);
      }
      if (data.paymentDestinations && data.paymentDestinations.length > 0) {
        const activeDest = data.paymentDestinations.find((d) => d.active) || data.paymentDestinations[0];
        setBankId(activeDest.id || 'primary');
        setBankName(activeDest.bankName || '');
        setAccountName(activeDest.accountName || '');
        setAccountNumber(activeDest.accountNumber || '');
      }
      if (data.dayCountingMode) {
        setDayCountingMode(data.dayCountingMode);
      }
      if (data.lateHourlyPolicy) {
        setLateHourlyPolicy(data.lateHourlyPolicy);
      }
      if (data.support) {
        setSupport(data.support);
      }
      if (data.today) {
        setTodayInfo(data.today);
      }
    } catch (err: any) {
      console.error('Failed to load configuration:', err);
      setErrorMsg(err.message || 'Failed to load configuration values');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleDayToggle = (day: WeekDayKey) => {
    setWeeklySchedule((prev) => {
      const current = prev[day];
      if (current === 'closed') {
        return { ...prev, [day]: { open: '09:00', close: '20:00' } };
      }
      return { ...prev, [day]: 'closed' };
    });
  };

  const handleDayHoursChange = (day: WeekDayKey, field: 'open' | 'close', value: string) => {
    setWeeklySchedule((prev) => {
      const current = prev[day];
      if (current === 'closed') return prev;
      return {
        ...prev,
        [day]: { ...current, [field]: value },
      };
    });
  };

  const handleAddOverride = () => {
    if (!newOverrideDate) {
      setErrorMsg('Please select a valid date for the override');
      return;
    }
    if (overrides.some((o) => o.date === newOverrideDate)) {
      setErrorMsg(`An override for date ${newOverrideDate} already exists`);
      return;
    }

    const item: OverrideItem = {
      date: newOverrideDate,
      closed: newOverrideClosed ? true : undefined,
      open: !newOverrideClosed ? newOverrideOpen : undefined,
      close: !newOverrideClosed ? newOverrideClose : undefined,
      note: newOverrideNote.trim() || undefined,
    };

    setOverrides((prev) => [...prev, item].sort((a, b) => a.date.localeCompare(b.date)));
    setNewOverrideDate('');
    setNewOverrideNote('');
    setShowAddOverride(false);
  };

  const handleDeleteOverride = (date: string) => {
    setOverrides((prev) => prev.filter((o) => o.date !== date));
  };

  const handleOpenConfirm = () => {
    setErrorMsg(null);
    if (!bankName.trim() || !accountNumber.trim()) {
      setErrorMsg('Please provide a bank name and account number for the receiving bank account');
      return;
    }
    setShowConfirmModal(true);
  };

  const handleSaveAll = async () => {
    setShowConfirmModal(false);
    setSaving(true);
    setErrorMsg(null);
    setSaveSuccess(false);

    try {
      if (!bankName.trim() || !accountNumber.trim()) {
        setErrorMsg('Please provide a bank name and account number for the receiving bank account');
        setSaving(false);
        return;
      }

      const payload = {
        schedule: {
          weekly: weeklySchedule,
          overrides,
        },
        paymentDestinations: [
          {
            id: bankId || 'primary',
            bankName: bankName.trim(),
            accountName: accountName.trim(),
            accountNumber: accountNumber.trim(),
            active: true,
          },
        ],
        dayCountingMode,
        lateHourlyPolicy,
        support,
      };

      const updated = await fetchApi<AdminConfigResponse>('/admin/config', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      if (updated.today) {
        setTodayInfo(updated.today);
      }

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err: any) {
      console.error('Save configuration error:', err);
      setErrorMsg(err.message || 'Failed to update system settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Settings className="w-5 h-5 text-orange-500" />
            Settings
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage workspace operating schedule, policies, receiving bank account, and support details.
          </p>
        </div>

        <div>
          <Button
            onClick={handleOpenConfirm}
            disabled={saving}
            className="bg-orange-500 hover:bg-orange-600 text-slate-950 font-semibold shadow-lg shadow-orange-500/20"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : saveSuccess ? (
              <>
                <Check className="w-4 h-4 mr-2 text-emerald-950" />
                Saved!
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Notifications */}
      {saveSuccess && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>Configuration saved! Changes are immediately live across the API, staff console, and customer portal.</span>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-800 gap-6">
        <button
          onClick={() => setActiveTab('schedule')}
          className={cn(
            'flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-all -mb-px',
            activeTab === 'schedule'
              ? 'border-orange-500 text-orange-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          )}
        >
          <Calendar className="w-4 h-4" />
          <span>Schedule</span>
          {overrides.length > 0 && (
            <span className="ml-1 bg-slate-800 text-slate-300 text-[10px] px-1.5 py-0.5 rounded-full">
              {overrides.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('policies')}
          className={cn(
            'flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-all -mb-px',
            activeTab === 'policies'
              ? 'border-orange-500 text-orange-400 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          )}
        >
          <Sliders className="w-4 h-4" />
          <span>Policies & Support</span>
        </button>
      </div>

      {/* TAB 1: SCHEDULE (Weekly Operating Hours + Holiday Overrides) */}
      {activeTab === 'schedule' && (
        <div className="space-y-10 pt-2">
          {/* 1. Weekly Operating Hours */}
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Weekly Operating Hours</h2>
              <p className="text-xs text-slate-400 mt-1">
                Set normal open and close hours for each day of the week in 24-hour format (Africa/Lagos time).
              </p>
            </div>

            <div className="divide-y divide-slate-800/60 border-y border-slate-800/60">
              {(Object.keys(DAY_LABELS) as WeekDayKey[]).map((day) => {
                const config = weeklySchedule[day];
                const isClosed = config === 'closed';

                return (
                  <div key={day} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="w-36">
                      <span className="font-medium text-slate-200 text-sm">{DAY_LABELS[day]}</span>
                    </div>

                    <div className="flex items-center gap-4 flex-1 justify-end">
                      <button
                        type="button"
                        onClick={() => handleDayToggle(day)}
                        className={cn(
                          'px-3 py-1 text-xs rounded font-medium border transition-colors',
                          isClosed
                            ? 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                        )}
                      >
                        {isClosed ? 'Closed All Day' : 'Open'}
                      </button>

                      {!isClosed && (
                        <div className="flex items-center gap-2 text-sm text-slate-300">
                          <Input
                            type="time"
                            value={config.open}
                            onChange={(e) => handleDayHoursChange(day, 'open', e.target.value)}
                            className="w-28 bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-xs"
                          />
                          <span className="text-slate-500">to</span>
                          <Input
                            type="time"
                            value={config.close}
                            onChange={(e) => handleDayHoursChange(day, 'close', e.target.value)}
                            className="w-28 bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Holiday & Special Date Overrides */}
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-100">Holiday & Special Date Overrides</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Specify one-off exceptions such as public holidays or early closures for specific calendar dates.
                </p>
              </div>

              {!showAddOverride && (
                <Button
                  onClick={() => setShowAddOverride(true)}
                  size="sm"
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1.5" />
                  Add Override
                </Button>
              )}
            </div>

            {/* Add Override Form */}
            {showAddOverride && (
              <div className="bg-[#141a29] border border-slate-700/60 rounded-lg p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-orange-400 uppercase tracking-wider">New Date Override</h3>
                  <button
                    onClick={() => setShowAddOverride(false)}
                    className="text-slate-500 hover:text-slate-300 text-xs"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-slate-400 block mb-1.5">Date (YYYY-MM-DD)</label>
                    <Input
                      type="date"
                      value={newOverrideDate}
                      onChange={(e) => setNewOverrideDate(e.target.value)}
                      className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-xs text-slate-400 block mb-1.5">Operating Status</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setNewOverrideClosed(true)}
                        className={cn(
                          'flex-1 py-1.5 text-xs rounded border font-medium transition-colors',
                          newOverrideClosed
                            ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                            : 'bg-[#1a1f2e] text-slate-400 border-slate-700/60'
                        )}
                      >
                        Closed All Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewOverrideClosed(false)}
                        className={cn(
                          'flex-1 py-1.5 text-xs rounded border font-medium transition-colors',
                          !newOverrideClosed
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-[#1a1f2e] text-slate-400 border-slate-700/60'
                        )}
                      >
                        Custom Hours
                      </button>
                    </div>
                  </div>
                </div>

                {!newOverrideClosed && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs text-slate-400 block mb-1.5">Open Time</label>
                      <Input
                        type="time"
                        value={newOverrideOpen}
                        onChange={(e) => setNewOverrideOpen(e.target.value)}
                        className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1.5">Close Time</label>
                      <Input
                        type="time"
                        value={newOverrideClose}
                        onChange={(e) => setNewOverrideClose(e.target.value)}
                        className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-xs"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs text-slate-400 block mb-1.5">Reason / Note (Optional)</label>
                  <Input
                    type="text"
                    value={newOverrideNote}
                    onChange={(e) => setNewOverrideNote(e.target.value)}
                    placeholder="e.g. Easter Holiday, Facility Maintenance"
                    className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-xs"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAddOverride(false)}
                    className="text-slate-400 text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleAddOverride}
                    className="bg-orange-500 hover:bg-orange-600 text-slate-950 text-xs font-semibold"
                  >
                    Confirm Override
                  </Button>
                </div>
              </div>
            )}

            {/* Overrides Table */}
            {overrides.length === 0 ? (
              <div className="py-6 text-slate-500 text-xs border-y border-slate-800/60 text-center">
                No holiday overrides configured. Normal weekly schedules apply every day.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 border-y border-slate-800/60">
                {overrides.map((ov) => (
                  <div key={ov.date} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Badge className="bg-slate-800 text-slate-200 border-slate-700 text-xs font-mono">
                        {ov.date}
                      </Badge>
                      <div>
                        <span className="text-sm font-medium text-slate-200">
                          {ov.closed ? (
                            <span className="text-rose-400 font-semibold">Closed</span>
                          ) : (
                            <span className="text-emerald-400">
                              Open {ov.open} - {ov.close}
                            </span>
                          )}
                        </span>
                        {ov.note && <span className="text-xs text-slate-400 ml-2">({ov.note})</span>}
                      </div>
                    </div>

                    <button
                      onClick={() => handleDeleteOverride(ov.date)}
                      className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors"
                      title="Remove override"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: POLICIES & SUPPORT */}
      {activeTab === 'policies' && (
        <div className="space-y-8 pt-2">
          {/* Day Counting Mode */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2.5">
                  Day Counting Mode
                  <Badge
                    variant={dayCountingMode === 'ATTENDANCE_DAYS' ? 'warning' : 'outline'}
                    className="text-[11px]"
                  >
                    {dayCountingMode === 'ATTENDANCE_DAYS' ? 'Attendance Days' : 'Calendar Days'}
                  </Badge>
                </h2>
              </div>

              <ToggleSwitch
                checked={dayCountingMode === 'ATTENDANCE_DAYS'}
                onChange={(checked) => setDayCountingMode(checked ? 'ATTENDANCE_DAYS' : 'CALENDAR_DAYS')}
                label="Day Counting Mode Toggle"
              />
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              {dayCountingMode === 'ATTENDANCE_DAYS'
                ? 'Attendance Days Mode: Balance is only deducted on days the customer physically checks in at the workspace. Unused days roll over and remain valid until consumed.'
                : 'Calendar Days Mode: Days countdown consecutively from the day of first check-in, regardless of whether the customer visits. Ideal for fixed-period passes.'}
            </p>
          </div>

          <div className="border-t border-slate-800/80" />

          {/* Late Arrival Policy */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2.5">
                  Late Arrival Check-in Policy (Hourly Passes)
                  <Badge
                    variant={lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK' ? 'success' : 'danger'}
                    className="text-[11px]"
                  >
                    {lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK' ? 'Allow with Acknowledgement' : 'Block Late Check-in'}
                  </Badge>
                </h2>
              </div>

              <ToggleSwitch
                checked={lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK'}
                onChange={(checked) =>
                  setLateHourlyPolicy(checked ? 'ALLOW_SHORTENED_WITH_ACK' : 'BLOCK_LATE_ACTIVATION')
                }
                label="Late Hourly Policy Toggle"
              />
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl">
              {lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK'
                ? 'Allow Shortened Session: Customers checking in near closing time can proceed if they acknowledge that their session will terminate when the workspace closes.'
                : 'Block Late Check-in: The system strictly prevents starting an hourly pass if the remaining operating hours before closing are shorter than the plan duration.'}
            </p>
          </div>

          <div className="border-t border-slate-800/80" />

          {/* Receiving Bank Account - Single working account */}
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-orange-400" />
                Receiving Bank Account
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                The primary bank account displayed to customers for bank transfers during checkout.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Bank Name</label>
                <Input
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. Zenith Bank"
                  className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Account Name</label>
                <Input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="e.g. Megatrons Hub Ltd"
                  className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Account Number</label>
                <Input
                  type="text"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="e.g. 1012345678"
                  className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-sm font-mono tracking-wider"
                />
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800/80" />

          {/* Customer Support Contacts */}
          <div className="space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-100">Customer Support Contacts</h2>
              <p className="text-xs text-slate-400 mt-1">
                Public support contact information displayed across customer portals and receipts.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Support Email</label>
                <Input
                  type="email"
                  value={support.email || ''}
                  onChange={(e) => setSupport((s) => ({ ...s, email: e.target.value }))}
                  placeholder="support@megatrons.ng"
                  className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">Phone Number</label>
                <Input
                  type="text"
                  value={support.phone || ''}
                  onChange={(e) => setSupport((s) => ({ ...s, phone: e.target.value }))}
                  placeholder="+234 800 000 0000"
                  className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-400 block mb-1.5">WhatsApp Line</label>
                <Input
                  type="text"
                  value={support.whatsapp || ''}
                  onChange={(e) => setSupport((s) => ({ ...s, whatsapp: e.target.value }))}
                  placeholder="+234 916 108 6158"
                  className="bg-[#1a1f2e] border-slate-700/60 text-slate-100 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Save Confirmation Modal */}
      <Dialog open={showConfirmModal} onClose={() => !saving && setShowConfirmModal(false)} className="max-w-md w-full">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-slate-100">
            <Save className="w-5 h-5 text-orange-400" />
            Save Configuration Changes?
          </DialogTitle>
        </DialogHeader>

        <DialogBody className="space-y-4 py-4 text-sm text-slate-300">
          <p>
            Are you sure you want to save these changes? The new settings will immediately take effect across the API, staff console, and customer portal.
          </p>

          <div className="bg-[#141a29] border border-slate-700/60 rounded-lg p-3.5 space-y-2 text-xs">
            <div className="flex justify-between items-center text-slate-400">
              <span>Day Counting:</span>
              <span className="font-semibold text-slate-200">
                {dayCountingMode === 'ATTENDANCE_DAYS' ? 'Attendance Days' : 'Calendar Days'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Late Arrival Policy:</span>
              <span className="font-semibold text-slate-200">
                {lateHourlyPolicy === 'ALLOW_SHORTENED_WITH_ACK' ? 'Allow with Acknowledgement' : 'Block Late Check-in'}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Receiving Bank:</span>
              <span className="font-semibold text-slate-200 font-mono">
                {bankName} ({accountNumber})
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-400">
              <span>Holiday Overrides:</span>
              <span className="font-semibold text-slate-200">
                {overrides.length} scheduled
              </span>
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => setShowConfirmModal(false)}
            disabled={saving}
            className="text-slate-400 hover:text-slate-200 text-xs"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveAll}
            disabled={saving}
            className="bg-orange-500 hover:bg-orange-600 text-slate-950 text-xs font-semibold"
          >
            {saving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                Saving...
              </>
            ) : (
              'Yes, Save Changes'
            )}
          </Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}
