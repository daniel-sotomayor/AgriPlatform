import { create } from 'zustand';
import { User } from '@/types';
import { authAPI } from '@/services/api';

export interface GoogleSetupPending {
  setup_token: string;
  profile: { email: string; full_name: string; avatar?: string | null };
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  googleSetup: GoogleSetupPending | null;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    fullName: string,
    phone: string,
  ) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  completeGoogleSetup: (password: string, phone: string) => Promise<void>;
  cancelGoogleSetup: () => void;
  logout: () => void;
  loadUser: () => void;
}

function readStoredAuth(): { user: User | null; token: string | null } {
  if (typeof window === 'undefined') return { user: null, token: null };
  const token = localStorage.getItem('token');
  const userStr = localStorage.getItem('user');
  if (!token || !userStr) return { user: null, token: null };
  try {
    return { user: JSON.parse(userStr), token };
  } catch {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    return { user: null, token: null };
  }
}

const stored = readStoredAuth();

export const useAuthStore = create<AuthState>((set, get) => ({
  user: stored.user,
  token: stored.token,
  isAuthenticated: Boolean(stored.user && stored.token),
  isLoading: false,
  googleSetup: null,

  login: async (email: string, password: string) => {
    set({ isLoading: true });
    try {
      const response = await authAPI.login(email, password);
      const { access_token, user } = response.data;
      localStorage.setItem('token', access_token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, token: access_token, isAuthenticated: true, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  register: async (email: string, password: string, fullName: string, phone: string) => {
    set({ isLoading: true });
    try {
      const response = await authAPI.register({
        email,
        password,
        full_name: fullName,
        phone,
      });
      const { access_token, user } = response.data;
      localStorage.setItem('token', access_token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, token: access_token, isAuthenticated: true, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  loginWithGoogle: async (credential: string) => {
    set({ isLoading: true });
    try {
      const response = await authAPI.googleLogin(credential);
      const data = response.data;

      // Primera vez con Google: falta contraseña y teléfono → queda pendiente
      // de completar el registro (sin crear cuenta ni sesión todavía).
      if (data?.needs_setup) {
        set({
          isLoading: false,
          googleSetup: { setup_token: data.setup_token, profile: data.profile },
        });
        return;
      }

      const { access_token, user } = data;
      localStorage.setItem('token', access_token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, token: access_token, isAuthenticated: true, isLoading: false, googleSetup: null });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  completeGoogleSetup: async (password: string, phone: string) => {
    const pending = get().googleSetup;
    if (!pending) {
      throw new Error('No hay registro de Google pendiente');
    }
    set({ isLoading: true });
    try {
      const response = await authAPI.googleComplete({
        setup_token: pending.setup_token,
        password,
        phone,
      });
      const { access_token, user } = response.data;
      localStorage.setItem('token', access_token);
      localStorage.setItem('user', JSON.stringify(user));
      set({ user, token: access_token, isAuthenticated: true, isLoading: false, googleSetup: null });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  cancelGoogleSetup: () => {
    set({ googleSetup: null });
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, token: null, isAuthenticated: false });
  },

  loadUser: () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        set({ user, token, isAuthenticated: true });
      } catch {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
  },
}));
