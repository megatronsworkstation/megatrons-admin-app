'use client';

import { usePathname } from 'next/navigation';
import { ViewTransition } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { CommandPalette } from '@/components/command/command-palette';
import { CustomerPanel } from '@/components/customer/customer-panel';
import { CustomerProfilePanel } from '@/components/customers/customer-sidebar';
import { SellDialog } from '@/components/sell/sell-dialog';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { useMediaQuery } from '@/lib/device';
import { useCustomerParam, usePalette } from '@/lib/ui-state';
import { cn } from '@/lib/utils';
import { InstallHint } from './install-hint';
import { Sidebar, TabBar } from './navigation';
import { StatusBanners } from './status-banners';
import { toast } from 'sonner';
import { useAdminEvents, type AdminEvent } from '@/lib/realtime';

/**
 * Tablet and desktop: the original sidebar (collapsible) + content + the customer panel as a column when wide.
 * Phone: content + floating tab bar; the customer panel is a full-height sheet.
 * Navigation switches in CSS, so there is no flash on load.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [customerId, setCustomerId] = useCustomerParam();
  useAdminEvents((event: AdminEvent) => {
    if (event.type === 'CUSTOMER_PING') {
      const name = (event.payload?.userName as string) || 'A member';
      toast('🔔 Customer Assistance Needed', {
        description: `${name} is calling for attention at the front desk.`,
        duration: 10000,
      });
    }
  });
  const setPalette = usePalette((s) => s.setOpen);
  const wide = useMediaQuery('(min-width: 1100px)', true);
  useHotkeys('mod+k', (e) => {
    e.preventDefault();
    setPalette(true);
  }, { enableOnFormTags: true });

  const close = () => setCustomerId(null);
  const isCustomersPage = pathname === '/customers' || pathname?.startsWith('/customers/');
  const isPaymentsPage = pathname === '/payments' || pathname?.startsWith('/payments/');

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <div className="hidden h-full md:flex">
        <Sidebar />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <StatusBanners />
        <InstallHint />
        <div className="flex min-h-0 flex-1">
          <main
            id="main"
            className={cn(
              'min-w-0 flex-1 pb-28 md:pb-0',
              isPaymentsPage ? 'flex h-full flex-col overflow-hidden' : 'overflow-y-auto overscroll-contain',
            )}
          >
            {/* Keyed by path so each screen change runs a short cross-fade (layouts persist otherwise). */}
            <ViewTransition key={pathname} enter="screen-in" exit="screen-out" default="none">
              <div className={cn('h-full', isPaymentsPage && 'flex min-h-0 flex-1 flex-col')}>{children}</div>
            </ViewTransition>
          </main>
          {customerId && wide ? (
            <aside
              aria-label="Customer"
              className={cn(
                'flex shrink-0 animate-panel-in flex-col border-l border-line bg-surface',
                isCustomersPage ? 'w-[480px] xl:w-[520px]' : 'w-[440px] xl:w-[460px]',
              )}
            >
              {isCustomersPage ? (
                <CustomerProfilePanel key={customerId} customerId={customerId} onClose={close} />
              ) : (
                <CustomerPanel key={customerId} customerId={customerId} onClose={close} />
              )}
            </aside>
          ) : null}
        </div>
      </div>
      <div className="md:hidden">
        <TabBar />
      </div>
      {customerId && !wide ? (
        <ResponsiveDialog isOpen onOpenChange={(open) => !open && close()} title="Customer" bare>
          {isCustomersPage ? (
            <CustomerProfilePanel key={customerId} customerId={customerId} onClose={close} />
          ) : (
            <CustomerPanel key={customerId} customerId={customerId} onClose={close} />
          )}
        </ResponsiveDialog>
      ) : null}
      <CommandPalette />
      <SellDialog />
    </div>
  );
}
