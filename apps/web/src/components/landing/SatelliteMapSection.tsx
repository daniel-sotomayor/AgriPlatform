import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Reveal from './Reveal';

// Mismas capas que usa la aplicación (MapView): Esri World Imagery + etiquetas
const SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

const DEMO_PARCELS = [
  {
    name: 'Parcela El Rosal',
    info: '12.4 ha · Maíz · Riego por goteo',
    coords: [
      [-66.97, 10.48], [-66.93, 10.48], [-66.92, 10.44], [-66.96, 10.43], [-66.98, 10.45],
    ] as [number, number][],
  },
  {
    name: 'Parcela La Vega',
    info: '8.1 ha · Hortalizas · Temporada de lluvias',
    coords: [
      [-66.87, 10.56], [-66.83, 10.57], [-66.82, 10.53], [-66.86, 10.51],
    ] as [number, number][],
  },
  {
    name: 'Parcela San José',
    info: '23.7 ha · Caña · Monitoreo NDVI activo',
    coords: [
      [-67.05, 10.35], [-66.99, 10.36], [-66.98, 10.31], [-67.04, 10.3],
    ] as [number, number][],
  },
];

export default function SatelliteMapSection() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || el.childElementCount > 0) return;

    const map = L.map(el, {
      center: [10.45, -66.92],
      zoom: 11,
      scrollWheelZoom: false,
      attributionControl: true,
    });
    map.attributionControl.setPrefix(false);
    L.tileLayer(SATELLITE_URL, {
      maxZoom: 19,
      attribution: 'Imágenes © Esri · Maxar · Earthstar Geographics',
    }).addTo(map);

    const labelsPane = map.createPane('labels').style;
    labelsPane.zIndex = '450';
    labelsPane.pointerEvents = 'none';
    L.tileLayer(LABELS_URL, { maxZoom: 19, pane: 'labels' }).addTo(map);

    for (const p of DEMO_PARCELS) {
      const layer = L.polygon(
        p.coords.map(([lng, lat]) => [lat, lng]),
        {
          color: '#22c55e',
          weight: 2.5,
          fillColor: '#22c55e',
          fillOpacity: 0.28,
        }
      ).addTo(map);
      layer.bindPopup(
        `<strong>${p.name}</strong><br/><span style="opacity:.75">${p.info}</span>`
      );
      layer.bindTooltip(p.name, { direction: 'top' });
    }

    return () => {
      map.remove();
    };
  }, []);

  return (
    <section id="mapa" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <Reveal>
        <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
          Mapa satelital de tus parcelas
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600 dark:text-slate-400">
          La misma tecnología que usa la aplicación: imagen Esri de alta resolución con tus
          polígonos, nombres y datos encima. Abajo, parcelas de ejemplo — arrastra y acerca el mapa.
        </p>
      </Reveal>
      <Reveal delay={0.1} className="mt-10">
        <div
          ref={containerRef}
          data-testid="landing-satellite-map"
          className="h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-xl dark:border-slate-800 sm:h-[520px]"
        />
      </Reveal>
      <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        {DEMO_PARCELS.map((p) => (
          <span key={p.name} className="rounded-full border border-primary-200 bg-primary-50 px-3 py-1 dark:border-primary-900 dark:bg-primary-950">
            {p.name} · {p.info}
          </span>
        ))}
      </div>
    </section>
  );
}
