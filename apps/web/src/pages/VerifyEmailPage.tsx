import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Droplets, CheckCircle2, XCircle, Loader2, MailCheck } from 'lucide-react';
import { authAPI } from '@/services/api';
import toast from 'react-hot-toast';

type Status = 'verifying' | 'success' | 'error';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<Status>(token ? 'verifying' : 'error');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setMessage('El enlace de verificación no contiene un token válido.');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await authAPI.verifyEmail(token);
        if (!cancelled) {
          setStatus('success');
          setMessage(res.data?.message || 'Correo verificado correctamente');
          toast.success('¡Correo verificado!');
        }
      } catch (err: any) {
        if (!cancelled) {
          setStatus('error');
          setMessage(
            err.response?.data?.message || 'El enlace no es válido o ha expirado.',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-water-50 dark:from-gray-900 dark:to-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Droplets className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">AgriPlatform</h1>
        </div>

        <div
          className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 text-center"
          data-testid="verify-email-card"
        >
          {status === 'verifying' && (
            <>
              <Loader2 className="w-12 h-12 text-primary-600 animate-spin mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                Verificando tu correo...
              </h2>
              <p className="text-gray-600 dark:text-gray-400">Un momento, por favor.</p>
            </>
          )}

          {status === 'success' && (
            <>
              <CheckCircle2 className="w-12 h-12 text-primary-600 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                ¡Correo verificado!
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6" data-testid="verify-email-message">
                {message}
              </p>
              <Link to="/login" className="btn-primary inline-block px-6 py-3">
                Ir a iniciar sesión
              </Link>
            </>
          )}

          {status === 'error' && (
            <>
              <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                No se pudo verificar
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6" data-testid="verify-email-message">
                {message}
              </p>
              <div className="flex flex-col gap-3">
                <Link to="/login" className="btn-primary px-6 py-3">
                  Ir a iniciar sesión
                </Link>
                <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center justify-center gap-1">
                  <MailCheck className="w-4 h-4" />
                  Puedes pedir un nuevo enlace desde la pantalla de inicio de sesión.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
