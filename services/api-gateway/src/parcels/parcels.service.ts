import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Layer } from '../database/layer.entity';
import { Parcel } from '../database/parcel.entity';

export type ParcelWithLayer = Parcel & { layer_name: string | null };

export interface GeometryEvaluation {
  valid: boolean;
  reason?: string;
  areaHa: number;
}

export interface PaginatedParcels {
  items: Parcel[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export interface ListParcelsOptions {
  page?: number;
  limit?: number;
}

const MAX_PARCELS_PER_PAGE = 200;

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
  constructor(
    @InjectRepository(Parcel) private parcelsRepo: Repository<Parcel>,
  ) {}

  async create(userId: string, dto: CreateParcelDto): Promise<Parcel> {
    const evaluated = await this.evaluateGeometry(dto.geometry);
    const parcel = this.parcelsRepo.create({
      user_id: userId,
      name: dto.name,
      geometry: dto.geometry,
      area_ha: evaluated.areaHa,
      crop_id: dto.crop_id ?? null,
      soil_type: dto.soil_type ?? null,
      irrigation_method: dto.irrigation_method ?? null,
      elevation_m: dto.elevation_m ?? null,
      slope_percent: dto.slope_percent ?? null,
    });
    return this.parcelsRepo.save(parcel);
  }

  async findAllByUser(
    userId: string,
    options?: ListParcelsOptions,
  ): Promise<Parcel[] | PaginatedParcels> {
    // Sin page/limit se mantiene el contrato histórico (array completo).
    // Con page o limit se pagina con take/skip y se devuelve el envelope.
    if (options?.page === undefined && options?.limit === undefined) {
      const parcels = await this.parcelsRepo.find({
        where: { user_id: userId },
        order: { created_at: 'DESC' },
      });
      return this.attachLayerNames(userId, parcels);
    }

    // Math.max(NaN, 1) es NaN: normalizamos antes de tocar take/skip
    const rawLimit = Number(options.limit ?? 50);
    const limit = Math.min(
      Math.max(Number.isFinite(rawLimit) ? rawLimit : 50, 1),
      MAX_PARCELS_PER_PAGE,
    );
    const rawPage = Number(options.page ?? 1);
    const page = Math.max(Number.isFinite(rawPage) ? rawPage : 1, 1);
    const [items, total] = await this.parcelsRepo.findAndCount({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  }

  async findOne(id: string, userId: string): Promise<Parcel> {
    const parcel = await this.parcelsRepo.findOne({ where: { id, user_id: userId } });
    if (!parcel) {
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

    if (dto.name !== undefined) parcel.name = dto.name;
    if (dto.geometry !== undefined) {
      const evaluated = await this.evaluateGeometry(dto.geometry);
      parcel.geometry = dto.geometry;
      parcel.area_ha = evaluated.areaHa;
    }
    if (dto.crop_id !== undefined) parcel.crop_id = dto.crop_id;
    if (dto.soil_type !== undefined) parcel.soil_type = dto.soil_type;
    if (dto.irrigation_method !== undefined) parcel.irrigation_method = dto.irrigation_method;
    if (dto.elevation_m !== undefined) parcel.elevation_m = dto.elevation_m;
    if (dto.slope_percent !== undefined) parcel.slope_percent = dto.slope_percent;

    return this.parcelsRepo.save(parcel);
  }

  async delete(id: string, userId: string): Promise<void> {
    const parcel = await this.findOne(id, userId);
    await this.parcelsRepo.remove(parcel);
  }

  // G7d: añade layer_name a las parcelas importadas de capas (badge de
  // origen en el frontend). Una sola query extra solo si hay vinculadas.
  private async attachLayerNames(
    userId: string,
    parcels: Parcel[],
  ): Promise<ParcelWithLayer[]> {
    const ids = [...new Set(parcels.map((p) => p.layer_id).filter(Boolean))] as string[];
    if (ids.length === 0) {
      return parcels.map((p) => ({ ...p, layer_name: null }));
    }
    const layers = await this.parcelsRepo.manager.find(Layer, {
      where: { id: In(ids), user_id: userId },
      select: { id: true, name: true },
    });
    const byId = new Map(layers.map((l) => [l.id, l.name]));
    return parcels.map((p) => ({
      ...p,
      layer_name: p.layer_id ? (byId.get(p.layer_id) ?? null) : null,
    }));
  }

  // G5 — validación real con PostGIS (ST_IsValid) y área geodésica
  // (ST_Area::geography) en una sola query. Si PostGIS no está disponible
  // (error de función/undefined, p. ej. entorno de tests sin extensión) se
  // cae al cálculo planar previo sin validar; cualquier otro error de la
  // query es la geometría y se rechaza como 400.
  private async evaluateGeometry(geometry: any): Promise<GeometryEvaluation> {
    try {
      const rows = await this.parcelsRepo.query(
        `SELECT ST_IsValid(g) AS valid,
                ST_IsValidReason(g) AS reason,
                COALESCE(ST_Area(g::geography) / 10000.0, 0) AS ha
         FROM (SELECT ST_SetSRID(ST_GeomFromGeoJSON($1), 4326) AS g) s`,
        [JSON.stringify(geometry)],
      );
      const row = rows?.[0];
      if (!row) throw new Error('sin resultado');
      const valid = row.valid === true || row.valid === 't';
      if (!valid) {
        throw new BadRequestException(
          `Geometría inválida: ${row.reason ?? 'ST_IsValid = false'}`,
        );
      }
      return { valid: true, areaHa: Number(row.ha) || 0 };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      const msg = String((error as Error)?.message ?? '');
      if (/does not exist|UndefinedFunction|postgis/i.test(msg)) {
        return { valid: true, areaHa: this.calculateAreaHa(geometry) };
      }
      throw new BadRequestException('Geometría inválida');
    }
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
