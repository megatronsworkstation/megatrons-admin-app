'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useStaffAuth } from '@/context/StaffAuthContext';
import { Sidebar } from '@/components/layout/Sidebar';
import { QuickSearchDialog } from '@/components/desk/QuickSearchDialog';
import { Loader2 } from 'lucide-react';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { staff, isAuthenticated, isLoading } = useStaffAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  // While resolving authorization, show clean dark loading screen
  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#0f1117]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
          <p className="text-sm font-medium text-slate-400">Verifying authorization...</p>
        </div>
      </div>
    );
  }

  // If unauthenticated, render nothing while redirecting to /login
  if (!isAuthenticated || !staff) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0f1117]">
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
