import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { ensureUserFinancialSetup } from '../services/bootstrapService';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  initializingData: boolean;
  setupError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  retryBootstrap: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [initializingData, setInitializingData] = useState<boolean>(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const bootstrappedUserRef = useRef<string | null>(null);

  const runBootstrap = useCallback(async (uid: string, force = false) => {
    if (!force && bootstrappedUserRef.current === uid) return;
    bootstrappedUserRef.current = uid;
    setInitializingData(true);
    setSetupError(null);
    try {
      await ensureUserFinancialSetup(uid);
    } catch (err) {
      bootstrappedUserRef.current = null;
      const msg =
        err && typeof err === 'object' && 'message' in err
          ? String((err as { message: string }).message)
          : err instanceof Error
          ? err.message
          : 'ไม่สามารถเตรียมข้อมูลเริ่มต้นใน Supabase ได้';
      setSetupError(msg);
    } finally {
      setInitializingData(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        setUser(data.session?.user ?? null);
        setLoading(false);
        if (data.session?.user) {
          void runBootstrap(data.session.user.id);
        }
      })
      .catch(() => {
        if (!mounted) return;
        setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
      if (nextSession?.user) {
        void runBootstrap(nextSession.user.id);
      } else {
        bootstrappedUserRef.current = null;
        setSetupError(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [runBootstrap]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) return { error: 'ยังไม่ได้ตั้งค่า Supabase' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    if (!supabase) return { error: 'ยังไม่ได้ตั้งค่า Supabase' };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const retryBootstrap = async () => {
    if (user) {
      await runBootstrap(user.id, true);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        initializingData,
        setupError,
        signIn,
        signUp,
        signOut,
        retryBootstrap,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
