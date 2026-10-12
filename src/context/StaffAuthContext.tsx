'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { fetchApi } from '@/lib/api';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'staff';
  workstationLocation: string;
}

interface StaffAuthContextType {
  staff: StaffUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
}

const StaffAuthContext = createContext<StaffAuthContextType | undefined>(undefined);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<StaffUser | null>(null);

  useEffect(() => {
    async function resolveCurrentStaff() {
      try {
        const profile = await fetchApi<{
          id: string;
          name: string | null;
          email: string;
          role: string;
        }>('/me');
        if (profile && (profile.role === 'ADMIN' || profile.role === 'admin')) {
          setStaff({
            id: profile.id,
            name: profile.name || 'Admin',
            email: profile.email,
            role: 'admin',
            workstationLocation: 'Main Hub',
          });
        } else {
          setStaff(null);
          if (profile) {
            logout();
          }
        }
      } catch {
        setStaff(null);
      }
    }

    resolveCurrentStaff();
  }, []);

  const loginWithGoogle = async () => {
    try {
      const returnUrl = typeof window !== 'undefined' ? `${window.location.origin}/desk` : '/desk';
      const res = await fetchApi<{ url: string }>(`/auth/oauth/google/url?intent=LOGIN&returnPath=${encodeURIComponent(returnUrl)}`);
      if (res?.url) {
        window.location.href = res.url;
      }
    } catch (e) {
      console.error('Failed to start Google sign-in', e);
      throw e;
    }
  };

  const login = async (_email: string, _pass: string) => {
    throw new Error('Password authentication is disabled. Please sign in with your authorized admin Google account.');
  };

  const logout = () => {
    fetchApi('/auth/logout', { method: 'POST' }).catch(() => {});
    document.cookie = 'mg_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;';
    document.cookie = '__Host-mg_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;';
    document.cookie = 'megatron_staff_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;';
    setStaff(null);
    window.location.href = '/login';
  };

  return (
    <StaffAuthContext.Provider
      value={{
        staff,
        isAuthenticated: !!staff,
        login,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </StaffAuthContext.Provider>
  );
}

export const useStaffAuth = () => {
  const context = useContext(StaffAuthContext);
  if (!context) {
    throw new Error('useStaffAuth must be used within a StaffAuthProvider');
  }
  return context;
};
