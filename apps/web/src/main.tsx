import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { useAuthStore } from './stores/authStore';
import { useThemeStore, applyTheme } from './stores/themeStore';
import './styles/index.css';

// Nivel "cliente" de la caché multinivel: deduplica llamadas concurrentes
// de la misma clave y reutiliza respuestas durante staleTime sin re-hacer
// la petición (sustituye refetch en cada mount de página).
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Sincroniza el tema (el script de index.html ya evitó el flash blanco)
applyTheme(useThemeStore.getState().mode);

// QA local: abre el panel de registro Google sin backend
// (sólo existe en `npm run dev`, no se compila en producción)
if (import.meta.env.DEV) {
  Object.assign(window, {
    __qaGoogleSetup: () =>
      useAuthStore.setState({
        googleSetup: {
          setup_token: 'qa-demo',
          profile: { email: 'ana.perez@example.com', full_name: 'Ana Pérez', avatar: null },
        },
      }),
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </ErrorBoundary>
  </React.StrictMode>
);
