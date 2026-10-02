'use client';

import React, { createContext, useContext, useState } from 'react';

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
  login: (password: string) => Promise<void>;
  logout: () => void;
}

const StaffAuthContext = createContext<StaffAuthContextType | undefined>(undefined);

export function StaffAuthProvider({ children }: { children: React.ReactNode }) {
  const [staff, setStaff] = useState<StaffUser | null>(INITIAL_MOCK_STAFF);

  const login = async (_pass: string) => {
    setStaff(INITIAL_MOCK_STAFF);
  };

  const logout = () => {
    setStaff(null);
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
