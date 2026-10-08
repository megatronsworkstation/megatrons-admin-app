'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'staff';
  workstationLocation: string;
}

const INITIAL_MOCK_STAFF: StaffUser = {
  id: 'stf_dev_001',
  name: 'Joseph Taiwo',
  email: 'staff@megatronsworkstation.com',
  role: 'admin',
  workstationLocation: 'Main Hub',
};

interface StaffAuthContextType {
  staff: StaffUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const StaffAuthContext = createContext<StaffAuthContextType | undefined>(undefined);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<StaffUser | null>(null);

  useEffect(() => {
    if (document.cookie.includes('megatron_staff_token')) {
      setStaff(INITIAL_MOCK_STAFF);
    }
  }, []);

  const login = async (email: string, pass: string) => {
    // Hardcoded credentials for the base admin for now
    if (email !== INITIAL_MOCK_STAFF.email || pass !== 'admin123') {
      throw new Error('Invalid credentials');
    }
    document.cookie = "megatron_staff_token=mock_token_123; path=/; max-age=86400;";
    setStaff(INITIAL_MOCK_STAFF);
  };

  const logout = () => {
    document.cookie = "megatron_staff_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;";
    setStaff(null);
    window.location.href = '/login';
  };

  return (
    <StaffAuthContext.Provider
      value={{
        staff,
        isAuthenticated: !!staff,
        login,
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
