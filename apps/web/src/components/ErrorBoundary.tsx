import { Component, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Evita la "pantalla en blanco": cualquier excepción de render se captura
 * aquí y se muestra un mensaje accionable en lugar de desmontar toda la app.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error('[ErrorBoundary]', error, info.componentStack ?? '');
  }

  render() {
    if (this.state.error) {
      const msg = String(this.state.error.message || this.state.error);
      const webgl = /webgl|WebGL/i.test(msg);
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6">
          <div className="max-w-lg text-center space-y-4">
            <div className="text-4xl">⚠️</div>
            <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
              La aplicación encontró un error
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 break-words">{msg}</p>
            {webgl && (
              <div className="text-left text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
                <p>
                  <strong>Causa:</strong> tu navegador tiene WebGL (aceleración
                  por hardware) deshabilitado.
                </p>
                <p>
                  Actívalo en <strong>chrome://settings/system</strong> (o{' '}
                  <strong>brave://settings/performance</strong>) → «Usar
                  aceleración por hardware cuando esté disponible» → recargar.
                </p>
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => this.setState({ error: null })}
                className="btn-primary"
              >
                Reintentar
              </button>
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                Recargar página
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
