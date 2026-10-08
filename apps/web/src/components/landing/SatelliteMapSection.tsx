import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import Reveal from './Reveal';

// Mismas capas que usa la aplicación (MapView): Esri World Imagery + etiquetas
const SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

export default function SatelliteMapSection() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || el.childElementCount > 0) return;

    const map = L.map(el, {
      center: [8.5, -66.5],
      zoom: 7,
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

    return () => {
      map.remove();
    };
  }, []);

  return (
    <section id="mapa" className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <Reveal>
        <h2 className="text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
          Imagen satelital de tu zona
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-slate-600 dark:text-slate-400">
          La misma tecnología que usa la aplicación: imágenes satelitales de alta resolución
          sobre las que dibujas tus propias parcelas. Mueve el mapa y acerca el zoom para
          explorar la zona agrícola.
        </p>
      </Reveal>
      <Reveal delay={0.1} className="mt-10">
        <div
          ref={containerRef}
          data-testid="landing-satellite-map"
          className="h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-xl dark:border-slate-800 sm:h-[520px]"
        />
      </Reveal>
    </section>
  );
}
