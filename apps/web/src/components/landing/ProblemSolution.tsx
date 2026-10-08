import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import Reveal from './Reveal';
import PlantScene from './PlantScene';

const PROBLEMS = [
  'El clima del celular no coincide con tu parcela',
  'Las lluvias llegan tarde y el riego se decide a ciegas',
  'Planillas, fotos y cuadernos que nadie más entiende',
  'Cada dato vive en una app distinta (o en ninguna)',
];

const SOLUTIONS = [
  'Pronóstico y clima calculados para las coordenadas exactas de tu parcela',
  'Alertas de riego, heladas y lluvias excesivas antes de que pasen',
  'Mapa satelital, NDVI y reportes PDF compartibles en un clic',
  'Un solo lugar: parcelas, agua, suelos, cultivos y análisis',
];

export default function ProblemSolution() {
  return (
    <section id="problema" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-14">
        <Reveal>
          <div className="rounded-2xl border border-red-200/70 bg-red-50/50 p-8 dark:border-red-900/60 dark:bg-red-950/25">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-xl font-bold">El día a día sin datos</h2>
            </div>
            <PlantScene
              variant="dying"
              className="mt-5 h-44 w-full rounded-xl bg-gradient-to-b from-amber-100/60 to-amber-200/40 dark:from-amber-950/40 dark:to-amber-900/30"
            />
            <ul className="mt-6 space-y-4">
              {PROBLEMS.map((p) => (
                <li key={p} className="flex gap-3 text-slate-700 dark:text-slate-300">
                  <span className="mt-1 h-5 w-5 shrink-0 rounded-full bg-red-200/70 text-center text-xs font-bold leading-5 text-red-700 dark:bg-red-900/60 dark:text-red-300">✕</span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
        <Reveal delay={0.12}>
          <div className="rounded-2xl border border-primary-200/70 bg-primary-50/50 p-8 dark:border-primary-900/60 dark:bg-primary-950/25">
            <div className="flex items-center gap-2 text-primary-600 dark:text-primary-400">
              <CheckCircle2 className="h-5 w-5" />
              <h2 className="text-xl font-bold">Con AgriPlatform</h2>
            </div>
            <PlantScene
              variant="growing"
              className="mt-5 h-44 w-full rounded-xl bg-gradient-to-b from-sky-100/60 to-emerald-100/40 dark:from-sky-950/40 dark:to-emerald-950/30"
            />
            <ul className="mt-6 space-y-4">
              {SOLUTIONS.map((s) => (
                <li key={s} className="flex gap-3 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary-500" />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
