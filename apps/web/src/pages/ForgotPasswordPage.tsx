import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Droplets, MailCheck, ArrowLeft } from 'lucide-react';
import { authAPI } from '@/services/api';
import toast from 'react-hot-toast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await authAPI.forgotPassword(email);
      setSent(true);
      toast.success('Si el correo existe, recibirás un enlace');
    } catch {
      // El backend responde genérico; solo errores de red llegan aquí
      toast.error('No se pudo procesar la solicitud');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-water-50 dark:from-gray-900 dark:to-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Droplets className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">AgriPlatform</h1>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8" data-testid="forgot-password-card">
          {sent ? (
            <div className="text-center">
              <MailCheck className="w-12 h-12 text-primary-600 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                Revisa tu correo
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-6" data-testid="forgot-password-sent">
                Si <strong>{email}</strong> está registrado en AgriPlatform, te enviamos un enlace
                para restablecer tu contraseña. El enlace caduca en 1 hora.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 dark:text-primary-300 font-medium"
              >
                <ArrowLeft className="w-4 h-4" /> Volver a iniciar sesión
              </Link>
            </div>
          ) : (
            <>
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-2">
                ¿Olvidaste tu contraseña?
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
                Escribe el correo de tu cuenta y te enviaremos un enlace para elegir una nueva
                contraseña.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="label">Correo Electrónico</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field"
                    placeholder="tu@correo.com"
                    required
                    autoFocus
                  />
                </div>

                <button
                  type="submit"
                  disabled={sending}
                  className="w-full btn-primary py-3 disabled:opacity-50"
                  data-testid="forgot-password-submit"
                >
                  {sending ? 'Enviando...' : 'Enviar enlace de recuperación'}
                </button>
              </form>

              <p className="mt-6 text-center text-sm text-gray-500 dark:text-gray-400">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700 dark:text-primary-300 font-medium"
                >
                  <ArrowLeft className="w-4 h-4" /> Volver a iniciar sesión
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
