import type { Metadata } from 'next';
import './globals.css';
import { StaffAuthProvider } from '@/context/StaffAuthContext';
import { AdminRealtimeProvider } from '@/context/AdminRealtimeContext';

export const metadata: Metadata = {
  title: 'Megatron Staff Console',
  description: 'Internal Admin Dashboard — Megatron Workstation',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <StaffAuthProvider>
          <AdminRealtimeProvider>{children}</AdminRealtimeProvider>
        </StaffAuthProvider>
      </body>
    </html>
  );
}
