import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  BadGatewayException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import * as fs from 'node:fs/promises';
import { openAsBlob } from 'node:fs';
import * as nodePath from 'node:path';
import { Layer } from '../database/layer.entity';
import { Parcel } from '../database/parcel.entity';
import { calculateAreaHa, isImportableGeometry, pickNameFromProperties } from './geo';

export const SUPPORTED_EXTENSIONS = ['.gpkg', '.geojson', '.json', '.zip', '.kml', '.kmz'];

export interface GisLayerMeta {
  name: string;
  geometry_type: string;
  features: number;
  crs: string | null;
  bbox: number[] | null;
}

export interface GisParseResponse {
  parse_id: string;
  layers: GisLayerMeta[];
  selected: GisLayerMeta;
  preview: { type: 'FeatureCollection'; features: any[] };
  warnings: string[];
}

export interface ConfirmOptions {
  limit?: number;
  name_field?: string;
  name_prefix?: string;
}

const MAX_NAME_LEN = 255;

@Injectable()
export class LayersService {
  private readonly logger = new Logger(LayersService.name);

  constructor(
    @InjectRepository(Layer) private layersRepo: Repository<Layer>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  private get gisUrl(): string {
    return (this.config.get<string>('GIS_SERVICE_URL') || 'http://localhost:8016').replace(
      /\/+$/,
      '',
    );
  }

  private get maxImportFeatures(): number {
    return Math.max(1, Number(this.config.get('LAYER_MAX_FEATURES') || 5000));
  }

  private get maxFileBytes(): number {
    const mb = Math.max(1, Number(this.config.get('LAYER_MAX_FILE_MB') || 512));
    return mb * 1024 * 1024;
  }

  // ── Upload: archivo → ms-gis (parse) → registro de capa + preview ────────
  async upload(
    userId: string,
    file: { path: string; originalname: string; size?: number },
  ): Promise<{ layer: Layer; preview: any; available_layers: GisLayerMeta[] }> {
    if (file.size !== undefined && file.size > this.maxFileBytes) {
      throw new PayloadTooLargeException(
        `El archivo supera el límite de ${Math.round(this.maxFileBytes / (1024 * 1024))} MB`,
      );
    }
    const ext = nodePath.extname(file.originalname).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.includes(ext)) {
      throw new UnsupportedMediaTypeException(
        `Formato no soportado: ${ext || '(sin extensión)'}. Use ${SUPPORTED_EXTENSIONS.join(', ')}`,
      );
    }

    try {
      const parsed = await this.sendToGis('/api/v1/gis/parse', file, ext);
      const layer = this.layersRepo.create({
        user_id: userId,
        name: nodePath.basename(file.originalname, ext).slice(0, MAX_NAME_LEN),
        source_file: file.originalname.slice(0, 512),
        format: ext.replace('.', ''),
        source_layer: parsed.selected?.name ?? null,
        crs_origin: parsed.selected?.crs ?? null,
        feature_count: parsed.selected?.features ?? 0,
        bbox: parsed.selected?.bbox ?? null,
        status: 'parsed',
        warnings: parsed.warnings ?? [],
        parse_id: parsed.parse_id,
      });
      const saved = await this.layersRepo.save(layer);
      this.logger.log(
        `Capa "${saved.name}" subida por ${userId}: ${saved.feature_count} features (${saved.format})`,
      );
      return { layer: saved, preview: parsed.preview, available_layers: parsed.layers ?? [] };
    } finally {
      // El archivo temporal local ya no hace falta: ms-gis guarda su copia.
      await fs.unlink(file.path).catch(() => undefined);
    }
  }

  // ── Confirm: ms-gis exporta GeoJSON → bulk de parcelas ───────────────────
  async confirm(
    userId: string,
    layerId: string,
    options: ConfirmOptions = {},
  ): Promise<{ imported: number; skipped: number; total_in_file: number; capped: boolean }> {
    const layer = await this.layersRepo.findOne({ where: { id: layerId, user_id: userId } });
    if (!layer) throw new NotFoundException('Capa no encontrada');
    if (layer.status === 'imported') {
      throw new ConflictException('La capa ya fue importada como parcelas');
    }
    if (!layer.parse_id) {
      throw new ConflictException('El archivo de la capa expiró; vuelve a subirlo');
    }

    const limit = Math.min(
      Math.max(Number(options.limit) || this.maxImportFeatures, 1),
      this.maxImportFeatures,
    );

    const fc = await this.callGisExport(layer.parse_id, layer.source_layer, limit);

    const features: any[] = Array.isArray(fc?.features) ? fc.features : [];
    const entities: Partial<Parcel>[] = [];
    let skipped = 0;
    let index = 0;

    for (const feature of features) {
      const geometry = feature?.geometry;
      if (!isImportableGeometry(geometry)) {
        skipped += 1;
        continue;
      }
      index += 1;
      const props = feature.properties || {};
      const fromAttrs = options.name_field
        ? props[options.name_field]
        : pickNameFromProperties(props);
      const raw =
        options.name_prefix !== undefined && options.name_prefix !== ''
          ? `${options.name_prefix} ${index}`
          : fromAttrs ?? `${layer.name} ${index}`;
      entities.push({
        user_id: userId,
        name: String(raw).trim().slice(0, MAX_NAME_LEN) || `${layer.name} ${index}`,
        geometry,
        area_ha: calculateAreaHa(geometry),
        crop_id: null,
        soil_type: null,
        irrigation_method: null,
        elevation_m: null,
        slope_percent: null,
        layer_id: layer.id,
      });
    }

    if (entities.length === 0) {
      throw new BadRequestException(
        'La capa no contiene polígonos válidos para importar como parcelas',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.insert(Parcel, entities as any);
      await manager.update(
        Layer,
        layer.id,
        { status: 'imported', imported_count: entities.length, parse_id: null },
      );
    });

    // El archivo temporal en ms-gis ya no se necesita (best-effort).
    await this.deleteGisFile(layer.parse_id);

    this.logger.log(
      `Capa "${layer.name}" importada por ${userId}: ${entities.length} parcelas (${skipped} descartadas)`,
    );
    return {
      imported: entities.length,
      skipped,
      total_in_file: layer.feature_count,
      capped: layer.feature_count > entities.length,
    };
  }

