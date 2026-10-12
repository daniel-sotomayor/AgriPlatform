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
      update: jest.fn().mockResolvedValue({ affected: 1 }),
      // Reserva atomica del confirm (UPDATE ... WHERE status IN (...))
      reserveExecute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    layersRepo.createQueryBuilder = jest.fn(() => ({
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: () => layersRepo.reserveExecute(),
    }));
    const managerQB = jest.fn(() => ({
      delete: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    }));
    dataSource = {
      transaction: jest.fn(async (cb: any) =>
        cb({ insert: jest.fn(), update: jest.fn(), delete: jest.fn(), createQueryBuilder: managerQB }),
      ),
      query: jest.fn().mockResolvedValue([]),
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
          available_layers: PARSED_OK.layers,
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

      expect(res.status).toBe('imported');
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
        properties: { NOMBRE: 'Hacienda Palo' },
      });
      expect(entities[0].area_ha).toBeGreaterThan(0);
      // G7b: guarda los campos de atributos para la futura tabla de atributos
      expect(layersRepo.update).toHaveBeenCalledWith(
        'layer-1',
        expect.objectContaining({
          status: 'imported',
          attribute_fields: expect.arrayContaining(['NOMBRE']),
          parse_id: null,
        }),
      );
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
      layersRepo.findOne.mockResolvedValue({ ...layerParsed(), feature_count: 999999 });
      fetchMock.mockResolvedValue(jsonResponse({ features: [] }));
      await service.confirm('u1', 'layer-1', { limit: 999999 }).catch(() => undefined);
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.limit).toBe(5000);
    });
  });

  describe('remove / list', () => {
    it('elimina la capa y sus parcelas dentro de una transaccion', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        status: 'imported',
        parse_id: null,
      });
      const del = jest.fn().mockResolvedValue({ affected: 3 });
      const delLayer = jest.fn().mockResolvedValue({ affected: 1 });
      const manager = {
        delete: del,
        createQueryBuilder: jest.fn(() => ({
          delete: jest.fn().mockReturnThis(),
          from: jest.fn().mockReturnThis(),
          where: jest.fn().mockReturnThis(),
          execute: delLayer,
        })),
      };
      dataSource.transaction.mockImplementation(async (cb: any) => cb(manager));

      const res: any = await service.remove('u1', 'layer-1');

      expect(delLayer).toHaveBeenCalledTimes(1);
      expect(del).toHaveBeenCalledTimes(1);
      expect(res.removed_parcels).toBe(3);
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    });

    it('remove de capa ajena → NotFoundException', async () => {
      layersRepo.findOne.mockResolvedValue(null);
      await expect(service.remove('u1', 'otra')).rejects.toThrow(NotFoundException);
    });

    it('remove durante importacion → ConflictException sin transaccion', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        status: 'importing',
        parse_id: 'p-123',
      });
      await expect(service.remove('u1', 'layer-1')).rejects.toThrow(ConflictException);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('list filtra por usuario', async () => {
      await service.list('u9');
      expect(layersRepo.find).toHaveBeenCalledWith({
        where: { user_id: 'u9' },
        order: { created_at: 'DESC' },
      });
    });

    it('list recupera un import atascado (>10 min) como error reintenable', async () => {
      const stale = {
        id: 'layer-1',
        user_id: 'u1',
        status: 'importing',
        updated_at: new Date(Date.now() - 11 * 60_000),
      };
      layersRepo.find.mockResolvedValue([stale]);

      const items: any[] = await service.list('u1');

      expect(items[0].status).toBe('error');
      expect(items[0].error).toContain('interrumpio');
      expect(layersRepo.save).toHaveBeenCalledWith(stale);
    });

    it('list no toca un import activo (updated_at reciente)', async () => {
      const fresh = {
        id: 'layer-1',
        user_id: 'u1',
        status: 'importing',
        updated_at: new Date(),
      };
      layersRepo.find.mockResolvedValue([fresh]);

      const items: any[] = await service.list('u1');

      expect(items[0].status).toBe('importing');
      expect(layersRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('confirm async (G7c)', () => {
    const layerBig = () => ({
      id: 'layer-1',
      user_id: 'u1',
      name: 'predios',
      status: 'parsed',
      parse_id: 'p-123',
      source_layer: 'ta',
      feature_count: 12000,
      imported_count: 0,
    });

    it('mas de 5000 features → status importing y background', async () => {
      config.get.mockImplementation((key: string) =>
        key === 'LAYER_MAX_FEATURES' ? '20000' : key === 'GIS_SERVICE_URL'
          ? 'http://gis:8016'
          : key === 'LAYER_MAX_FILE_MB'
            ? '512'
            : undefined,
      );
      layersRepo.findOne.mockResolvedValue(layerBig());
      const insert = jest.fn().mockResolvedValue(undefined);
      dataSource.transaction.mockImplementation(async (cb: any) =>
        cb({ insert, update: jest.fn() }),
      );
      fetchMock.mockResolvedValue(
        jsonResponse({ features: [POLYGON_FEATURE, POLYGON_FEATURE] }),
      );
      const remSpy = jest
        .spyOn(service as any, 'runImportRemainder')
        .mockResolvedValue(undefined);

      const res: any = await service.confirm('u1', 'layer-1');

      expect(res.status).toBe('importing');
      expect(res.imported).toBe(2);
      expect(res.total_in_file).toBe(12000);
      expect(layersRepo.update).toHaveBeenCalledWith('layer-1', { imported_count: 2 });
      expect(remSpy).toHaveBeenCalledWith(
        'layer-1',
        'u1',
        expect.objectContaining({ offset: 5000, toImport: 12000, imported: 2 }),
      );
      remSpy.mockRestore();
    });

    it('reserva fallida (confirm en paralelo) → ConflictException', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        status: 'parsed',
        parse_id: 'p-123',
        source_layer: 'a',
        feature_count: 10,
      });
      layersRepo.reserveExecute.mockResolvedValueOnce({ affected: 0 });

      await expect(service.confirm('u1', 'layer-1')).rejects.toThrow(ConflictException);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('reintento desde error con importacion parcial → borra duplicados', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        name: 'predios',
        status: 'error',
        parse_id: 'p-123',
        source_layer: 'a',
        feature_count: 10,
        imported_count: 7,
      });
      const del = jest.fn().mockResolvedValue({ affected: 7 });
      const insert = jest.fn().mockResolvedValue(undefined);
      dataSource.transaction.mockImplementation(async (cb: any) =>
        cb({ delete: del, insert, update: jest.fn() }),
      );
      fetchMock.mockResolvedValue(jsonResponse({ features: [POLYGON_FEATURE] }));

      const res: any = await service.confirm('u1', 'layer-1');

      expect(res.status).toBe('imported');
      // 1 transaccion para limpiar lo parcial + 1 para el nuevo insert
      expect(dataSource.transaction).toHaveBeenCalledTimes(2);
      expect(del).toHaveBeenCalledWith(expect.any(Function), { layer_id: 'layer-1' });
    });

    it('elegir sub-capa valida el nombre contra available_layers', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        name: 'predios',
        status: 'parsed',
        parse_id: 'p-123',
        source_layer: 'primera',
        feature_count: 10,
        available_layers: [
          { name: 'primera', features: 10 },
          { name: 'segunda', features: 7 },
        ],
      });
      const insert = jest.fn().mockResolvedValue(undefined);
      dataSource.transaction.mockImplementation(async (cb: any) =>
        cb({ insert, update: jest.fn() }),
      );
      fetchMock.mockResolvedValue(jsonResponse({ features: [POLYGON_FEATURE] }));

      const res: any = await service.confirm('u1', 'layer-1', { layer: 'segunda' });

      expect(res.status).toBe('imported');
      expect(res.total_in_file).toBe(7);
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.layer).toBe('segunda');

      // y un nombre invalido rechaza sin llamar a ms-gis
      fetchMock.mockClear();
      await expect(
        service.confirm('u1', 'layer-1', { layer: 'no-existe' }),
      ).rejects.toThrow(BadRequestException);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('preview (G7a)', () => {
    const layer = (extra: any = {}) => ({
      id: 'layer-1',
      user_id: 'u1',
      status: 'parsed',
      parse_id: 'p-1',
      source_layer: 'primera',
      feature_count: 10,
      available_layers: [
        { name: 'primera', features: 10 },
        { name: 'segunda', features: 7 },
      ],
      ...extra,
    });

    it('devuelve el preview de la sub-capa pedida (limit 200)', async () => {
      layersRepo.findOne.mockResolvedValue(layer());
      fetchMock.mockResolvedValue(jsonResponse({ features: [POLYGON_FEATURE] }));

      const res: any = await service.preview('u1', 'layer-1', 'segunda');

      expect(res.source_layer).toBe('segunda');
      expect(res.available_layers).toHaveLength(2);
      expect(res.preview.features).toHaveLength(1);
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.layer).toBe('segunda');
      expect(body.limit).toBe(200);
      expect(body.offset).toBe(0);
    });

    it('sin ?layer usa la primera y no pasa offset', async () => {
      layersRepo.findOne.mockResolvedValue(layer());
      fetchMock.mockResolvedValue(jsonResponse({ features: [] }));

      const res: any = await service.preview('u1', 'layer-1');

      expect(res.source_layer).toBe('primera');
      const body = JSON.parse(fetchMock.mock.calls[0][1].body);
      expect(body.layer).toBe('primera');
    });

    it('sub-capa inexistente → BadRequestException', async () => {
      layersRepo.findOne.mockResolvedValue(layer());
      await expect(service.preview('u1', 'layer-1', 'otra')).rejects.toThrow(
        BadRequestException,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('capa ya importada → ConflictException', async () => {
      layersRepo.findOne.mockResolvedValue(layer({ status: 'imported', parse_id: null }));
      await expect(service.preview('u1', 'layer-1')).rejects.toThrow(ConflictException);
    });
  });

  describe('gestion (G7d)', () => {
    it('renombra y oculta la capa', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        name: 'viejo',
        hidden: false,
        status: 'parsed',
      });

      const res: any = await service.update('u1', 'layer-1', {
        name: '  Predios Norte  ',
        hidden: true,
      });

      expect(res.name).toBe('Predios Norte');
      expect(res.hidden).toBe(true);
      expect(layersRepo.save).toHaveBeenCalled();
    });

    it('nombre vacio → BadRequestException', async () => {
      layersRepo.findOne.mockResolvedValue({ id: 'layer-1', user_id: 'u1', name: 'x' });
      await expect(service.update('u1', 'layer-1', { name: '   ' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('prepareExport genera un filename slug', async () => {
      layersRepo.findOne.mockResolvedValue({
        id: 'layer-1',
        user_id: 'u1',
        name: 'Predios Ñuñoa / 2026',
      });
      const { filename } = await service.prepareExport('u1', 'layer-1');
      expect(filename).toBe('predios-nunoa-2026.geojson');
    });

    it('streamExport arma un FeatureCollection con properties', async () => {
      layersRepo.findOne.mockResolvedValue({ id: 'layer-1', user_id: 'u1', name: 'x' });
      dataSource.query
        .mockResolvedValueOnce([
          {
            id: '11111111-1111-1111-1111-111111111111',
            name: 'P1',
            geometry: { type: 'Polygon', coordinates: [] },
            area_ha: 1.5,
            properties: { USO: 'pastura' },
          },
        ])
        .mockResolvedValueOnce([]);

      const chunks: string[] = [];
      for await (const chunk of (service as any).streamExport('u1', 'layer-1')) {
        chunks.push(chunk);
      }

      const fc = JSON.parse(chunks.join(''));
      expect(fc.type).toBe('FeatureCollection');
      expect(fc.features).toHaveLength(1);
      expect(fc.features[0].properties).toMatchObject({
        USO: 'pastura',
        name: 'P1',
        area_ha: 1.5,
      });
    });
  });
});
