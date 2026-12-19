import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

// Client Supabase unique pour toute l'app (voir src/supabase.ts).
// Ré-exporté ici pour ne pas casser les imports existants
// (`import { supabase } from './AuthContext'`) ailleurs dans le code.
export { supabase };

interface UserProfile {
  id: string;
  email: string;
  first_name?: string;
  full_name?: string;
  date_of_birth?: string;
  grade?: string;
  subjects?: string[];
  onboarding_completed: boolean;
  is_premium: boolean;
  premium_until?: string;
  referral_code?: string;
  referred_by?: string;
  created_at: string;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: any }>;
  signUpWithEmail: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
  passwordRecovery: boolean;
  resetPassword: (email: string) => Promise<{ error: any }>;
  updatePassword: (newPassword: string) => Promise<{ error: any }>;
  finishPasswordRecovery: () => void;
}

// Lien de réinitialisation ouvert : l'URL contient #...type=recovery (lu avant que Supabase ne nettoie l'URL)
const RECOVERY_AT_LOAD = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash);

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(RECOVERY_AT_LOAD);

  useEffect(() => {
    // Check active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setUserProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;

      // Compte créé avant l'ajout du parrainage : générer son code rétroactivement
      if (data && !data.referral_code) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];

        const { data: updated } = await supabase
          .from('users')
          .update({ referral_code: code })
          .eq('id', userId)
          .select()
          .single();

        setUserProfile(updated || data);
      } else {
        setUserProfile(data);
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUpWithEmail = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error };
  };

  // Envoie un e-mail contenant un lien pour choisir un nouveau mot de passe
  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin
    });
    return { error };
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error };
  };

  const finishPasswordRecovery = () => {
    setPasswordRecovery(false);
    window.history.replaceState(null, '', window.location.pathname);
  };

  const signOut = async () => {
    // Déconnexion Supabase
    await supabase.auth.signOut();
    
    // Rediriger vers la page d'accueil : la landing s'affiche car il n'y a plus de session
    window.location.href = '/';
  };

  const refreshUserProfile = async () => {
    if (user) {
      await fetchUserProfile(user.id);
    }
  };

  const value = {
    user,
    userProfile,
    loading,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    refreshUserProfile,
    passwordRecovery,
    resetPassword,
    updatePassword,
    finishPasswordRecovery
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
