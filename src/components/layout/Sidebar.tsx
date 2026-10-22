'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  CreditCard,
  ClipboardList,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Zap,
  Package,
  Settings,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStaffAuth } from '@/context/StaffAuthContext';

const NAV_ITEMS = [
  { href: '/desk', label: 'Desk', icon: LayoutDashboard },
  { href: '/payments', label: 'Payments', icon: CreditCard },
  { href: '/sessions', label: 'Sessions', icon: ClipboardList },
  { href: '/catalogue', label: 'Catalogue', icon: Package },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const { staff, logout } = useStaffAuth();

  return (
    <aside
      className={cn(
        'flex flex-col h-full bg-[#111827] border-r border-slate-800 transition-all duration-300',
        collapsed ? 'w-16' : 'w-[220px]'
      )}
    >
      {/* Logo & Toggle */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center gap-3 px-4 py-5 border-b border-slate-800 w-full hover:bg-slate-800/50 transition-colors group cursor-pointer text-left focus:outline-none"
        title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
      >
        <div className="relative flex-shrink-0 w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center overflow-hidden">
          {/* Default Logo */}
          <div className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 group-hover:opacity-0">
            <Zap size={16} className="text-white" />
          </div>
          {/* Hover Icon */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 bg-orange-600">
            {collapsed ? (
              <ChevronRight size={18} className="text-white" />
            ) : (
              <ChevronLeft size={18} className="text-white" />
            )}
          </div>
        </div>
        {!collapsed && (
          <div>
            <div className="text-sm font-bold text-white leading-none">Megatron</div>
            <div className="text-xs text-slate-500 mt-0.5">Staff Console</div>
          </div>
        )}
      </button>

      {/* Nav */}
      <nav className="flex-1 py-4 space-y-1 px-2">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(href + '/');
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all group',
                active
                  ? 'bg-orange-500/20 text-orange-400 font-semibold'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              )}
              title={collapsed ? label : undefined}
            >
              <Icon size={18} className="flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Segment: Settings & Logout */}
      <div className="border-t border-slate-800 px-2 py-2.5 space-y-1">
        <Link
          href="/settings"
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all',
            pathname === '/settings' || pathname.startsWith('/settings/')
              ? 'bg-orange-500/20 text-orange-400 font-semibold'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          )}
          title={collapsed ? 'Settings' : undefined}
        >
          <Settings size={18} className="flex-shrink-0" />
          {!collapsed && <span>Settings</span>}
        </Link>

        <button
          onClick={logout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-slate-400 hover:bg-slate-800 hover:text-red-400 transition-all"
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={18} className="flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
