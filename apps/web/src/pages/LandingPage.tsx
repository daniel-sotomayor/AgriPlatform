import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import LandingNavbar from '@/components/landing/LandingNavbar';
import LandingFooter from '@/components/landing/LandingFooter';
import EarthGlobe from '@/components/landing/EarthGlobe';
import Reveal from '@/components/landing/Reveal';
import MetricsBar from '@/components/landing/MetricsBar';
import VideoSection from '@/components/landing/VideoSection';
import ProblemSolution from '@/components/landing/ProblemSolution';
import ModulesSection from '@/components/landing/ModulesSection';
import HowItWorks from '@/components/landing/HowItWorks';
import DataSourcesSection from '@/components/landing/DataSourcesSection';
import SatelliteMapSection from '@/components/landing/SatelliteMapSection';
import TestimonialsSection from '@/components/landing/TestimonialsSection';
import PricingSection from '@/components/landing/PricingSection';
import FaqSection from '@/components/landing/FaqSection';

const HERO_STATS = [
  { value: '11', label: 'microservicios de datos' },
  { value: '7+', label: 'fuentes abiertas' },
  { value: '24/7', label: 'monitoreo continuo' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-white">
      <LandingNavbar />

      {/* Hero */}
      <section className="relative overflow-hidden pt-16" data-testid="landing-hero">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(34,197,94,0.14),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(56,189,248,0.12),transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(148,163,184,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.12)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-2 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700 dark:border-primary-900 dark:bg-primary-950 dark:text-primary-300">
              <Sparkles className="h-3.5 w-3.5" />
              Datos abiertos · En tiempo real
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
              Decide con datos,
              <span className="block bg-gradient-to-r from-primary-500 to-water-500 bg-clip-text text-transparent">
                no con intuición
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-justify text-lg leading-relaxed text-slate-600 dark:text-slate-400">
              Clima, agua, suelos y satélites unificados para pequeños y medianos
              productores. Alertas, pronósticos y mapas que se entienden sin ser agrónomo.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary text-base" data-testid="landing-cta-register">
                Comenzar gratis <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary text-base" data-testid="landing-cta-login">
                Iniciar sesión
              </Link>
            </div>
            <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6 dark:border-slate-800">
              {HERO_STATS.map((s) => (
                <div key={s.label}>
                  <dt className="text-2xl font-bold text-slate-900 dark:text-white">{s.value}</dt>
                  <dd className="mt-1 text-xs text-slate-500 dark:text-slate-400">{s.label}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-xl">
            <EarthGlobe className="h-full w-full" />
          </div>
        </div>
      </section>

      <MetricsBar />
      <VideoSection />
      <ProblemSolution />
      <ModulesSection />
      <HowItWorks />
      <DataSourcesSection />
      <SatelliteMapSection />
      <TestimonialsSection />
      <PricingSection />
      <FaqSection />

      {/* CTA final */}
      <section className="border-t border-slate-200 bg-gradient-to-b from-white to-primary-50/60 py-20 dark:border-slate-800 dark:from-slate-950 dark:to-primary-950/30">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <Reveal>
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
              Tu próxima decisión puede empezar hoy
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-400">
              Crea tu cuenta gratis y conecta tu primera parcela en menos de 5 minutos.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/register" className="btn-primary text-base" data-testid="landing-cta-final">
                Comenzar gratis <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary text-base">Iniciar sesión</Link>
            </div>
          </Reveal>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
}
