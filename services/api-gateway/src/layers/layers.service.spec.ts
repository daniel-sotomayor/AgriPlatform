import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import * as fsPromises from 'node:fs/promises';
import { Readable } from 'node:stream';
import { LayersService } from './layers.service';

// typeorm/@nestjs/typeorm son ESM-only: Jest (CJS) no los parsea → stub local
jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('typeorm', () => ({
  Repository: class Repository {},
  DataSource: class DataSource {},
  Entity: () => () => undefined,
  PrimaryGeneratedColumn: () => () => undefined,
  Column: () => () => undefined,
  CreateDateColumn: () => () => undefined,
  UpdateDateColumn: () => () => undefined,
  Index: () => () => undefined,
}));
// El upload hacia ms-gis usa un Readable (streaming multipart vía
// http.request): el transporte se espía en cada test, así que
// createReadStream jamás abre el archivo.

const GPKG_FILE = { path: '/tmp/layer-test.gpkg', originalname: 'predios.gpkg', size: 1024 };

const PARSED_OK = {
  parse_id: 'p-123',
  layers: [
    { name: 'ta_poligonales2', geometry_type: 'Polygon', features: 10, crs: 'EPSG:4189', bbox: [-77, 1, -60, 12] },
  ],
  selected: { name: 'ta_poligonales2', geometry_type: 'Polygon', features: 10, crs: 'EPSG:4189', bbox: [-77, 1, -60, 12] },
  preview: { type: 'FeatureCollection', features: [] },
  warnings: ['CRS reproyectado a EPSG:4326'],
};

const POLYGON_FEATURE = {
  type: 'Feature',
  properties: { NOMBRE: 'Hacienda Palo' },
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [0, 0],
        [0.01, 0],
        [0.01, 0.01],
        [0, 0.01],
        [0, 0],
      ],
    ],
  },
};

