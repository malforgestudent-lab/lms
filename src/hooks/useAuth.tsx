import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { logActivity } from '@/lib/activityLog';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isApproved: boolean;
  profile: { full_name: string | null; avatar_url: string | null; is_approved: boolean } | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  isApproved: false,
  profile: null,
  signOut: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isApproved, setIsApproved] = useState(false);
  const [profile, setProfile] = useState<{ full_name: string | null; avatar_url: string | null; is_approved: boolean } | null>(null);

  useEffect(() => {
    if (localStorage.getItem('mock_user') === 'true') {
      const mockUser = {
        id: 'mock-user-id',
        email: 'admin@malforge.com',
        user_metadata: { full_name: 'Malforge Admin' },
        aud: 'authenticated',
        role: 'authenticated',
        created_at: new Date().toISOString(),
      } as any;
      setUser(mockUser);
      setSession({
        access_token: 'mock-token',
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: 'mock-refresh',
        user: mockUser,
      });
      setIsAdmin(true);
      setIsApproved(true);
      setProfile({ full_name: 'Malforge Admin', avatar_url: null, is_approved: true });
      setLoading(false);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        setTimeout(() => {
          fetchUserData(session.user.id);
          if (event === 'SIGNED_IN') {
            logActivity({ action: 'login', details: { method: 'session' } });
          }
        }, 0);
      } else {
        setIsAdmin(false);
        setIsApproved(false);
        setProfile(null);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserData(session.user.id);
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    const [rolesRes, profileRes] = await Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', userId),
      supabase.from('profiles').select('full_name, avatar_url, is_approved').eq('user_id', userId).single(),
    ]);

    const admin = rolesRes.data?.some(r => r.role === 'admin') ?? false;
    setIsAdmin(admin);
    setProfile(profileRes.data ?? null);
    setIsApproved(admin || (profileRes.data?.is_approved ?? false));
    setLoading(false);
  };

  const signOut = async () => {
    if (localStorage.getItem('mock_user') === 'true') {
      localStorage.removeItem('mock_user');
      setUser(null);
      setSession(null);
      setIsAdmin(false);
      setIsApproved(false);
      setProfile(null);
      setLoading(false);
      return;
    }
    await logActivity({ action: 'logout' });
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, isAdmin, isApproved, profile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
