import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { useAuthStore } from './stores/authStore';
import './styles/index.css';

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
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
