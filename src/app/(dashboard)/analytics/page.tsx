'use client';

import React from 'react';
import { BarChart3, TrendingUp, Users, Award, Clock, Crown, Medal } from 'lucide-react';
import { MOCK_METRICS } from '@/lib/mock-data';
import { Card, CardHeader, CardTitle, CardBody } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatKoboToNaira } from '@/lib/utils';

const maxPeakCount = Math.max(...MOCK_METRICS.peakHours.map((h) => h.checkins));
const maxRevenue = Math.max(...MOCK_METRICS.weeklyRevenue.map((d) => d.revenueKobo));
const maxPlanCount = Math.max(...MOCK_METRICS.popularPlans.map((p) => p.count));

export default function AnalyticsPage() {
  const { popularPlans, highestPayingCustomers, peakHours, weeklyRevenue, avgStayMinutes } = MOCK_METRICS;

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-100">ANALYTICS</h1>
        <p className="text-sm text-slate-500 mt-0.5">Business intelligence & operational trends</p>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="rounded-xl border border-slate-700/60 bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <Users size={16} className="text-green-400" />
            <span className="text-xs text-slate-500">Live Occupancy</span>
          </div>
          <p className="text-3xl font-bold text-slate-100">{MOCK_METRICS.currentOccupancyCount}</p>
          <p className="text-xs text-slate-500 mt-1">{MOCK_METRICS.totalCheckInsToday} total today</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <Clock size={16} className="text-blue-400" />
            <span className="text-xs text-slate-500">Avg Stay</span>
          </div>
          <p className="text-3xl font-bold text-slate-100">{Math.floor(avgStayMinutes / 60)}h {avgStayMinutes % 60}m</p>
          <p className="text-xs text-slate-500 mt-1">per customer</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={16} className="text-[#1A2E22] dark:text-[#93e370]" />
            <span className="text-xs text-slate-500">Weekly Revenue</span>
          </div>
          <p className="text-2xl font-bold text-[#1A2E22] dark:text-[#93e370]">
            {formatKoboToNaira(weeklyRevenue.reduce((s, d) => s + d.revenueKobo, 0))}
          </p>
          <p className="text-xs text-slate-500 mt-1">this week</p>
        </div>
        <div className="rounded-xl border border-slate-700/60 bg-white p-4">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 size={16} className="text-purple-400" />
            <span className="text-xs text-slate-500">Pending Payments</span>
          </div>
          <p className="text-3xl font-bold text-amber-400">{MOCK_METRICS.pendingPaymentCount}</p>
          <p className="text-xs text-slate-500 mt-1">require action</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-5 mb-5">
        {/* Peak hours */}
        <Card>
          <CardHeader>
            <CardTitle>Peak Traffic Hours</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="flex items-end gap-1.5 h-36">
              {peakHours.map((h) => (
                <div key={h.hour} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-sm bg-[#1A2E22]/70 hover:bg-[#1A2E22] dark:bg-[#52D06D]/80 dark:hover:bg-[#52D06D] transition-colors"
                    style={{ height: `${(h.checkins / maxPeakCount) * 100}%` }}
                    title={`${h.checkins} check-ins`}
                  />
                  <span className="text-[10px] text-slate-500 rotate-0">{h.hour}</span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        {/* Weekly revenue */}
        <Card>
          <CardHeader>
            <CardTitle>Weekly Revenue</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="flex items-end gap-1.5 h-36">
              {weeklyRevenue.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-sm bg-green-500/60 hover:bg-green-500 transition-colors"
                    style={{ height: `${(d.revenueKobo / maxRevenue) * 100}%` }}
                    title={formatKoboToNaira(d.revenueKobo)}
                  />
                  <span className="text-[10px] text-slate-500">{d.day}</span>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Plan popularity */}
        <Card>
          <CardHeader>
            <CardTitle>Plan Popularity</CardTitle>
          </CardHeader>
          <CardBody className="space-y-3">
            {popularPlans.map((plan, i) => (
              <div key={plan.name}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    {i === 0 && <Award size={12} className="text-amber-400" />}
                    <span className="text-sm text-slate-300">{plan.name}</span>
                  </div>
                  <span className="text-sm text-slate-400 font-medium">{plan.count} sales</span>
                </div>
                <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1A2E22] dark:bg-[#52D06D] rounded-full transition-all"
                    style={{ width: `${(plan.count / maxPlanCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </CardBody>
        </Card>

        {/* Top customers */}
        <Card>
          <CardHeader>
            <CardTitle>Top Customers by Spend</CardTitle>
          </CardHeader>
          <CardBody>
            <div className="space-y-2">
              {highestPayingCustomers.map((customer, i) => (
                <div
                  key={customer.name}
                  className="flex items-center justify-between py-2 border-b border-slate-800/60 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    {i === 0 ? (
                      <Crown size={16} aria-label="Rank 1" className="text-[#D4AF37]" />
                    ) : i === 1 ? (
                      <Medal size={16} aria-label="Rank 2" className="text-[#cbd5e1]" />
                    ) : i === 2 ? (
                      <Medal size={16} aria-label="Rank 3" className="text-[#D97706]" />
                    ) : (
                      <span
                        className="text-sm font-bold text-slate-600 dark:text-slate-400"
                      >
                        #{i + 1}
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-medium text-slate-200">{customer.name}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[#1A2E22] dark:text-[#93e370]">
                      {formatKoboToNaira(customer.totalSpentKobo)}
                    </span>
                    {i === 0 && <Badge variant="warning">Top Spender</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
