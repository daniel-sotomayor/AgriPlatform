import { useState } from 'react';
import { Cookie, X } from 'lucide-react';
import { usePrivacyStore } from '@/stores/privacyStore';

const CONSENT_KEY = 'cookie-consent';

export default function CookieBanner() {
  const [visible, setVisible] = useState(
    () => localStorage.getItem(CONSENT_KEY) !== 'accepted'
  );
  const openPrivacy = usePrivacyStore((s) => s.openPrivacy);

  if (!visible) return null;

  const accept = () => {
    localStorage.setItem(CONSENT_KEY, 'accepted');
    setVisible(false);
  };

  return (
    <div
      data-testid="cookie-banner"
      className="fixed bottom-0 inset-x-0 z-50 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]"
      role="region"
      aria-label="Aviso de cookies"
    >
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
        <Cookie className="w-5 h-5 text-primary-600 shrink-0" />
        <p className="flex-1 min-w-[240px] text-sm text-gray-600 dark:text-gray-300">
          Usamos almacenamiento local en tu navegador para mantener tu sesión, tema y
          preferencias; no usamos cookies de publicidad. Si inicias sesión con Google, su
          script se carga según la política de Google.{' '}
          <button
            type="button"
            onClick={openPrivacy}
            data-testid="cookie-privacy"
            className="text-primary-600 hover:text-primary-700 dark:text-primary-300 font-medium"
          >
            Más información en la política de privacidad
          </button>
          .
        </p>
        <div className="flex items-center gap-2">
          <button
            onClick={accept}
            className="btn-primary text-sm px-4 py-2"
            data-testid="cookie-accept"
          >
            Entendido
          </button>
          <button
            onClick={accept}
            aria-label="Cerrar aviso"
            className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
