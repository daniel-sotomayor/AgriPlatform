import { Injectable, NotFoundException } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

export interface Parcel {
  id: string;
  user_id: string;
  name: string;
  geometry: any;
  area_ha: number;
  crop_id?: string;
  soil_type?: string;
  irrigation_method?: string;
  elevation_m?: number;
  slope_percent?: number;
  created_at: Date;
  updated_at: Date;
}

export interface CreateParcelDto {
  name: string;
  geometry: any;
  crop_id?: string;
  soil_type?: string;
  irrigation_method?: string;
  elevation_m?: number;
  slope_percent?: number;
}

@Injectable()
export class ParcelsService {
  private parcels: Map<string, Parcel> = new Map();

  async create(userId: string, dto: CreateParcelDto): Promise<Parcel> {
    const parcel: Parcel = {
      id: uuidv4(),
      user_id: userId,
      name: dto.name,
      geometry: dto.geometry,
      area_ha: this.calculateAreaHa(dto.geometry),
      crop_id: dto.crop_id,
      soil_type: dto.soil_type,
      irrigation_method: dto.irrigation_method,
      elevation_m: dto.elevation_m,
      slope_percent: dto.slope_percent,
      created_at: new Date(),
      updated_at: new Date(),
    };

    this.parcels.set(parcel.id, parcel);
    return parcel;
  }

  async findAllByUser(userId: string): Promise<Parcel[]> {
    return Array.from(this.parcels.values()).filter((p) => p.user_id === userId);
  }

  async findOne(id: string, userId: string): Promise<Parcel> {
    const parcel = this.parcels.get(id);
    if (!parcel || parcel.user_id !== userId) {
      throw new NotFoundException('Parcel not found');
    }
    return parcel;
  }

  async update(
    id: string,
    userId: string,
    dto: Partial<CreateParcelDto>,
  ): Promise<Parcel> {
    const parcel = await this.findOne(id, userId);

    const updated: Parcel = {
      ...parcel,
      ...dto,
      area_ha: dto.geometry ? this.calculateAreaHa(dto.geometry) : parcel.area_ha,
      updated_at: new Date(),
    };

    this.parcels.set(id, updated);
    return updated;
  }

  async delete(id: string, userId: string): Promise<void> {
    const parcel = await this.findOne(id, userId);
    this.parcels.delete(id);
  }

  private calculateAreaHa(geometry: any): number {
    if (!geometry || !geometry.coordinates) return 0;

    const coords = geometry.coordinates[0];
    if (!coords || coords.length < 3) return 0;

    let area = 0;
    const n = coords.length;

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += coords[i][0] * coords[j][1];
      area -= coords[j][0] * coords[i][1];
    }

    area = Math.abs(area / 2);

    const avgLat = coords.reduce((sum: number, c: number[]) => sum + c[1], 0) / n;
    const m2PerDegree = 111320 * 111320 * Math.cos((avgLat * Math.PI) / 180);
    const areaM2 = area * m2PerDegree;

    return areaM2 / 10000;
  }
}
