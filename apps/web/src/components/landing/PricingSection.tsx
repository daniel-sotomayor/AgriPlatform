import { Link } from 'react-router-dom';
import { Check, Sparkles } from 'lucide-react';
import { PLANS } from '@/lib/plans';
import Reveal from './Reveal';
import TiltCard from './TiltCard';

export default function PricingSection() {
  return (
    <section id="precios" className="border-y border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/40">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <Reveal>
          <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
            Planes para cada etapa
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600 dark:text-slate-400">
            Precios claros, sin cargos ocultos. Cambia o cancela cuando quieras.
          </p>
        </Reveal>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan, i) => (
            <Reveal key={plan.id} delay={i * 0.1} className="h-full">
              <TiltCard className="h-full">
                <div
                  className={`relative flex h-full flex-col rounded-2xl border-2 bg-white p-8 dark:bg-slate-900 ${
                    plan.popular
                      ? 'border-primary-500 shadow-xl shadow-primary-500/10'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                  data-testid={`landing-plan-${plan.id}`}
                >
                  {plan.popular && (
                    <span className="absolute -top-3.5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-primary-600 px-3 py-1 text-[11px] font-bold uppercase text-white">
                      <Sparkles className="h-3 w-3" /> Más popular
                    </span>
                  )}
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{plan.name}</h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{plan.tagline}</p>
                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="text-5xl font-bold text-slate-900 dark:text-white">{plan.price}</span>
                    <span className="text-sm text-slate-500 dark:text-slate-400">{plan.period}</span>
                  </div>
                  <ul className="mt-6 flex-1 space-y-3">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-500" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/register"
                    className={`mt-8 justify-center ${plan.popular ? 'btn-primary' : 'btn-secondary'}`}
                    data-testid={`landing-plan-cta-${plan.id}`}
                  >
                    Comenzar gratis
                  </Link>
                </div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
