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
        'app-taskbar flex flex-col h-full bg-[#002b1a] border-r border-green-950 transition-all duration-300',
        collapsed ? 'w-16' : 'w-[220px]'
      )}
    >
      {/* Logo & Toggle */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center gap-3 px-4 py-5 border-b border-green-950 w-full hover:bg-white/10 transition-colors group cursor-pointer text-left focus:outline-none"
        title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
      >
        <div className="relative flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden">
          {/* Default Logo */}
          <div className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 group-hover:opacity-0">
            <img src="/logo.png" alt="Megatron-logo" className="h-full w-full object-contain" />
          </div>
          {/* Hover Icon */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            {collapsed ? (
              <ChevronRight size={18} className="text-[var(--foreground)]" />
            ) : (
              <ChevronLeft size={18}    className="text-[var(--foreground)]" />
            )}
          </div>
        </div>
        {!collapsed && (
          <div>
            <div className="text-sm font-bold text-white leading-none">Megatron</div>
            <div className="text-xs t mt-0.5 text-white">Staff Console</div>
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
                  ? 'bg-green-500/20 text-green-400 font-semibold'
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

      {/* Staff info */}
      {!collapsed && staff && (
        <div className="px-4 py-3 border-t border-slate-800">
          <div className="text-xs text-white truncate">{staff.name}</div>
          <div className="text-xs text-white capitalize">{staff.role}</div>
        </div>
      )}

      {/* Actions */}
      <div className="px-2 pb-4 space-y-1">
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
