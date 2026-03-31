'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api } from '../lib/api';
import type { Company, User, UserProfile } from '../lib/types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  company: Company | null;
  loading: boolean;
  requiresCompanySelection: boolean;
  signIn: (identifier: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (data: SignUpData) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  selectDeveloperCompany: (companyId: string) => Promise<{ error: Error | null }>;
}

interface SignUpData {
  username: string;
  email: string;
  password: string;
  name: string;
  companyName: string;
  companyLogo: string;
  themeColor?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const requiresCompanySelection = profile?.role === 'developer' && !api.getActingCompanyId();

  const setSessionData = (session: { user: User; profile: UserProfile; company: Company | null }) => {
    setUser(session.user);
    setProfile(session.profile);
    setCompany(session.company);
  };

  useEffect(() => {
    (async () => {
      try {
        const session = await api.getSession();
        setSessionData(session);
      } catch {
        try {
          const session = await api.refreshSession();
          setSessionData(session);
        } catch {
          setUser(null);
          setProfile(null);
          setCompany(null);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = async (identifier: string, password: string) => {
    try {
      const session = await api.signIn(identifier, password);
      setSessionData(session);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signUp = async (data: SignUpData) => {
    try {
      const session = await api.signUp(data);
      setSessionData(session);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  };

  const signOut = async () => {
    await api.signOut();
    setUser(null);
    setProfile(null);
    setCompany(null);
  };

  const refreshProfile = async () => {
    if (!user) {
      return;
    }

    try {
      const session = await api.getSession();
      setSessionData(session);
    } catch {
      // no-op; UI keeps existing state
    }
  };

  const selectDeveloperCompany = async (companyId: string) => {
    try {
      const session = await api.selectDeveloperCompany(companyId);
      setSessionData(session);
      return { error: null };
    } catch (error) {
      api.clearActingCompany();
      return { error: error as Error };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        company,
        loading,
        requiresCompanySelection,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        selectDeveloperCompany,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
