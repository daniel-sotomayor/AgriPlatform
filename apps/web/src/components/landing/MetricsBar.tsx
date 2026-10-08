import Counter from './Counter';
import Reveal from './Reveal';

const METRICS = [
  { end: 11, suffix: '', label: 'microservicios de datos y ML', note: 'clima, suelos, hidrología…' },
  { end: 7, suffix: '+', label: 'fuentes de datos abiertos', note: 'todas públicas y auditables' },
  { end: 16, suffix: ' días', label: 'de pronóstico meteorológico', note: 'Open-Meteo en cada parcela' },
  { end: 10, suffix: ' m', label: 'resolución satelital NDVI', note: 'Sentinel-2 (Copernicus)' },
];

export default function MetricsBar() {
  return (
    <section className="border-y border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40" data-testid="landing-metrics">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4">
        {METRICS.map((m, i) => (
          <Reveal key={m.label} delay={i * 0.08} className="text-center">
            <div className="text-4xl font-bold text-primary-600 dark:text-primary-400">
              <Counter end={m.end} suffix={m.suffix} />
            </div>
            <div className="mt-2 text-sm font-medium text-slate-900 dark:text-white">{m.label}</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{m.note}</div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
