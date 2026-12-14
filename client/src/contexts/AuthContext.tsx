import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { apiClient } from '@/services/api';
import type { ApiResponse, AuthUser, UserRole } from '@/types';

interface AuthCredentials {
  email: string;
  password: string;
}

interface AuthSession {
  token: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: AuthCredentials) => Promise<AuthUser>;
  register: (name: string, credentials: AuthCredentials) => Promise<AuthUser>;
  loginAsDemoRole: (role: Exclude<UserRole, 'customer'>) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const DEMO_USERS: Record<Exclude<UserRole, 'customer'>, AuthUser> = {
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

const saveSession = ({ token, user }: AuthSession): void => {
  localStorage.setItem('eventora_token', token);
  localStorage.setItem('eventora_user', JSON.stringify(user));
  localStorage.removeItem('eventora_demo_role');
};

const clearSession = (): void => {
  localStorage.removeItem('eventora_token');
  localStorage.removeItem('eventora_user');
};

const isUnauthorizedError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  error.status === 401;

const isAuthUser = (value: unknown): value is AuthUser => {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'role' in value &&
    (value.role === 'customer' || value.role === 'organizer' || value.role === 'admin')
  );
};

const readStoredUser = (): AuthUser | null => {
  const savedUser = localStorage.getItem('eventora_user');
  if (!savedUser) return null;

  try {
    const user: unknown = JSON.parse(savedUser);
    if (isAuthUser(user)) return user;
  } catch {
    clearSession();
  }

  clearSession();
  return null;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const sessionVersion = useRef(0);
  const [user, setUser] = useState<AuthUser | null>(() => {
    const token = localStorage.getItem('eventora_token');
    if (token) return readStoredUser();

    const savedRole = localStorage.getItem('eventora_demo_role');
    return savedRole === 'organizer' || savedRole === 'admin' ? DEMO_USERS[savedRole] : null;
  });
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem('eventora_token')));

  useEffect(() => {
    if (!localStorage.getItem('eventora_token')) return;

    let active = true;
    const requestVersion = sessionVersion.current;
    const restoreSession = async (): Promise<void> => {
      try {
        const response = await apiClient.get<ApiResponse<{ user: AuthUser }>>('/auth/me');
        const restoredUser = response.data.data?.user;
        if (!restoredUser) {
          if (active && requestVersion === sessionVersion.current) {
            clearSession();
            setUser(null);
          }
          return;
        }
        if (active && requestVersion === sessionVersion.current) {
          localStorage.setItem('eventora_user', JSON.stringify(restoredUser));
          setUser(restoredUser);
        }
      } catch (error) {
        if (
          active &&
          requestVersion === sessionVersion.current &&
          isUnauthorizedError(error)
        ) {
          clearSession();
          setUser(null);
        }
      } finally {
        if (active && requestVersion === sessionVersion.current) setIsLoading(false);
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = async ({ email, password }: AuthCredentials): Promise<AuthUser> => {
    const response = await apiClient.post<ApiResponse<AuthSession>>('/auth/login', {
      email,
      password,
    });
    const session = response.data.data;
    if (!session) throw new Error(response.data.message || 'Sign in failed.');
    sessionVersion.current += 1;
    saveSession(session);
    setUser(session.user);
    setIsLoading(false);
    return session.user;
  };

  const register = async (
    name: string,
    { email, password }: AuthCredentials
  ): Promise<AuthUser> => {
    const response = await apiClient.post<ApiResponse<AuthSession>>('/auth/register', {
      name,
      email,
      password,
    });
    const session = response.data.data;
    if (!session) throw new Error(response.data.message || 'Account creation failed.');
    sessionVersion.current += 1;
    saveSession(session);
    setUser(session.user);
    setIsLoading(false);
    return session.user;
  };

  const loginAsDemoRole = (role: Exclude<UserRole, 'customer'>): void => {
    sessionVersion.current += 1;
    clearSession();
    localStorage.setItem('eventora_demo_role', role);
    setUser(DEMO_USERS[role]);
    setIsLoading(false);
  };

  const logout = (): void => {
    sessionVersion.current += 1;
    clearSession();
    localStorage.removeItem('eventora_demo_role');
    setUser(null);
    setIsLoading(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        register,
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
