import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Undo2, Trash2, Check, Pencil } from 'lucide-react';

type LngLat = [number, number]; // orden GeoJSON: [lng, lat]

interface PolygonDrawMapProps {
  initial?: GeoJSON.Polygon | null;
  onChange?: (geometry: GeoJSON.Polygon | null) => void;
  height?: string;
}

// Imágenes satelitales reales (Esri World Imagery) — gratuitas, sin API key.
// Raster (Leaflet): NO necesita WebGL, funciona en cualquier equipo.
const SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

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
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const coordsRef = useRef<LngLat[]>([]);
  const hoverRef = useRef<LngLat | null>(null);
  const finishedRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [pointCount, setPointCount] = useState(0);
  const [finished, setFinished] = useState(false);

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
    const layer = layerRef.current;
    if (!layer) return;
    layer.clearLayers();
    const coords = coordsRef.current;
    const latlngs = coords.map(([lng, lat]) => [lat, lng] as L.LatLngExpression);

    if (coords.length >= 3) {
      L.polygon(latlngs, {
        color: '#16a34a',
        weight: 3,
        fillColor: '#22c55e',
        fillOpacity: finishedRef.current ? 0.25 : 0.12,
      }).addTo(layer);
    } else if (coords.length >= 2) {
      L.polyline(latlngs, { color: '#16a34a', weight: 3 }).addTo(layer);
    }

    const hover = hoverRef.current;
    if (!finishedRef.current && coords.length >= 1 && hover) {
      L.polyline([latlngs[latlngs.length - 1], [hover[1], hover[0]]], {
        color: '#16a34a',
        weight: 2,
        dashArray: '4 6',
      }).addTo(layer);
    }

    coords.forEach(([lng, lat]) => {
      L.circleMarker([lat, lng], {
        radius: 6,
        color: '#16a34a',
        weight: 3,
        fillColor: '#ffffff',
        fillOpacity: 1,
      }).addTo(layer);
    });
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
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [10.5, -66.9],
      zoom: 9,
      doubleClickZoom: false,
      zoomControl: false,
      // La atribución se muestra en el panel de info (el control por defecto
      // se superpone a los botones de dibujo en pantallas pequeñas).
      attributionControl: false,
    });

    L.tileLayer(SATELLITE_URL, { maxZoom: 19 }).addTo(map);

    // Etiquetas de lugares encima de lo dibujado, sin capturar clics
    map.createPane('esriLabels');
    const labelsPane = map.getPane('esriLabels');
    if (labelsPane) {
      labelsPane.style.zIndex = '450'; // overlayPane = 400
      labelsPane.style.pointerEvents = 'none';
    }
    L.tileLayer(LABELS_URL, { maxZoom: 19, pane: 'esriLabels' }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (initial && initial.coordinates?.[0]?.length >= 4) {
      coordsRef.current = initial.coordinates[0]
        .slice(0, -1)
        .map((c) => [c[0], c[1]] as LngLat);
      finishedRef.current = true;
      setFinished(true);
      setPointCount(coordsRef.current.length);
    }
    refresh();
    if (coordsRef.current.length > 0) emit();

    map.on('click', (e) => {
      if (finishedRef.current) return;
      setCoords([...coordsRef.current, [e.latlng.lng, e.latlng.lat]]);
      emit();
    });

    map.on('mousemove', (e) => {
      if (finishedRef.current || coordsRef.current.length === 0) return;
      hoverRef.current = [e.latlng.lng, e.latlng.lat];
      refresh();
    });

    map.on('mouseout', () => {
      if (hoverRef.current) {
        hoverRef.current = null;
        refresh();
      }
    });

    map.on('contextmenu', (e) => {
      e.originalEvent.preventDefault();
      if (finishedRef.current) return;
      setCoords(coordsRef.current.slice(0, -1));
      emit();
    });

    map.on('dblclick', (e) => {
      e.originalEvent.preventDefault();
      finish();
    });

    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        map.setView([pos.coords.latitude, pos.coords.longitude], 13, {
          animate: true,
        });
      },
      () => {},
      { timeout: 5000 }
    );

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const container = mapRef.current?.getContainer();
    if (container) container.style.cursor = finished ? '' : 'crosshair';
  }, [finished]);

  const areaHa = finished ? ringArea(coordsRef.current) / 10000 : 0;

  return (
    <div className="relative">
      <div
        ref={containerRef}
        style={{ height, width: '100%' }}
        className="rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700"
      />

      <div className="absolute top-2 left-2 bg-white dark:bg-gray-800/90 backdrop-blur rounded-lg px-3 py-2 text-xs text-gray-600 dark:text-gray-400 shadow-sm max-w-[240px] z-[500]">
        {finished ? (
          <span className="text-green-700 dark:text-green-300 font-medium">
            ✓ Polígono definido ({pointCount} vértices)
          </span>
        ) : pointCount === 0 ? (
          <>Haz clic en el mapa para empezar a dibujar</>
        ) : (
          <>
            Clic: agregar punto · Clic derecho: deshacer · Doble clic: terminar
          </>
        )}
        <span className="block text-[9px] text-gray-400 mt-1">
          Imágenes satelitales © Esri · Maxar · Earthstar
        </span>
      </div>

      <div className="absolute bottom-2 left-2 flex gap-2 z-[500]">
        {!finished ? (
          <>
            <button
              type="button"
              onClick={undo}
              disabled={pointCount === 0}
              className="flex items-center gap-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" /> Deshacer
            </button>
            <button
              type="button"
              onClick={clear}
              disabled={pointCount === 0}
              className="flex items-center gap-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40"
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
            className="flex items-center gap-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-1.5 text-sm shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            <Pencil className="w-4 h-4" /> Editar polígono
          </button>
        )}
      </div>

      {finished && areaHa > 0 && (
        <div className="absolute bottom-2 right-2 bg-green-600 text-white rounded-lg px-3 py-1.5 text-sm font-semibold shadow z-[500]">
          {areaHa.toFixed(2)} ha
        </div>
      )}
    </div>
  );
}
