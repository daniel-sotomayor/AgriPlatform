import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, ShieldCheck, ArrowRight } from 'lucide-react';
import { usePrivacyStore } from '@/stores/privacyStore';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Datos que recopilamos',
    body: 'Solo lo necesario para operar: correo y nombre de la cuenta, las parcelas que registras (polígono, cultivo, suelo) y, si activas un plan, la marca de la tarjeta y los últimos 4 dígitos. Nunca guardamos el número completo ni el CVV.',
  },
  {
    title: 'Cómo usamos tus datos',
    body: 'Para calcular pronósticos, riego, suelos y alertas de tus parcelas, mostrarte tus reportes y, si lo deseas, publicar un testimonio de forma anónima o con tu nombre.',
  },
  {
    title: 'Datos externos',
    body: 'Para las consultas climáticas y satelitales enviamos únicamente coordenadas geográficas a servicios públicos (Open-Meteo, NASA POWER, SoilGrids, Sentinel-2), nunca tu identidad ni correo.',
  },
  {
    title: 'Almacenamiento local y cookies',
    body: 'Usamos localStorage en tu navegador para la sesión, el tema y las preferencias; no usamos cookies de publicidad ni de seguimiento.',
  },
  {
    title: 'Tus derechos',
    body: 'Puedes descargar todos tus datos desde Perfil → Descargar mis datos, y eliminar tu cuenta desde Configuración en cualquier momento.',
  },
];

export default function PrivacyModal() {
  const { open, closePrivacy } = usePrivacyStore();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePrivacy();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closePrivacy]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Política de privacidad"
    >
      <button
        aria-label="Cerrar modal"
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
        onClick={closePrivacy}
        data-testid="privacy-modal-backdrop"
      />
      <div
        data-testid="privacy-modal"
        className="relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-primary-600 dark:text-primary-400">
            <ShieldCheck className="h-6 w-6 shrink-0" />
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Política de privacidad
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Normas de tratamiento de datos · vigente desde el 8 de octubre de 2026
              </p>
            </div>
          </div>
          <button
            onClick={closePrivacy}
            aria-label="Cerrar"
            data-testid="privacy-modal-close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {SECTIONS.map((s) => (
            <section key={s.title}>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {s.title}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {s.body}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Link
            to="/privacy"
            onClick={closePrivacy}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400"
          >
            Leer la política completa
            <ArrowRight className="h-4 w-4" />
          </Link>
          <button onClick={closePrivacy} className="btn-primary text-sm px-4 py-2">
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
