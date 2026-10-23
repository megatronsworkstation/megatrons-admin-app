'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Laptop,
  CreditCard,
  Users,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Moon,
  Package,
  ChartNoAxesCombined,
  Sun,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStaffAuth } from '@/context/StaffAuthContext';

const NAV_ITEMS = [
  { href: '/desk', label: 'Desk', icon: Laptop },
  { href: '/payments', label: 'Payments', icon: CreditCard },
  { href: '/sessions', label: 'Sessions', icon: Users },
  { href: '/catalogue', label: 'Catalogue', icon: Package },
  { href: '/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
];

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const pathname = usePathname();
  const { staff, logout } = useStaffAuth();

  useEffect(() => {
    const isDark = window.localStorage.getItem('dashboard-theme') === 'dark';
    setIsDarkMode(isDark);
    document.documentElement.classList.toggle('dark', isDark);

    return () => document.documentElement.classList.remove('dark');
  }, []);

  const toggleTheme = () => {
    const nextIsDark = !isDarkMode;
    setIsDarkMode(nextIsDark);
    document.documentElement.classList.toggle('dark', nextIsDark);
    window.localStorage.setItem('dashboard-theme', nextIsDark ? 'dark' : 'light');
  };

  return (
    <aside
      className={cn(
        'flex flex-col h-full bg-[#1A2E22] border-r border-white/15 transition-all duration-300 text-white',
        collapsed ? 'w-16' : 'w-[220px]'
      )}
    >
      {/* Logo & Toggle */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="flex items-center gap-3 px-4 py-5 border-b border-white/15 w-full hover:bg-white/10 transition-colors group cursor-pointer text-left focus:outline-none"
        title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
      >
        <div className="relative flex-shrink-0 w-8 h-8 flex items-center justify-center overflow-hidden">
          <Image src="/logo.png" alt="Megatron logo" width={32} height={32} className="object-contain" />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100 bg-[#1A2E22]">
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
            <div className="text-xs text-white/70 mt-0.5">Staff Console</div>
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
                  ? 'bg-white/15 text-white font-semibold'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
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
        <div className="px-4 py-3 border-t border-white/15">
          <div className="text-xs text-white truncate">{staff.name}</div>
          <div className="text-xs text-white/70 capitalize">{staff.role}</div>
        </div>
      )}

      {/* Actions */}
      <div className="px-2 pb-4 space-y-4">
        <button
          onClick={toggleTheme}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-white/75 hover:bg-white/10 hover:text-white transition-all"
          title={collapsed ? (isDarkMode ? 'Switch to light mode' : 'Switch to dark mode') : undefined}
          aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDarkMode ? <Sun size={18} className="flex-shrink-0" /> : <Moon size={18} className="flex-shrink-0" />}
          {!collapsed && <span>{isDarkMode ? 'Light mode' : 'Dark mode'}</span>}
        </button>
        <button
          onClick={logout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm text-white/75 hover:bg-white/10 hover:text-white transition-all"
          title={collapsed ? 'Logout' : undefined}
        >
          <LogOut size={18} className="flex-shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
