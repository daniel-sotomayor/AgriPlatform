import { Parcel } from '@/types';

export interface ParcelLocation {
  lat: number;
  lon: number;
  label: string;
}

// Geolocalización del navegador, cacheada: una sola petición de permiso por
// sesión y un solo intento (si el usuario la deniega no se vuelve a preguntar).
let geoPromise: Promise<{ lat: number; lon: number } | null> | null = null;

function getBrowserLocation(): Promise<{ lat: number; lon: number } | null> {
  if (geoPromise) return geoPromise;
  geoPromise = new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }
    );
  });
  return geoPromise;
}

// Ubicación de la primera parcela que tenga geometría (centro del polígono)
export function getLocationFromParcels(
  parcels: Parcel[]
): ParcelLocation | null {
  const parcel = parcels.find((p) => p.geometry?.coordinates?.[0]?.length >= 4);
  if (parcel) {
    const ring = parcel.geometry!.coordinates[0];
    return {
      lon: (ring[0][0] + ring[2][0]) / 2,
      lat: (ring[0][1] + ring[2][1]) / 2,
      label: parcel.name,
    };
  }
  return null;
}

// Prioridad: parcela con geometría → ubicación real del navegador → Bogotá.
export async function resolveLocation(
  parcels: Parcel[]
): Promise<ParcelLocation> {
  const fromParcel = getLocationFromParcels(parcels);
  if (fromParcel) return fromParcel;

  const geo = await getBrowserLocation();
  if (geo) return { ...geo, label: 'Tu ubicación' };

  return { lat: 4.71, lon: -74.07, label: 'Bogotá (default)' };
}
