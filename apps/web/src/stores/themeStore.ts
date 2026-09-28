import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'theme';

function systemPrefersDark(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

function readStoredMode(): ThemeMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {}
  return 'system';
}

/** Aplica la clase `dark` en <html> y actualiza el color del navegador. */
export function applyTheme(mode: ThemeMode): void {
  const dark = mode === 'system' ? systemPrefersDark() : mode === 'dark';
  document.documentElement.classList.toggle('dark', dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0f172a' : '#10b981');
}

interface ThemeState {
  mode: ThemeMode;
  /** 'light' | 'dark' | 'system' | clic rápido alterna claro/oscuro */
  setMode: (mode: ThemeMode) => void;
  cycle: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: readStoredMode(),
  setMode: (mode: ThemeMode) => {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {}
    applyTheme(mode);
    set({ mode });
  },
  cycle: () => {
    const current = get().mode;
    const next: ThemeMode =
      current === 'light' ? 'dark' : current === 'dark' ? 'system' : 'light';
    get().setMode(next);
  },
}));

// Si el usuario está en "sistema", reacciona a cambios del SO en vivo.
if (typeof window !== 'undefined') {
  window
    .matchMedia('(prefers-color-scheme: dark)')
    .addEventListener('change', () => {
      if (useThemeStore.getState().mode === 'system') applyTheme('system');
    });
}
