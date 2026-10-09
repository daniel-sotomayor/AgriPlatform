import { useState } from 'react';
import { MailWarning, X, Loader2, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { authAPI } from '@/services/api';
import toast from 'react-hot-toast';

/**
 * Banner suave de "verifica tu correo". Se muestra en el dashboard cuando la
 * cuenta es local (no Google) y email_verified es false. El usuario puede
 * usar la plataforma con normalidad; el banner solo recuerda verificar.
 *
 * Descartar el banner se guarda en localStorage (clave por usuario) y no
 * vuelve a aparecer en esa sesión. Si el correo se verifica, desaparece.
 */
export default function EmailVerifyBanner() {
  const user = useAuthStore((s) => s.user);
  const [dismissed, setDismissed] = useState(() => {
    if (!user?.id) return false;
    return localStorage.getItem(`email-banner-dismissed:${user.id}`) === '1';
  });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  if (!user) return null;
  // Cuentas de Google ya nacen verificadas; si el backend no envía el flag
  // (sesión vieja), no mostramos el banner para no molestar.
  if (user.email_verified !== false) return null;
  if (dismissed) return null;

  const dismiss = () => {
    if (user.id) localStorage.setItem(`email-banner-dismissed:${user.id}`, '1');
    setDismissed(true);
  };

  const resend = async () => {
    setSending(true);
    try {
      await authAPI.resendVerification(user.email);
      setSent(true);
      toast.success('Si el correo es válido, te enviamos un nuevo enlace');
    } catch {
      toast.error('No se pudo reenviar el correo');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200"
      data-testid="email-verify-banner"
      role="status"
    >
      <MailWarning className="h-5 w-5 shrink-0" />
      <p className="flex-1 text-sm">
        Verifica tu correo <strong>{user.email}</strong> para asegurar el acceso a tu cuenta y
        recibir alertas.
      </p>

      {sent ? (
        <span className="inline-flex items-center gap-1 text-sm font-medium text-amber-700 dark:text-amber-300">
          <CheckCircle2 className="h-4 w-4" /> Enlace reenviado
        </span>
      ) : (
        <button
          onClick={resend}
          disabled={sending}
          className="rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
          data-testid="email-verify-resend"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Reenviar correo'}
        </button>
      )}

      <button
        onClick={dismiss}
        aria-label="Descartar aviso de verificación"
        className="rounded-lg p-1 text-amber-600 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/30"
        data-testid="email-verify-dismiss"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
