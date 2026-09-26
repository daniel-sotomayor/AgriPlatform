import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { isWebGLAvailable } from './webgl';

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
  height?: string;
  parcels?: any[];
  onParcelClick?: (parcel: any) => void;
}

export default function MapView({
  center = [-66.9, 10.5],
  zoom = 8,
  height = '400px',
  parcels = [],
  onParcelClick,
}: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  // maplibre lanza excepción sin WebGL → pantalla en blanco; fallback en vez de crash
  const [webglOk] = useState(() => isWebGLAvailable());

  useEffect(() => {
    if (!webglOk) return;
    if (!mapContainer.current) return;

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      center: center,
      zoom: zoom,
    });

    map.current.addControl(new maplibregl.NavigationControl(), 'top-right');
    map.current.addControl(new maplibregl.ScaleControl({}), 'bottom-left');

    map.current.on('load', () => {
      setMapLoaded(true);
    });

    return () => {
      map.current?.remove();
    };
  }, [webglOk]);

  useEffect(() => {
    if (!map.current || !mapLoaded) return;

    // Remove existing layers
    if (map.current.getLayer('parcels-fill')) {
      map.current.removeLayer('parcels-fill');
    }
    if (map.current.getLayer('parcels-border')) {
      map.current.removeLayer('parcels-border');
    }
    if (map.current.getSource('parcels')) {
      map.current.removeSource('parcels');
    }

    if (parcels.length === 0) return;

    const features = parcels
      .filter((p) => p.geometry)
      .map((p) => ({
        type: 'Feature' as const,
        properties: { id: p.id, name: p.name, crop_id: p.crop_id },
        geometry: p.geometry,
      }));

    if (features.length === 0) return;

    map.current.addSource('parcels', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features,
      },
    });

    map.current.addLayer({
      id: 'parcels-fill',
      type: 'fill',
      source: 'parcels',
      paint: {
        'fill-color': '#22c55e',
        'fill-opacity': 0.3,
      },
    });

    map.current.addLayer({
      id: 'parcels-border',
      type: 'line',
      source: 'parcels',
      paint: {
        'line-color': '#16a34a',
        'line-width': 2,
      },
    });

    // Click handler
    map.current.on('click', 'parcels-fill', (e) => {
      if (e.features && e.features.length > 0) {
        const feature = e.features[0];
        const parcel = parcels.find((p) => p.id === feature.properties?.id);
        if (parcel && onParcelClick) {
          onParcelClick(parcel);
        }
      }
    });

    // Fit bounds
    if (features.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      features.forEach((f) => {
        const coords = (f.geometry as any).coordinates[0];
        coords.forEach((coord: [number, number]) => bounds.extend(coord));
      });
      map.current.fitBounds(bounds, { padding: 50 });
    }
  }, [parcels, mapLoaded]);

  if (!webglOk) {
    return (
      <div
        style={{ height, width: '100%' }}
        className="rounded-xl border border-amber-300 bg-amber-50 flex items-center justify-center p-4 text-center"
      >
        <p className="text-xs sm:text-sm text-amber-800 max-w-md">
          <strong>Mapa no disponible:</strong> tu navegador tiene WebGL
          deshabilitado. Activa la aceleración por hardware en{' '}
          <strong>chrome://settings/system</strong> (o{' '}
          <strong>brave://settings/performance</strong>) y recarga.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={mapContainer}
      style={{ height, width: '100%' }}
      className="rounded-xl overflow-hidden"
    />
  );
}
