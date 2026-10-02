'use client';

import React, { useState } from 'react';
import { Download, Clock, Search, Filter } from 'lucide-react';
import { MOCK_SESSION_LOGS } from '@/lib/mock-data';
import type { SessionLog, SessionStatus } from '@/types/admin';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { format, formatDistanceToNow } from 'date-fns';

const STATUS_BADGE: Record<SessionStatus, React.ReactNode> = {
  ongoing: <Badge variant="success">Ongoing</Badge>,
  completed: <Badge variant="muted">Completed</Badge>,
  paused: <Badge variant="warning">Paused</Badge>,
  extended: <Badge variant="default">Extended</Badge>,
};

export default function SessionsPage() {
  const [logs] = useState<SessionLog[]>(MOCK_SESSION_LOGS);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<SessionStatus | 'all'>('all');

  const filtered = logs.filter((log) => {
    const matchesSearch =
      !search ||
      log.customerName.toLowerCase().includes(search.toLowerCase()) ||
      log.phone.includes(search);
    const matchesStatus = statusFilter === 'all' || log.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalDuration = logs
    .filter((l) => l.durationMinutes)
    .reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);

  const handleExportCSV = () => {
    const headers = ['Customer', 'Phone', 'Plan', 'Check-In', 'Check-Out', 'Duration (min)', 'Status', 'Authorized By'];
    const rows = filtered.map((log) => [
      log.customerName,
      log.phone,
      log.planName,
      format(new Date(log.checkInTime), 'yyyy-MM-dd HH:mm'),
      log.checkOutTime ? format(new Date(log.checkOutTime), 'yyyy-MM-dd HH:mm') : '',
      log.durationMinutes ?? '',
      log.status,
      log.authorizedBy,
    ]);
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sessions-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Session Logs</h1>
          <p className="text-sm text-slate-500 mt-0.5">Attendance audit trail and historical check-in records</p>
        </div>
        <Button variant="outline" onClick={handleExportCSV}>
          <Download size={14} /> Export CSV
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <p className="text-xs text-slate-500">Total Sessions (today)</p>
          <p className="text-3xl font-bold text-slate-100 mt-1">{logs.length}</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <p className="text-xs text-slate-500">Active Right Now</p>
          <p className="text-3xl font-bold text-green-400 mt-1">
            {logs.filter((l) => l.status === 'ongoing').length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] p-4">
          <p className="text-xs text-slate-500">Total Time Logged</p>
          <p className="text-3xl font-bold text-orange-400 mt-1">
            {Math.round(totalDuration / 60)}h
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <Input
            className="pl-9"
            placeholder="Search by name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={14} className="text-slate-500" />
          {(['all', 'ongoing', 'completed', 'paused', 'extended'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                statusFilter === s
                  ? 'bg-orange-500 text-white'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-700/60 bg-[#1a1f2e] overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700/60">
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Customer</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Plan</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Check-In</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Check-Out</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Duration</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Status</th>
              <th className="text-left px-4 py-3 text-xs text-slate-500 font-semibold uppercase tracking-wider">Authorized By</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((log, i) => (
              <tr
                key={log.logId}
                className={`border-b border-slate-800/60 last:border-0 hover:bg-slate-800/20 transition-colors ${
                  i % 2 === 0 ? '' : 'bg-slate-900/20'
                }`}
              >
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-200">{log.customerName}</p>
                  <p className="text-xs text-slate-500">{log.phone}</p>
                </td>
                <td className="px-4 py-3 text-slate-400 text-sm">{log.planName}</td>
                <td className="px-4 py-3">
                  <p className="text-slate-300 text-sm">{format(new Date(log.checkInTime), 'HH:mm')}</p>
                  <p className="text-xs text-slate-500">{formatDistanceToNow(new Date(log.checkInTime))} ago</p>
                </td>
                <td className="px-4 py-3 text-slate-400 text-sm">
                  {log.checkOutTime ? format(new Date(log.checkOutTime), 'HH:mm') : '—'}
                </td>
                <td className="px-4 py-3">
                  {log.durationMinutes ? (
                    <span className="flex items-center gap-1 text-slate-300 text-sm">
                      <Clock size={12} className="text-slate-500" />
                      {Math.floor(log.durationMinutes / 60)}h {log.durationMinutes % 60}m
                    </span>
                  ) : (
                    <span className="text-slate-600">—</span>
                  )}
                </td>
                <td className="px-4 py-3">{STATUS_BADGE[log.status]}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{log.authorizedBy}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-slate-500 text-sm">No session records match your search</div>
        )}
      </div>
    </>
  );
}
