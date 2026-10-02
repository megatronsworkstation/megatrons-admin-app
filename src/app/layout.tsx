import type { Metadata } from 'next';
import './globals.css';
import { StaffAuthProvider } from '@/context/StaffAuthContext';

export const metadata: Metadata = {
  title: 'Megatron Staff Console',
  description: 'Internal Admin Dashboard — Megatron Workstation',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">
        <StaffAuthProvider>{children}</StaffAuthProvider>
      </body>
    </html>
  );
}
