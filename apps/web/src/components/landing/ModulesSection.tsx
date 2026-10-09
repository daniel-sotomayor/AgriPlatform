import {
  LayoutDashboard, Map, Droplets, Mountain, Cloud, Sprout,
  BarChart3, Globe, Bell,
} from 'lucide-react';
import Reveal from './Reveal';
import TiltCard from './TiltCard';

const MODULES = [
  { icon: LayoutDashboard, title: 'Dashboard', text: 'Tu operación del día: clima, alertas y estado de cada parcela en un vistazo.' },
  { icon: Map, title: 'Parcelas', text: 'Dibuja tus predios sobre imagen satélite y gestiona suelo, cultivo y riego.' },
  { icon: Droplets, title: 'Agua y Riego', text: 'Calculadora FAO-56, calendario de riego, balance hídrico y caudales de ríos.' },
  { icon: Mountain, title: 'Conservación de Suelos', text: 'Riesgo de erosión y prácticas de conservación adaptadas a tu terreno.' },
  { icon: Cloud, title: 'Pronósticos', text: 'Pronóstico a 16 días con alertas de heladas, granizo y lluvias excesivas.' },
  { icon: Sprout, title: 'Salud de Cultivos', text: 'Índices NDVI y NDWI de Sentinel-2 para detectar estrés hídrico y vegetación.' },
  { icon: BarChart3, title: 'Análisis', text: 'Tendencias de tu actividad con exportación a CSV, Excel y PDF.' },
  { icon: Globe, title: 'Plan Territorial', text: 'Zonificación multi-criterio para planificar el uso del suelo a escala.' },
  { icon: Bell, title: 'Alertas', text: 'Notificaciones en tiempo real de las condiciones que afectan tu campo.' },
];

export default function ModulesSection() {
  return (
    <section id="modulos" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <Reveal>
        <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
          Módulos que trabajan juntos
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600 dark:text-slate-400">
          Todo el ciclo del productor: del mapa de la parcela a la decisión del riego y el reporte final.
        </p>
      </Reveal>
      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m, i) => (
          <Reveal key={m.title} delay={(i % 3) * 0.08} y={20}>
            <TiltCard className="h-full">
              <div className="h-full rounded-2xl border border-slate-200 bg-white p-6 transition-shadow hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
                <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary-50 text-primary-600 dark:bg-primary-950 dark:text-primary-400">
                  <m.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-center font-semibold text-slate-900 dark:text-white">{m.title}</h3>
                <p className="mt-2 text-center text-sm leading-relaxed text-slate-600 dark:text-slate-400">{m.text}</p>
              </div>
            </TiltCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
