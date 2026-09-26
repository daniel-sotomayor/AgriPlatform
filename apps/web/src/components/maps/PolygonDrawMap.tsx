import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Undo2, Trash2, Check, Pencil } from 'lucide-react';
import { isWebGLAvailable } from './webgl';

type LngLat = [number, number];

interface PolygonDrawMapProps {
  initial?: GeoJSON.Polygon | null;
  onChange?: (geometry: GeoJSON.Polygon | null) => void;
  height?: string;
}

function ringArea(coords: LngLat[]): number {
  const R = 6378137;
  const rad = (d: number) => (d * Math.PI) / 180;
  let total = 0;
  const n = coords.length;
  if (n < 3) return 0;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = coords[i];
    const [x2, y2] = coords[(i + 1) % n];
    total += rad(x2 - x1) * (2 + Math.sin(rad(y1)) + Math.sin(rad(y2)));
  }
  return Math.abs((total * R * R) / 2);
}

export default function PolygonDrawMap({
  initial = null,
  onChange,
  height = '340px',
}: PolygonDrawMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const coordsRef = useRef<LngLat[]>([]);
  const hoverRef = useRef<LngLat | null>(null);
  const finishedRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [pointCount, setPointCount] = useState(0);
  const [finished, setFinished] = useState(false);
  // Sin WebGL, maplibre lanza una excepción que tumba toda la app (pantalla
  // en blanco): se detecta ANTES de crear el mapa y se muestra un fallback.
  const [webglOk] = useState(() => isWebGLAvailable());

  const emit = () => {
    const coords = coordsRef.current;
    if (finishedRef.current && coords.length >= 3) {
      onChangeRef.current?.({
        type: 'Polygon',
        coordinates: [[...coords, coords[0]]],
      });
    } else {
      onChangeRef.current?.(null);
    }
  };

  const refresh = () => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const coords = coordsRef.current;

    const features: GeoJSON.Feature[] = [];
    if (coords.length >= 3) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [[...coords, coords[0]]],
        },
      });
    }
    if (coords.length >= 2) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [...coords] },
      });
    }
    coords.forEach((c) => {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: { type: 'Point', coordinates: c },
      });
    });
    const hover = hoverRef.current;
    if (!finishedRef.current && coords.length >= 1 && hover) {
      features.push({
        type: 'Feature',
        properties: { preview: 'true' },
        geometry: {
          type: 'LineString',
          coordinates: [coords[coords.length - 1], hover],
        },
      });
    }

    const src = map.getSource('draw-geojson') as maplibregl.GeoJSONSource | undefined;
    src?.setData({ type: 'FeatureCollection', features });
  };

  const setCoords = (next: LngLat[]) => {
    coordsRef.current = next;
    setPointCount(next.length);
    refresh();
  };

  const finish = () => {
    if (coordsRef.current.length < 3) return;
    finishedRef.current = true;
    setFinished(true);
    hoverRef.current = null;
    refresh();
    emit();
  };

  const undo = () => {
    if (finishedRef.current) return;
    setCoords(coordsRef.current.slice(0, -1));
    emit();
  };

  const clear = () => {
    finishedRef.current = false;
    setFinished(false);
    hoverRef.current = null;
    setCoords([]);
    emit();
  };

  const edit = () => {
    finishedRef.current = false;
    setFinished(false);
    refresh();
    emit();
  };

  useEffect(() => {
    if (!webglOk) return;
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: [-66.9, 10.5],
      zoom: 9,
      // La atribución por defecto se superpone a los botones de dibujo en pantallas
      // pequeñas (bloqueaba los clics de «Terminar»); se muestra en el panel de info.
      attributionControl: false,
    });
    mapRef.current = map;
    map.doubleClickZoom.disable();

    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    if (initial && initial.coordinates?.[0]?.length >= 4) {
      coordsRef.current = initial.coordinates[0].slice(0, -1).map((c) => [c[0], c[1]] as LngLat);
      finishedRef.current = true;
      setFinished(true);
      setPointCount(coordsRef.current.length);
    }

    map.on('load', () => {
      map.addSource('draw-geojson', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
      map.addLayer({
        id: 'draw-fill',
        type: 'fill',
        source: 'draw-geojson',
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': '#22c55e', 'fill-opacity': 0.2 },
      });
      map.addLayer({
        id: 'draw-preview',
        type: 'line',
        source: 'draw-geojson',
        filter: ['==', ['get', 'preview'], 'true'],
        paint: {
          'line-color': '#16a34a',
          'line-width': 2,
          'line-dasharray': [2, 2],
        },
      });
      map.addLayer({
        id: 'draw-line',
        type: 'line',
        source: 'draw-geojson',
        filter: [
          'all',
          ['==', ['geometry-type'], 'LineString'],
          ['!=', ['get', 'preview'], 'true'],
        ],
        paint: { 'line-color': '#16a34a', 'line-width': 3 },
      });
      map.addLayer({
        id: 'draw-points',
        type: 'circle',
        source: 'draw-geojson',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': 6,
          'circle-color': '#ffffff',
          'circle-stroke-color': '#16a34a',
          'circle-stroke-width': 3,
        },
      });
      refresh();
      if (coordsRef.current.length > 0) emit();

      // Center on user location when available
      navigator.geolocation?.getCurrentPosition(
        (pos) => {
          map.easeTo({
            center: [pos.coords.longitude, pos.coords.latitude],
            zoom: 13,
            duration: 800,
          });
        },
        () => {},
        { timeout: 5000 }
      );
    });

    map.on('click', (e) => {
      if (finishedRef.current) return;
      const c: LngLat = [e.lngLat.lng, e.lngLat.lat];
      setCoords([...coordsRef.current, c]);
      emit();
    });

    map.on('mousemove', (e) => {
      if (finishedRef.current || coordsRef.current.length === 0) return;
      hoverRef.current = [e.lngLat.lng, e.lngLat.lat];
      refresh();
    });

    map.on('mouseout', () => {
      if (hoverRef.current) {
        hoverRef.current = null;
        refresh();
      }
    });

    map.on('contextmenu', (e) => {
      e.preventDefault();
      if (finishedRef.current) return;
      setCoords(coordsRef.current.slice(0, -1));
      emit();
    });

    map.on('dblclick', (e) => {
      e.preventDefault();
      finish();
    });

    map.on('mouseenter', 'draw-points', () => {
      map.getCanvas().style.cursor = 'crosshair';
    });
    map.on('mouseleave', 'draw-points', () => {
      map.getCanvas().style.cursor = '';
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglOk]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && !finished) map.getCanvas().style.cursor = 'crosshair';
    else if (map) map.getCanvas().style.cursor = '';
  }, [finished]);

  const areaHa = finished ? ringArea(coordsRef.current) / 10000 : 0;

  if (!webglOk) {
    return (
      <div
        style={{ height, minHeight: 160 }}
        className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-col items-center justify-center text-center gap-3"
      >
        <p className="text-sm text-amber-800">
          <strong>Mapa no disponible:</strong> tu navegador tiene WebGL
          (aceleración por hardware) deshabilitado.
        </p>
        <p className="text-xs text-amber-700 max-w-md">
          Actívalo en <strong>chrome://settings/system</strong> (o{' '}
          <strong>brave://settings/performance</strong>) → «Usar aceleración por
          hardware» → recarga la página. Mientras tanto puedes usar un
          terreno de ejemplo y editarlo después.
        </p>
        <button
          type="button"
          className="btn-primary text-sm"
          onClick={() =>
            onChangeRef.current?.({
              type: 'Polygon',
              coordinates: [
                [
                  [-66.915, 10.4865],
                  [-66.885, 10.4865],
                  [-66.885, 10.5135],
                  [-66.915, 10.5135],
                  [-66.915, 10.4865],
                ],
              ],
            })
          }
        >
          Usar terreno de ejemplo
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        style={{ height, width: '100%' }}
        className="rounded-xl overflow-hidden border border-gray-200"
      />

      <div className="absolute top-2 left-2 bg-white/90 backdrop-blur rounded-lg px-3 py-2 text-xs text-gray-600 shadow-sm max-w-[240px]">
        {finished ? (
          <span className="text-green-700 font-medium">
            ✓ Polígono definido ({pointCount} vértices)
          </span>
        ) : pointCount === 0 ? (
          <>Haz clic en el mapa para empezar a dibujar</>
        ) : (
          <>
            Clic: agregar punto · Clic derecho: deshacer · Doble clic: terminar
          </>
        )}
        <span className="block text-[9px] text-gray-400 mt-1">© OpenStreetMap · © CARTO</span>
      </div>

      <div className="absolute bottom-2 left-2 flex gap-2">
        {!finished ? (
          <>
            <button
              type="button"
              onClick={undo}
              disabled={pointCount === 0}
              className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-gray-50 disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" /> Deshacer
            </button>
            <button
              type="button"
              onClick={clear}
              disabled={pointCount === 0}
              className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-gray-50 disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4" /> Limpiar
            </button>
            <button
              type="button"
              onClick={finish}
              disabled={pointCount < 3}
              className="flex items-center gap-1 bg-green-600 text-white rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-green-700 disabled:opacity-40"
            >
              <Check className="w-4 h-4" /> Terminar
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={edit}
            className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-gray-50"
          >
            <Pencil className="w-4 h-4" /> Editar polígono
          </button>
        )}
      </div>

      {finished && areaHa > 0 && (
        <div className="absolute bottom-2 right-2 bg-green-600 text-white rounded-lg px-3 py-1.5 text-sm font-semibold shadow">
          {areaHa.toFixed(2)} ha
        </div>
      )}
    </div>
  );
}
