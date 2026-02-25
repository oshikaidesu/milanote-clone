import { create } from 'zustand';
import { setCookie, getCookie, deleteCookie } from '@/lib/cookies';

export interface AuthUser {
  id: string;
  name: string;
  username?: string;
  email?: string;
  avatarUrl?: string | null;
  nickname?: string | null;
  isAdmin?: boolean;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthActions {
  login: (token: string, user: AuthUser) => void;
  logout: () => void;
  setUser: (user: AuthUser) => void;
  setLoading: (loading: boolean) => void;
}

type AuthStore = AuthState & AuthActions;

// ---- 初期状態をCookieから復元 ----
const getInitialState = (): AuthState => {
  if (typeof window === 'undefined') {
    return { token: null, user: null, isAuthenticated: false, isLoading: false };
  }
  const token = getCookie('nexus_token');
  const userRaw = getCookie('nexus_user');
  if (token && userRaw) {
    try {
      const user = JSON.parse(userRaw);
      return { token, user, isAuthenticated: true, isLoading: false };
    } catch {
      deleteCookie('nexus_token');
      deleteCookie('nexus_user');
    }
  }
  return { token: null, user: null, isAuthenticated: false, isLoading: false };
};

export const useAuthStore = create<AuthStore>((set) => ({
  ...getInitialState(),

  login: (token, user) => {
    setCookie('nexus_token', token);
    setCookie('nexus_user', JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  logout: () => {
    deleteCookie('nexus_token');
    deleteCookie('nexus_user');
    set({ token: null, user: null, isAuthenticated: false });
  },

  setUser: (user) => {
    setCookie('nexus_user', JSON.stringify(user));
    set((state) => ({ user: { ...state.user, ...user } as AuthUser }));
  },

  setLoading: (loading) => set({ isLoading: loading }),
}));
