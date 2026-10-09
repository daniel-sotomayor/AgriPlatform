import { Link } from 'react-router-dom';
import { Sprout } from 'lucide-react';
import { usePrivacyStore } from '@/stores/privacyStore';

const SOURCE_LINKS = [
  { label: 'Open-Meteo', href: 'https://open-meteo.com/' },
  { label: 'NASA POWER', href: 'https://power.larc.nasa.gov/' },
  { label: 'Sentinel-2 · Earth Search', href: 'https://earth-search.aws.element84.com/' },
  { label: 'SoilGrids · ISRIC', href: 'https://soilgrids.org/' },
  { label: 'Banco Mundial · FAO', href: 'https://www.worldbank.org/' },
];

export default function LandingFooter() {
  const openPrivacy = usePrivacyStore((s) => s.openPrivacy);
  return (
    <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-600 text-white">
              <Sprout className="h-5 w-5" />
            </span>
            AgriPlatform
          </div>
          <p className="mt-3 max-w-md text-justify text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            Plataforma de datos abiertos para la agricultura: clima, riego, suelos y
            monitoreo satelital de cultivos en una sola herramienta.
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Producto</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
            <li><Link to="/register" className="hover:text-primary-600">Crear cuenta</Link></li>
            <li><Link to="/login" className="hover:text-primary-600">Iniciar sesión</Link></li>
            <li>
              <button
                type="button"
                onClick={openPrivacy}
                data-testid="footer-privacy"
                className="hover:text-primary-600"
              >
                Política de privacidad
              </button>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Fuentes de datos</h4>
          <ul className="mt-3 space-y-2 text-sm text-slate-500 dark:text-slate-400">
            {SOURCE_LINKS.map((s) => (
              <li key={s.label}>
                <a href={s.href} target="_blank" rel="noreferrer" className="hover:text-primary-600">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-200 py-5 text-center text-xs text-slate-400 dark:border-slate-800">
        © {new Date().getFullYear()} AgriPlatform · Datos abiertos al servicio del campo
      </div>
    </footer>
  );
}