function jsonResponse(body: any, status = 200): any {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe('LayersService (Fase G)', () => {
  let service: LayersService;
  let layersRepo: any;
  let dataSource: any;
  let config: any;
  let fetchMock: jest.Mock;
  let postSpy: jest.SpyInstance;
  let sleepSpy: jest.SpyInstance;
  let awakeSpy: jest.SpyInstance;
  let unlinkSpy: jest.SpyInstance;

  beforeEach(() => {
    layersRepo = {
      create: jest.fn((data: any) => ({ ...data })),
      save: jest.fn((layer: any) => Promise.resolve({ id: 'layer-1', ...layer })),
      find: jest.fn().mockResolvedValue([]),
      findOne: jest.fn(),
    };
    dataSource = {
      transaction: jest.fn(async (cb: any) => cb({ insert: jest.fn(), update: jest.fn() })),
    };
    config = {
      get: jest.fn((key: string) => {
        const map: Record<string, string> = {
          GIS_SERVICE_URL: 'http://gis:8016',
          LAYER_MAX_FEATURES: '5000',
          LAYER_MAX_FILE_MB: '512',
        };
        return map[key];
      }),
    };
    // Por defecto resuelve: deleteGisFile se dispara sin await y encadena .catch
    fetchMock = jest.fn().mockResolvedValue(jsonResponse({}));
    (global as any).fetch = fetchMock;
    service = new LayersService(layersRepo, dataSource, config);
    // Transporte del upload hacia ms-gis (streaming http.request): se espía
    // para no hacer red ni leer el archivo de prueba.
    postSpy = jest.spyOn(service as any, 'postFormStream');
    // Reintentos por cold start: sin esta espía los tests dormirían 10-25 s.
    sleepSpy = jest.spyOn(service as any, 'sleep').mockResolvedValue(undefined);
    // Pre-warm de /health: aislado por defecto (se restaura en su test propio).
    awakeSpy = jest.spyOn(service as any, 'ensureGisAwake').mockResolvedValue(undefined);
    unlinkSpy = jest.spyOn(fsPromises, 'unlink').mockResolvedValue(undefined);
  });

  afterEach(() => {
    postSpy.mockRestore();
    sleepSpy.mockRestore();
    awakeSpy.mockRestore();
    unlinkSpy.mockRestore();
    delete (global as any).fetch;
  });

  describe('upload', () => {
    it('parsea con ms-gis y registra la capa como parsed', async () => {
      postSpy.mockResolvedValue({ status: 200, body: PARSED_OK });

      const res: any = await service.upload('u1', GPKG_FILE);

      expect(postSpy).toHaveBeenCalledWith(
        'http://gis:8016/api/v1/gis/parse',
        expect.any(Readable),
        expect.stringContaining('multipart/form-data; boundary='),
      );
      expect(layersRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: 'u1',
          name: 'predios',
          format: 'gpkg',
          status: 'parsed',
          feature_count: 10,
          source_layer: 'ta_poligonales2',
          parse_id: 'p-123',
        }),
      );
      expect(res.layer.id).toBe('layer-1');
      expect(res.preview.type).toBe('FeatureCollection');
      expect(res.available_layers).toHaveLength(1);
    });

    it('rechaza extensiones no soportadas sin llamar a ms-gis', async () => {
      await expect(
        service.upload('u1', { path: '/tmp/a.txt', originalname: 'a.txt' }),
      ).rejects.toThrow(UnsupportedMediaTypeException);
      expect(postSpy).not.toHaveBeenCalled();
    });

    it('rechaza archivos sobre LAYER_MAX_FILE_MB', async () => {
      await expect(
        service.upload('u1', { ...GPKG_FILE, size: 600 * 1024 * 1024 }),
      ).rejects.toThrow(PayloadTooLargeException);
      expect(postSpy).not.toHaveBeenCalled();
    });

    it('convierte errores 415 de ms-gis en UnsupportedMediaTypeException', async () => {
      postSpy.mockResolvedValue({ status: 415, body: { detail: 'driver no soportado' } });
      await expect(service.upload('u1', GPKG_FILE)).rejects.toThrow(
        UnsupportedMediaTypeException,
      );
    });

    it('ms-gis caído → BadGatewayException', async () => {
      postSpy.mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(service.upload('u1', GPKG_FILE)).rejects.toThrow(
        'El servicio de análisis GIS no está disponible',
      );
      expect(postSpy).toHaveBeenCalledTimes(5);
      expect(sleepSpy).toHaveBeenCalledTimes(4);
    });

    it('502 transitorio (cold start) → reintenta hasta 200', async () => {
      postSpy
        .mockResolvedValueOnce({ status: 502, body: {} })
        .mockResolvedValueOnce({ status: 503, body: {} })
        .mockResolvedValueOnce({ status: 200, body: PARSED_OK });

      const res: any = await service.upload('u1', GPKG_FILE);

      expect(postSpy).toHaveBeenCalledTimes(3);
      expect(sleepSpy).toHaveBeenCalledTimes(2);
      expect(res.layer.parse_id).toBe('p-123');
    });

    it('415 no se reintenta', async () => {
      postSpy.mockResolvedValue({ status: 415, body: { detail: 'ext' } });
      await expect(service.upload('u1', GPKG_FILE)).rejects.toThrow(
        UnsupportedMediaTypeException,
      );
      expect(postSpy).toHaveBeenCalledTimes(1);
      expect(sleepSpy).not.toHaveBeenCalled();
    });
  });

  describe('ensureGisAwake', () => {
    it('espera hasta que /health responda 200', async () => {
      awakeSpy.mockRestore();
      fetchMock
        .mockResolvedValueOnce(jsonResponse({}, 502))
        .mockResolvedValueOnce(jsonResponse({ status: 'healthy' }));

      await (service as any).ensureGisAwake();

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(sleepSpy).toHaveBeenCalledTimes(1);
    });

    it('agota los intentos sin lanzar (el envío reintenta aparte)', async () => {
      awakeSpy.mockRestore();
      fetchMock.mockResolvedValue(jsonResponse({}, 502));

      await expect((service as any).ensureGisAwake()).resolves.toBeUndefined();

      expect(fetchMock).toHaveBeenCalledTimes(14);
      expect(sleepSpy).toHaveBeenCalledTimes(13);
    });
  });

  describe('confirm', () => {
    const layerParsed = () => ({
      id: 'layer-1',
      user_id: 'u1',
      name: 'predios',
      status: 'parsed',
      parse_id: 'p-123',
      source_layer: 'ta_poligonales2',
      feature_count: 10,
    });

    it('importa solo polígonos y descarta el resto', async () => {
      layersRepo.findOne.mockResolvedValue(layerParsed());
      const insert = jest.fn().mockResolvedValue(undefined);
      dataSource.transaction.mockImplementation(async (cb: any) => cb({ insert, update: jest.fn() }));
      fetchMock.mockResolvedValue(
        jsonResponse({
          features: [
            POLYGON_FEATURE,
            { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [1, 2] } },
            { type: 'Feature', properties: {}, geometry: null },
          ],
        }),
      );

      const res: any = await service.confirm('u1', 'layer-1');

      expect(res.imported).toBe(1);
      expect(res.skipped).toBe(2);
      expect(res.total_in_file).toBe(10);
      expect(res.capped).toBe(true);
      const [Entity, entities] = insert.mock.calls[0];
      expect(Entity).toBeDefined();
      expect(entities).toHaveLength(1);
      expect(entities[0]).toMatchObject({
        user_id: 'u1',
        name: 'Hacienda Palo',
        layer_id: 'layer-1',
      });
      expect(entities[0].area_ha).toBeGreaterThan(0);
      expect(fetchMock).toHaveBeenCalledWith(
        'http://gis:8016/api/v1/gis/export',
        expect.objectContaining({ method: 'POST' }),
      );
    });

    it('404 de ms-gis (archivo expirado) → ConflictException', async () => {
      layersRepo.findOne.mockResolvedValue(layerParsed());
      fetchMock.mockResolvedValue(jsonResponse({}, 404));
      await expect(service.confirm('u1', 'layer-1')).rejects.toThrow(ConflictException);
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('502 transitorio en export → reintenta hasta 200', async () => {
      layersRepo.findOne.mockResolvedValue(layerParsed());
      fetchMock
        .mockResolvedValueOnce(jsonResponse({}, 502))
        .mockResolvedValueOnce(jsonResponse({ features: [POLYGON_FEATURE] }));
      const res: any = await service.confirm('u1', 'layer-1');
      expect(res.imported).toBe(1);
      const exportCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/export'));
      expect(exportCalls).toHaveLength(2);
      expect(sleepSpy).toHaveBeenCalledTimes(1);
    });

    it('capa ya importada → ConflictException', async () => {
      layersRepo.findOne.mockResolvedValue({ ...layerParsed(), status: 'imported' });
      await expect(service.confirm('u1', 'layer-1')).rejects.toThrow(ConflictException);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('sin parse_id (expirada) → ConflictException', async () => {
      layersRepo.findOne.mockResolvedValue({ ...layerParsed(), parse_id: null });
      await expect(service.confirm('u1', 'layer-1')).rejects.toThrow(ConflictException);
    });

    it('capa inexistente → NotFoundException', async () => {
      layersRepo.findOne.mockResolvedValue(null);
      await expect(service.confirm('u1', 'no-existe')).rejects.toThrow(NotFoundException);
    });

    it('ninguna geometría importable → BadRequestException', async () => {
      layersRepo.findOne.mockResolvedValue(layerParsed());
      fetchMock.mockResolvedValue(
        jsonResponse({
          features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } }],
        }),
      );
      await expect(service.confirm('u1', 'layer-1')).rejects.toThrow(BadRequestException);
    });

    it('respeta el límite configurado (clamp a LAYER_MAX_FEATURES)', async () => {
      layersRepo.findOne.mockResolvedValue(layerParsed());
      fetchMock.mockResolvedValue(jsonResponse({ features: [] }));
      await service.confirm('u1', 'layer-1', { limit: 999999 }).catch(() => undefined);
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.limit).toBe(5000);
    });
  });

  describe('remove / list', () => {
    it('elimina la capa y sus parcelas dentro de una transacción', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        status: 'imported',
        parse_id: null,
      });
      const del = jest.fn().mockResolvedValue({ affected: 3 });
      const manager = { delete: del };
      dataSource.transaction.mockImplementation(async (cb: any) => cb(manager));

      const res: any = await service.remove('u1', 'layer-1');

      expect(del).toHaveBeenCalledTimes(2);
      expect(res.removed_parcels).toBe(3);
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('remove de capa ajena → NotFoundException', async () => {
      layersRepo.findOne.mockResolvedValue(null);
      await expect(service.remove('u1', 'otra')).rejects.toThrow(NotFoundException);
    });

    it('list filtra por usuario', async () => {
      await service.list('u9');
      expect(layersRepo.find).toHaveBeenCalledWith({
        where: { user_id: 'u9' },
        order: { created_at: 'DESC' },
      });
    });
  });
});
