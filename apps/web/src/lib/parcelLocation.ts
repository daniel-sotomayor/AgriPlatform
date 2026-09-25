import { Parcel } from '@/types';

export interface ParcelLocation {
  lat: number;
  lon: number;
  label: string;
}

export function getLocationFromParcels(parcels: Parcel[]): ParcelLocation {
  const parcel = parcels[0];
  if (parcel?.geometry?.coordinates?.[0]) {
    const ring = parcel.geometry.coordinates[0];
    return {
      lon: (ring[0][0] + ring[2][0]) / 2,
      lat: (ring[0][1] + ring[2][1]) / 2,
      label: parcel.name,
    };
  }
  return { lat: 4.71, lon: -74.07, label: 'Bogotá (default)' };
}
