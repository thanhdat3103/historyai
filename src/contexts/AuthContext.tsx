import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { api } from '../lib/api';
import type { Profile } from '../lib/supabase';

type AuthContextType = {
  user: { id: string; email: string } | null;
  profile: Profile | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (email: string, password: string, fullName: string, role: 'teacher' | 'student', school: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        const me = await api.me();
        if (me?.id) {
          setUser({ id: me.id, email: me.email });
          await loadProfile();
        }
      } catch {
        // no token or invalid
      } finally {
        setLoading(false);
      }
    };
    bootstrap();
  }, []);

  const loadProfile = async () => {
    try {
      const data = await api.myProfile();
      if (data) setProfile(data);
    } finally {
      // keep loading state controlled by caller
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const token = await api.login(email, password);
      api.setToken(token.access_token);
      const me = await api.me();
      setUser({ id: me.id, email: me.email });
      await loadProfile();
      return { error: null };
    } catch (e: any) {
      return { error: e };
    }
  };

  const signUp = async (email: string, password: string, fullName: string, role: 'teacher' | 'student', school: string) => {
    try {
      const token = await api.signup({ email, password, full_name: fullName, role, school });
      api.setToken(token.access_token);
      const me = await api.me();
      setUser({ id: me.id, email: me.email });
      await loadProfile();
      return { error: null };
    } catch (e: any) {
      return { error: e };
    }
  };

  const signOut = async () => {
    api.setToken(null);
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signIn, signUp, signOut }}>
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
