'use client';

import { usePathname } from 'next/navigation';
import { ViewTransition } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';
import { CommandPalette } from '@/components/command/command-palette';
import { CustomerPanel } from '@/components/customer/customer-panel';
import { SellDialog } from '@/components/sell/sell-dialog';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { useMediaQuery } from '@/lib/device';
import { useCustomerParam, usePalette } from '@/lib/ui-state';
import { InstallHint } from './install-hint';
import { Rail, Sidebar, TabBar } from './navigation';
import { StatusBanners } from './status-banners';
import { TopBar } from './top-bar';

/**
 * Desktop: sidebar + content + customer panel column.
 * Tablet: touch rail; the panel is a column in landscape and a bottom sheet in portrait.
 * Phone: content + floating tab bar; the panel is a full-height sheet.
 * Navigation switches in CSS (pointer type and width), so there is no flash on load.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [customerId, setCustomerId] = useCustomerParam();
  const setPalette = usePalette((s) => s.setOpen);
  const wide = useMediaQuery('(min-width: 1100px)', true);
  useHotkeys('mod+k', (e) => {
    e.preventDefault();
    setPalette(true);
  }, { enableOnFormTags: true });

  const close = () => setCustomerId(null);

  return (
    <div className="flex h-dvh overflow-hidden bg-bg">
      <div className="hidden h-full lg:fine:flex">
        <Sidebar />
      </div>
      <div className="hidden h-full md:flex lg:fine:hidden">
        <Rail />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <StatusBanners />
        <InstallHint />
        <div className="hidden md:block">
          <TopBar />
        </div>
        <div className="flex min-h-0 flex-1">
          <main id="main" className="min-w-0 flex-1 overflow-y-auto overscroll-contain pb-28 md:pb-0">
            {/* Keyed by path so each screen change runs a short cross-fade (layouts persist otherwise). */}
            <ViewTransition key={pathname} enter="screen-in" exit="screen-out" default="none">
              <div>{children}</div>
            </ViewTransition>
          </main>
          {customerId && wide ? (
            <aside aria-label="Customer" className="flex w-[440px] shrink-0 animate-panel-in flex-col border-l border-line bg-surface xl:w-[460px]">
              <CustomerPanel key={customerId} customerId={customerId} onClose={close} />
            </aside>
          ) : null}
        </div>
      </div>
      <div className="md:hidden">
        <TabBar />
      </div>
      {customerId && !wide ? (
        <ResponsiveDialog isOpen onOpenChange={(open) => !open && close()} title="Customer" bare>
          <CustomerPanel key={customerId} customerId={customerId} onClose={close} />
        </ResponsiveDialog>
      ) : null}
      <CommandPalette />
      <SellDialog />
    </div>
  );
}
