import { ChartColumn, ConciergeBell, CreditCard, History, Package, Settings, Users, type LucideIcon } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  group: 'operate' | 'manage';
  /** A live count beside the item: payments waiting for review, or hourly passes ending within 15 minutes. */
  badge?: 'payments' | 'ending';
}

export const NAV: NavItem[] = [
  { id: 'desk', label: 'Desk', href: '/desk', icon: ConciergeBell, group: 'operate', badge: 'ending' },
  { id: 'payments', label: 'Payments', href: '/payments', icon: CreditCard, group: 'operate', badge: 'payments' },
  { id: 'customers', label: 'Customers', href: '/customers', icon: Users, group: 'operate' },
  { id: 'history', label: 'History', href: '/history', icon: History, group: 'operate' },
  { id: 'catalogue', label: 'Catalogue', href: '/catalogue', icon: Package, group: 'manage' },
  { id: 'reports', label: 'Reports', href: '/reports', icon: ChartColumn, group: 'manage' },
  { id: 'settings', label: 'Settings', href: '/settings', icon: Settings, group: 'manage' },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
