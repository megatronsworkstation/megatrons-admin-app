import { ChartColumn, ClipboardList, CreditCard, LayoutDashboard, Package, Settings, Users, type LucideIcon } from 'lucide-react';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** A live count beside the item: payments waiting for review, or hourly passes ending within 15 minutes. */
  badge?: 'payments' | 'ending';
}

/** The original staff console's sidebar, in its order, plus Customers. Settings sits at the bottom. */
export const NAV: NavItem[] = [
  { id: 'desk', label: 'Desk', href: '/desk', icon: LayoutDashboard, badge: 'ending' },
  { id: 'payments', label: 'Payments', href: '/payments', icon: CreditCard, badge: 'payments' },
  { id: 'sessions', label: 'Sessions', href: '/sessions', icon: ClipboardList },
  { id: 'customers', label: 'Customers', href: '/customers', icon: Users },
  { id: 'catalogue', label: 'Catalogue', href: '/catalogue', icon: Package },
  { id: 'analytics', label: 'Analytics', href: '/analytics', icon: ChartColumn },
];

export const SETTINGS: NavItem = { id: 'settings', label: 'Settings', href: '/settings', icon: Settings };

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
