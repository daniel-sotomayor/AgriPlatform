import { ExternalLink } from 'lucide-react';
import Reveal from './Reveal';
import TiltCard from './TiltCard';

const SOURCES = [
  { name: 'Open-Meteo', use: 'Clima y pronóstico a 16 días por coordenadas', href: 'https://open-meteo.com/' },
  { name: 'NASA POWER', use: 'Radiación solar y variables agroclimáticas', href: 'https://power.larc.nasa.gov/' },
  { name: 'Sentinel-2 · Earth Search', use: 'Imágenes NDVI/NDWI de vegetación (~10 m)', href: 'https://earth-search.aws.element84.com/' },
  { name: 'SoilGrids · ISRIC', use: 'Atributos del suelo a resolución global', href: 'https://soilgrids.org/' },
  { name: 'USGS Water Services', use: 'Caudales y condiciones de ríos', href: 'https://waterservices.usgs.gov/' },
  { name: 'World Bank', use: 'Indicadores agrícolas y económicos', href: 'https://www.worldbank.org/' },
  { name: 'FAO', use: 'Estándares FAO-56 de riego y datos agroalimentarios', href: 'https://www.fao.org/land-water/databases-and-software/crop-information/en/' },
];

export default function DataSourcesSection() {
  return (
    <section id="fuentes" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <Reveal>
        <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
          Fuentes de datos verificables
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600 dark:text-slate-400">
          Sin cajas negras: cada módulo se apoya en APIs públicas que puedes consultar tú mismo.
        </p>
      </Reveal>
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SOURCES.map((s, i) => (
          <Reveal key={s.name} delay={(i % 3) * 0.07} y={18}>
            <TiltCard className="h-full">
              <a
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="flex h-full items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-800"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
                    <span className="truncate">{s.name}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </div>
                  <p className="mt-1 text-justify text-sm text-slate-600 dark:text-slate-400">{s.use}</p>
                </div>
              </a>
            </TiltCard>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
