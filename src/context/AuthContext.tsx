import { apiFetch } from '../utils/apiFetch';
import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole } from '../types/auth';

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isFounder: boolean;
  isAdmin: boolean;
  isPremium: boolean;
  isLoading: boolean;
  loginAsFounder: () => Promise<void>;
  login: (email: string, passwordOrKey?: string, pin?: string) => Promise<boolean>;
  logout: () => void;
  switchTestRole: (role: 'founder' | 'premium' | 'free') => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('BARRY_AUTH_TOKEN'));
  const [isLoading, setIsLoading] = useState(true);

  // Initialize and verify user profile
  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setIsLoading(true);
      if (localStorage.getItem('BARRY_LOGGED_OUT') === 'true') {
        setUser(null);
        setToken(null);
        return;
      }

      const savedToken = localStorage.getItem('BARRY_AUTH_TOKEN') || '';
      const savedEmail = localStorage.getItem('BARRY_USER_EMAIL') || '';

      const res = await apiFetch('/api/auth/me', {
        headers: {
          'x-auth-token': savedToken,
          'x-user-email': savedEmail,
        },
      });

      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          setUser(data.user);
          setToken(data.token);
          localStorage.setItem('BARRY_AUTH_TOKEN', data.token);
          localStorage.setItem('BARRY_USER_EMAIL', data.user.email);
        }
      }
    } catch (e) {
      console.warn('Failed to fetch auth profile:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const loginAsFounder = async () => {
    // No embedded credentials; use the explicit login form.
    await fetchProfile();
  };

  const login = async (email: string, passwordOrKey?: string, pin?: string): Promise<boolean> => {
    try {
      localStorage.removeItem('BARRY_LOGGED_OUT');
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, passwordOrKey, pin }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
        setToken(data.token);
        localStorage.setItem('BARRY_AUTH_TOKEN', data.token);
        localStorage.setItem('BARRY_USER_EMAIL', data.user.email);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Login error', e);
      return false;
    }
  };

  const logout = () => {
    if (token) void apiFetch('/api/auth/logout', {method: 'POST', headers: {'x-auth-token': token}}).catch(() => {});
    localStorage.removeItem('BARRY_AUTH_TOKEN');
    localStorage.removeItem('BARRY_USER_EMAIL');
    localStorage.setItem('BARRY_LOGGED_OUT', 'true');
    setUser(null);
    setToken(null);
  };

  const switchTestRole = async (targetRole: 'founder' | 'premium' | 'free') => {
    try {
      const res = await apiFetch('/api/auth/test-mode-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': token || '' },
        body: JSON.stringify({ targetRole }),
      });
      const data = await res.json();
      if (data.success && data.user) {
        setUser(data.user);
      }
    } catch (e) {
      console.error('Failed to switch test mode', e);
    }
  };

  const isFounder = Boolean(user?.isFounder || user?.role === 'founder');
  const isAdmin = Boolean(user?.isFounder || user?.role === 'admin' || user?.role === 'founder');
  const isPremium = Boolean(
    isFounder ||
      user?.role === 'premium' ||
      user?.subscription?.status === 'active' ||
      user?.subscription?.status === 'lifetime'
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isFounder,
        isAdmin,
        isPremium,
        isLoading,
        loginAsFounder,
        login,
        logout,
        switchTestRole,
        refreshUserProfile: fetchProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
