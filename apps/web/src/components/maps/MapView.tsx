import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface MapViewProps {
  center?: [number, number]; // [lng, lat]
  zoom?: number;
  height?: string;
  parcels?: any[];
  onParcelClick?: (parcel: any) => void;
}

// Satélite Esri (raster, sin WebGL) + etiquetas encima
const SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

export default function MapView({
  center = [-66.9, 10.5],
  zoom = 8,
  height = '400px',
  parcels = [],
  onParcelClick,
}: MapViewProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const onParcelClickRef = useRef(onParcelClick);
  onParcelClickRef.current = onParcelClick;

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = L.map(mapContainer.current, {
      center: [center[1], center[0]],
      zoom,
      attributionControl: true,
    });
    map.attributionControl.setPrefix(false);
    L.tileLayer(SATELLITE_URL, {
      maxZoom: 19,
      attribution: 'Imágenes © Esri · Maxar · Earthstar Geographics',
    }).addTo(map);

    map.createPane('esriLabels');
    const labelsPane = map.getPane('esriLabels');
    if (labelsPane) {
      labelsPane.style.zIndex = '450';
      labelsPane.style.pointerEvents = 'none';
    }
    L.tileLayer(LABELS_URL, { maxZoom: 19, pane: 'esriLabels' }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      geoLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
      geoLayerRef.current = null;
    }

    const withGeom = parcels.filter((p) => p.geometry);
    if (withGeom.length === 0) return;

    const geo = L.geoJSON(
      {
        type: 'FeatureCollection',
        features: withGeom.map((p) => ({
          type: 'Feature' as const,
          properties: { id: p.id, name: p.name, crop_id: p.crop_id },
          geometry: p.geometry,
        })),
      } as GeoJSON.FeatureCollection,
      {
        style: {
          color: '#16a34a',
          weight: 2,
          fillColor: '#22c55e',
          fillOpacity: 0.3,
        },
        onEachFeature: (feature, layer) => {
          layer.on('click', () => {
            const parcel = parcels.find((p) => p.id === feature.properties?.id);
            if (parcel) onParcelClickRef.current?.(parcel);
          });
        },
      }
    ).addTo(map);
    geoLayerRef.current = geo;

    try {
      const bounds = geo.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, { padding: [50, 50] });
    } catch {
      // sin geometría válida: se mantiene la vista actual
    }
  }, [parcels]);

  return (
    <div
      ref={mapContainer}
      style={{ height, width: '100%' }}
      className="rounded-xl overflow-hidden"
    />
  );
}
