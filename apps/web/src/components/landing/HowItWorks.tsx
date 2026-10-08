import { PenLine, Cpu, BellRing } from 'lucide-react';
import Reveal from './Reveal';

const STEPS = [
  {
    icon: PenLine,
    title: '1. Dibuja tu parcela',
    text: 'Crea tu cuenta gratis y traza el polígono de tu predio directamente sobre la imagen satélite.',
  },
  {
    icon: Cpu,
    title: '2. Cruzamos los datos',
    text: 'Clima, suelo, agua y satélite se procesan en nuestros microservicios para tu ubicación exacta.',
  },
  {
    icon: BellRing,
    title: '3. Decide con alertas',
    text: 'Recibe calendarios de riego, alertas tempranas y reportes listos para compartir o archivar.',
  },
];

export default function HowItWorks() {
  return (
    <section id="como-funciona" className="border-y border-slate-200 bg-gradient-to-b from-slate-50 to-white dark:border-slate-800 dark:from-slate-900/60 dark:to-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <Reveal>
          <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
            Tres pasos y listo
          </h2>
        </Reveal>
        <div className="relative mt-14 grid gap-10 md:grid-cols-3">
          <div className="pointer-events-none absolute left-[16%] right-[16%] top-8 hidden border-t-2 border-dashed border-primary-200 dark:border-primary-900 md:block" />
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.12} className="relative text-center">
              <span className="relative z-10 mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-primary-600 text-white shadow-lg shadow-primary-500/25">
                <s.icon className="h-7 w-7" />
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900 dark:text-white">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-600 dark:text-slate-400">{s.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
