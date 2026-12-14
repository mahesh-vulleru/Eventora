import React, { createContext, useContext, useState } from 'react';
import type { AuthUser, UserRole } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  loginAsDemoRole: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEMO_USERS: Record<UserRole, AuthUser> = {
  customer: {
    id: 'demo-customer-1',
    name: 'Aarav Sharma',
    email: 'aarav.customer@eventora.app',
    role: 'customer',
  },
  organizer: {
    id: 'demo-organizer-1',
    name: 'Nova Live Events',
    email: 'team@novalive.eventora.app',
    role: 'organizer',
  },
  admin: {
    id: 'demo-admin-1',
    name: 'Mahesh Vulleru',
    email: 'admin@eventora.app',
    role: 'admin',
  },
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const savedRole = localStorage.getItem('eventora_demo_role') as UserRole | null;
    return savedRole && DEMO_USERS[savedRole] ? DEMO_USERS[savedRole] : null;
  });

  const loginAsDemoRole = (role: UserRole) => {
    localStorage.setItem('eventora_demo_role', role);
    setUser(DEMO_USERS[role]);
  };

  const logout = () => {
    localStorage.removeItem('eventora_demo_role');
    localStorage.removeItem('eventora_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        loginAsDemoRole,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
};
