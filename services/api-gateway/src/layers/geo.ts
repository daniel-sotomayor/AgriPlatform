// Cálculo de área geodésica aproximada para GeoJSON Polygon/MultiPolygon
// en grados (EPSG:4326). Shoelace + factor m²/grado² por latitud media —
// misma técnica que usaba ParcelsService (parcels.service.ts), extendida a
// MultiPolygon y a huecos (interior rings).

function ringAreaDeg2(ring: number[][]): number {
  if (!ring || ring.length < 3) return 0;
  let area = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += ring[i][0] * ring[j][1];
    area -= ring[j][0] * ring[i][1];
  }
  return Math.abs(area / 2);
}

function m2PerDeg2At(avgLat: number): number {
  return 111320 * 111320 * Math.cos((avgLat * Math.PI) / 180);
}

function singlePolygonAreaM2(rings: number[][][]): number {
  if (!rings?.length) return 0;
  const outer = rings[0];
  let area = ringAreaDeg2(outer);
  for (let h = 1; h < rings.length; h++) {
    area -= ringAreaDeg2(rings[h]);
  }
  if (area <= 0 || !outer?.length) return 0;
  const avgLat = outer.reduce((sum, c) => sum + c[1], 0) / outer.length;
  return area * m2PerDeg2At(avgLat);
}

/** Área en hectáreas de una geometría GeoJSON (Polygon o MultiPolygon). */
export function calculateAreaHa(geometry: any): number {
  const coords = geometry?.coordinates;
  if (!Array.isArray(coords) || coords.length === 0) return 0;
  try {
    // MultiPolygon: coords[0][0][0] es una posición [lng, lat] (array).
    // Polygon:      coords[0][0]     es una posición [lng, lat] (número).
    const isMulti = Array.isArray(coords[0]?.[0]?.[0]);
    const polygons: number[][][] = isMulti ? coords : [coords];
    let m2 = 0;
    for (const poly of polygons) {
      m2 += singlePolygonAreaM2(poly as unknown as number[][][]);
    }
    return m2 / 10000;
  } catch {
    return 0;
  }
}

/** ¿La geometría es un polígono importable? (Point/LineString se descartan) */
export function isImportableGeometry(geometry: any): boolean {
  return Boolean(
    geometry &&
      (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') &&
      Array.isArray(geometry.coordinates) &&
      geometry.coordinates.length > 0,
  );
}

/**
 * Elige un nombre legible para la parcela a partir de los atributos del
 * feature: busca campos habituales de nombres de predio (QGIS/ArcGIS suelen
 * usar NOMBRE/nombre/name/id_predio...). Si ninguno sirve, devuelve null.
 */
export function pickNameFromProperties(
  props: Record<string, any> | null | undefined,
): string | null {
  if (!props) return null;
  const preferred = [
    'nombre',
    'name',
    'nombres',
    'predio',
    'finca',
    'nombre_predio',
    'name_predio',
    'id_predio',
    'predio_id',
    'lote',
    'label',
  ];
  const lower = (k: string) => k.toLowerCase().trim();
  for (const want of preferred) {
    for (const [k, v] of Object.entries(props)) {
      if (lower(k) === want && v !== null && v !== undefined && String(v).trim() !== '') {
        return String(v).trim();
      }
    }
  }
  return null;
}
