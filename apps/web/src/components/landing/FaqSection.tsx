import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Reveal from './Reveal';

const ITEMS = [
  {
    q: '¿Necesito ser agrónomo o saber programar?',
    a: 'No. AgriPlatform está pensada para productores: el lenguaje es directo, las alertas dicen qué hacer y la ayuda integrada explica cada módulo paso a paso.',
  },
  {
    q: '¿De dónde salen los datos y son confiables?',
    a: 'De APIs públicas y estándares internacionales: Open-Meteo, NASA POWER, Sentinel-2 (Copernicus), SoilGrids, USGS, Banco Mundial y la metodología FAO-56. Puedes verificar cada fuente en el enlace correspondiente.',
  },
  {
    q: '¿Funciona sin conexión?',
    a: 'Los últimos datos cargados de cada parcela quedan disponibles en tu dispositivo. Al recuperar conexión, la plataforma actualiza clima, alertas y satélite automáticamente.',
  },
  {
    q: '¿Qué incluye el plan gratuito?',
    a: 'Hasta 3 parcelas, pronóstico a 7 días, calculadora de riego FAO-56 y alertas básicas. Es suficiente para gestionar un predio completo sin pagar nada.',
  },
  {
    q: '¿Cómo se calcula el riego sugerido?',
    a: 'Con el estándar FAO-56 (Penman-Monteith), usando la evapotranspiración de tu zona y las características del cultivo. Puedes ajustar el resultado con tu experiencia de campo.',
  },
  {
    q: '¿Puedo exportar o borrar mis datos?',
    a: 'Sí. Desde tu perfil puedes descargar todos tus datos personales y parcelas en JSON, y solicitar su eliminación conforme a nuestra política de privacidad.',
  },
];

export default function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <Reveal>
        <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
          Preguntas frecuentes
        </h2>
      </Reveal>
      <div className="mt-10 space-y-3">
        {ITEMS.map((item, i) => {
          const isOpen = open === i;
          return (
            <Reveal key={item.q} delay={i * 0.05} y={16}>
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium text-slate-900 hover:bg-slate-50 dark:text-white dark:hover:bg-slate-800/60"
                  aria-expanded={isOpen}
                  data-testid={`faq-item-${i}`}
                >
                  {item.q}
                  <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <p className="px-5 pb-5 text-justify text-sm leading-relaxed text-slate-600 dark:text-slate-400" data-testid={`faq-answer-${i}`}>
                    {item.a}
                  </p>
                )}
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
