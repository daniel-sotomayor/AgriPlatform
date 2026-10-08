import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, Menu, X } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';

const SECTIONS = [
  { id: 'video', label: 'Video' },
  { id: 'problema', label: 'Beneficios' },
  { id: 'modulos', label: 'Módulos' },
  { id: 'fuentes', label: 'Datos' },
  { id: 'mapa', label: 'Mapa' },
  { id: 'testimonios', label: 'Testimonios' },
  { id: 'precios', label: 'Precios' },
  { id: 'faq', label: 'FAQ' },
];

function scrollTo(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export default function LandingNavbar() {
  const { isAuthenticated } = useAuthStore();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        scrolled
          ? 'bg-white/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200 dark:border-slate-800'
          : 'bg-transparent'
      }`}
      data-testid="landing-navbar"
    >
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-600 text-white">
            <Sprout className="h-5 w-5" />
          </span>
          AgriPlatform
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => scrollTo(s.id)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link to="/dashboard" className="btn-primary hidden text-sm sm:inline-flex" data-testid="landing-nav-dashboard">
              Ir al panel
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex"
                data-testid="landing-nav-login"
              >
                Iniciar sesión
              </Link>
              <Link to="/register" className="btn-primary hidden text-sm sm:inline-flex" data-testid="landing-nav-register">
                Comenzar gratis
              </Link>
            </>
          )}
          <button
            className="grid h-10 w-10 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Abrir menú"
            data-testid="landing-nav-toggle"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-950 lg:hidden" data-testid="landing-nav-menu">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                onClick={() => { setOpen(false); scrollTo(s.id); }}
                className="rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {s.label}
              </button>
            ))}
            <div className="mt-2 flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              {isAuthenticated ? (
                <Link to="/dashboard" className="btn-primary flex-1 justify-center text-sm" onClick={() => setOpen(false)}>
                  Ir al panel
                </Link>
              ) : (
                <>
                  <Link to="/login" className="btn-secondary flex-1 justify-center text-sm" onClick={() => setOpen(false)}>
                    Iniciar sesión
                  </Link>
                  <Link to="/register" className="btn-primary flex-1 justify-center text-sm" onClick={() => setOpen(false)}>
                    Comenzar gratis
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