  async list(userId: string): Promise<Layer[]> {
    return this.layersRepo.find({ where: { user_id: userId }, order: { created_at: 'DESC' } });
  }

  async remove(
    userId: string,
    layerId: string,
  ): Promise<{ message: string; removed_parcels: number }> {
    const layer = await this.layersRepo.findOne({ where: { id: layerId, user_id: userId } });
    if (!layer) throw new NotFoundException('Capa no encontrada');

    let removed = 0;
    await this.dataSource.transaction(async (manager) => {
      const del = await manager.delete(Parcel, { layer_id: layer.id });
      removed = del.affected ?? 0;
      await manager.delete(Layer, layer.id);
    });

    if (layer.parse_id) await this.deleteGisFile(layer.parse_id);

    return { message: 'Capa eliminada', removed_parcels: removed };
  }

  // ── Cliente HTTP a ms-gis ─────────────────────────────────────────────────

  private async sendToGis(
    route: string,
    file: { path: string; originalname: string },
    ext: string,
  ): Promise<GisParseResponse> {
    let form: FormData;
    try {
      const blob = await openAsBlob(file.path, { type: contentTypeFor(ext) });
      form = new FormData();
      form.append('file', blob, file.originalname);
    } catch (error) {
      throw new BadGatewayException(
        `No se pudo leer el archivo temporal: ${(error as Error).message}`,
      );
    }

    let res: Response;
    try {
      res = await fetch(`${this.gisUrl}${route}`, { method: 'POST', body: form });
    } catch (error) {
      this.logger.error(`ms-gis inaccesible (${this.gisUrl}${route}): ${(error as Error).message}`);
      throw new BadGatewayException('El servicio de análisis GIS no está disponible');
    }
    if (!res.ok) {
      throw await this.gisError(res);
    }
    return (await res.json()) as GisParseResponse;
  }

  private async callGisExport(
    parseId: string,
    sourceLayer: string | null,
    limit: number,
  ): Promise<{ features: any[] }> {
    let res: Response;
    try {
      res = await fetch(`${this.gisUrl}/api/v1/gis/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parse_id: parseId, layer: sourceLayer, limit }),
      });
    } catch (error) {
      this.logger.error(`ms-gis inaccesible al exportar: ${(error as Error).message}`);
      throw new BadGatewayException('El servicio de análisis GIS no está disponible');
    }
    if (res.status === 404) {
      throw new ConflictException('El archivo de la capa expiró; vuelve a subirlo');
    }
    if (!res.ok) throw await this.gisError(res);
    return (await res.json()) as { features: any[] };
  }

  private async gisError(res: Response): Promise<Error> {
    let detail = '';
    try {
      const body = await res.json();
      detail = typeof body?.detail === 'string' ? body.detail : JSON.stringify(body?.detail ?? '');
    } catch {
      detail = '';
    }
    if (res.status === 415) return new UnsupportedMediaTypeException(detail || 'Formato no soportado');
    if (res.status === 400) return new BadRequestException(detail || 'Archivo inválido');
    if (res.status === 413) return new PayloadTooLargeException(detail || 'Archivo demasiado grande');
    this.logger.error(`ms-gis devolvió ${res.status}: ${detail}`);
    return new BadGatewayException('Error al procesar la capa GIS');
  }

  private async deleteGisFile(parseId: string): Promise<void> {
    try {
      await fetch(`${this.gisUrl}/api/v1/gis/files/${encodeURIComponent(parseId)}`, {
        method: 'DELETE',
      });
    } catch {
      // best-effort: ms-gis limpia archivos expirados igualmente
    }
  }
}

function contentTypeFor(ext: string): string {
  switch (ext) {
    case '.gpkg':
      return 'application/geopackage+sqlite3';
    case '.geojson':
    case '.json':
      return 'application/geo+json';
    case '.zip':
      return 'application/zip';
    case '.kml':
      return 'application/vnd.google-earth.kml+xml';
    case '.kmz':
      return 'application/vnd.google-earth.kmz';
    default:
      return 'application/octet-stream';
  }
}
