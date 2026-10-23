import { Sidebar } from '@/components/layout/Sidebar';
import { QuickSearchDialog } from '@/components/desk/QuickSearchDialog';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-[var(--background)]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
      {/* Global quick search — always mounted */}
      <QuickSearchDialog />
    </div>
  );
}
