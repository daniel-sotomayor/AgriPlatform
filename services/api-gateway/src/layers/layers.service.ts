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
import { randomUUID } from 'node:crypto';
import * as fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import * as http from 'node:http';
import * as https from 'node:https';
import * as nodePath from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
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

// El plan free de Render suspende ms-gis tras ~15 min sin tráfico: el primer
// request recibe 502 del proxy mientras la instancia despierta (medido: hasta
// ~90-120 s). Pre-warm con /health + reintentos con backoff para que el
// usuario no lo note.
const GIS_RETRY_DELAYS_MS = [10_000, 15_000, 20_000, 25_000];
const GIS_RETRYABLE_STATUS = new Set([502, 503, 504]);
const GIS_AWAKE_ATTEMPTS = 14;
const GIS_AWAKE_DELAY_MS = 10_000;
const GIS_AWAKE_TIMEOUT_MS = 15_000;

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
    this.deleteGisFile(layer.parse_id);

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

    if (layer.parse_id) this.deleteGisFile(layer.parse_id);

    return { message: 'Capa eliminada', removed_parcels: removed };
  }

  // ── Cliente HTTP a ms-gis ─────────────────────────────────────────────────

  // Multipart en streaming puro (RFC 7578). `fetch` con FormData/Blob o con
  // ReadableStream bufferiza el archivo completo en RAM (medido: 555–631 MB
  // de RSS para 485 MB, incluso con duplex:'half') y la instancia de Render
  // (512 MB) muere por OOM → 502/503. `http.request` + `pipeline` mantiene
  // el RSS plano (medido: 126 MB para los mismos 485 MB).
  private multipartSource(
    filePath: string,
    originalname: string,
    contentType: string,
  ): { source: Readable; contentType: string } {
    const boundary = `----agri-${randomUUID()}`;
    const safeName = originalname.replace(/[\r\n"\\]/g, '_');
    const head = Buffer.from(
      `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="${safeName}"\r\n` +
        `Content-Type: ${contentType}\r\n\r\n`,
    );
    const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
    const source = Readable.from(
      (async function* () {
        // Dentro del generador: el fd solo se abre si el cuerpo se consume.
        const fileStream = createReadStream(filePath);
        yield head;
        for await (const chunk of fileStream) yield chunk as Buffer;
        yield tail;
      })(),
      { objectMode: false },
    );
    return { source, contentType: `multipart/form-data; boundary=${boundary}` };
  }

  // POST con cuerpo en streaming y respuesta JSON en memoria (respuestas de
  // ms-gis: metadata + preview de ≤200 features, siempre pequeñas).
  private postFormStream(
    urlStr: string,
    source: Readable,
    contentType: string,
  ): Promise<{ status: number; body: any }> {
    const url = new URL(urlStr);
    const transport = url.protocol === 'https:' ? https : http;
    return new Promise((resolve, reject) => {
      const req = transport.request(
        {
          protocol: url.protocol,
          hostname: url.hostname,
          port: url.port || (url.protocol === 'https:' ? 443 : 80),
          path: `${url.pathname}${url.search}`,
          method: 'POST',
          headers: { 'Content-Type': contentType },
        },
        (res) => {
          const chunks: Buffer[] = [];
          res.on('data', (chunk: Buffer) => chunks.push(chunk));
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            let body: any = null;
            if (raw) {
              try {
                body = JSON.parse(raw);
              } catch {
                body = { detail: raw.slice(0, 500) };
              }
            }
            resolve({ status: res.statusCode ?? 0, body });
          });
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      // Sin timeout la petición puede quedarse colgada indefinidamente y
      // bloquear la respuesta al usuario (subida/parseo ≤ 5 min).
      req.setTimeout(300_000, () => {
        req.destroy(new Error('timeout: ms-gis no respondió en 300 s'));
      });
      pipeline(source, req).catch(reject);
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // Sondea /health hasta que ms-gis responda (hasta ~2-4 min). Barato: evita
  // re-enviar archivos grandes contra un proxy que devuelve 502 mientras la
  // instancia despierta. No lanza: si agota, el envío real hará sus reintentos.
  private async ensureGisAwake(): Promise<void> {
    let last = '';
    for (let attempt = 0; attempt < GIS_AWAKE_ATTEMPTS; attempt++) {
      if (attempt > 0) await this.sleep(GIS_AWAKE_DELAY_MS);
      try {
        const res = await fetch(`${this.gisUrl}/health`, {
          signal: AbortSignal.timeout(GIS_AWAKE_TIMEOUT_MS),
        });
        if (res.ok) return;
        last = `HTTP ${res.status}`;
      } catch (error) {
        last = (error as Error).message;
      }
    }
    this.logger.warn(
      `ms-gis no despertó tras ${GIS_AWAKE_ATTEMPTS} intentos de /health (${last}) — procedo igualmente`,
    );
  }

  private async sendToGis(
    route: string,
    file: { path: string; originalname: string },
    ext: string,
  ): Promise<GisParseResponse> {
    const url = `${this.gisUrl}${route}`;
    await this.ensureGisAwake();
    let lastFailure = '';
    for (let attempt = 0; attempt <= GIS_RETRY_DELAYS_MS.length; attempt++) {
      if (attempt > 0) {
        const delay = GIS_RETRY_DELAYS_MS[attempt - 1];
        this.logger.warn(
          `ms-gis no responde en ${url} (${lastFailure}) — reintento ${attempt}/${GIS_RETRY_DELAYS_MS.length} en ${delay} ms`,
        );
        await this.sleep(delay);
      }

      // El source es de un solo uso: se recrea en cada intento.
      let form: { source: Readable; contentType: string };
      try {
        form = this.multipartSource(file.path, file.originalname, contentTypeFor(ext));
      } catch (error) {
        throw new BadGatewayException(
          `No se pudo leer el archivo temporal: ${(error as Error).message}`,
        );
      }

      let res: { status: number; body: any };
      try {
        res = await this.postFormStream(url, form.source, form.contentType);
      } catch (error) {
        lastFailure = (error as Error).message;
        continue;
      }
      if (GIS_RETRYABLE_STATUS.has(res.status) && attempt < GIS_RETRY_DELAYS_MS.length) {
        lastFailure = `HTTP ${res.status}`;
        continue;
      }
      if (res.status < 200 || res.status >= 300) {
        throw this.gisStatusError(res.status, res.body?.detail);
      }
      return res.body as GisParseResponse;
    }
    throw new BadGatewayException('El servicio de análisis GIS no está disponible');
  }

  private async callGisExport(
    parseId: string,
    sourceLayer: string | null,
    limit: number,
  ): Promise<{ features: any[] }> {
    await this.ensureGisAwake();
    let res: Response | undefined;
    let lastFailure = '';
    for (let attempt = 0; attempt <= GIS_RETRY_DELAYS_MS.length; attempt++) {
      if (attempt > 0) {
        const delay = GIS_RETRY_DELAYS_MS[attempt - 1];
        this.logger.warn(
          `ms-gis no responde al exportar (${lastFailure}) — reintento ${attempt}/${GIS_RETRY_DELAYS_MS.length} en ${delay} ms`,
        );
        await this.sleep(delay);
      }
      try {
        res = await fetch(`${this.gisUrl}/api/v1/gis/export`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ parse_id: parseId, layer: sourceLayer, limit }),
          signal: AbortSignal.timeout(60_000),
        });
      } catch (error) {
        res = undefined;
        lastFailure = (error as Error).message;
        continue;
      }
      if (GIS_RETRYABLE_STATUS.has(res.status) && attempt < GIS_RETRY_DELAYS_MS.length) {
        lastFailure = `HTTP ${res.status}`;
        continue;
      }
      break;
    }
    if (!res) {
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
    return this.gisStatusError(res.status, detail);
  }

  private gisStatusError(status: number, detail?: string): Error {
    const message = typeof detail === 'string' ? detail : '';
    if (status === 415) return new UnsupportedMediaTypeException(message || 'Formato no soportado');
    if (status === 400) return new BadRequestException(message || 'Archivo inválido');
    if (status === 413) return new PayloadTooLargeException(message || 'Archivo demasiado grande');
    this.logger.error(`ms-gis devolvió ${status}: ${message}`);
    return new BadGatewayException('Error al procesar la capa GIS');
  }

  // Best-effort y sin bloquear la respuesta: se dispara sin await (ms-gis
  // limpia archivos expirados igualmente) con timeout corto por seguridad.
  private deleteGisFile(parseId: string): void {
    void fetch(`${this.gisUrl}/api/v1/gis/files/${encodeURIComponent(parseId)}`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(15_000),
    }).catch(() => undefined);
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
