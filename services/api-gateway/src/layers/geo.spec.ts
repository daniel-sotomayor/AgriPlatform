import { calculateAreaHa, isImportableGeometry, pickNameFromProperties } from './geo';

describe('geo helpers (Fase G)', () => {
  describe('calculateAreaHa', () => {
    it('calcula ~1.2 ha para un cuadrado de 0.001° en el ecuador', () => {
      // 0.001° ≈ 111 m → 111 m × 111 m ≈ 1.23 ha
      const poly = {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [0.001, 0],
            [0.001, 0.001],
            [0, 0.001],
            [0, 0],
          ],
        ],
      };
      const ha = calculateAreaHa(poly);
      expect(ha).toBeGreaterThan(1.1);
      expect(ha).toBeLessThan(1.4);
    });

    it('MultiPolygon suma sus partes', () => {
      const ring = (dx: number) => [
        [dx, 0],
        [dx + 0.1, 0],
        [dx + 0.1, 0.1],
        [dx, 0.1],
        [dx, 0],
      ];
      const single = calculateAreaHa({ type: 'Polygon', coordinates: [ring(0)] });
      const multi = calculateAreaHa({
        type: 'MultiPolygon',
        coordinates: [[ring(0)], [ring(1)]],
      });
      expect(multi).toBeCloseTo(single * 2, 0);
    });

    it('los huecos (anillos interiores) restan área', () => {
      const outer = [
        [0, 0],
        [0.2, 0],
        [0.2, 0.2],
        [0, 0.2],
        [0, 0],
      ];
      const hole = [
        [0.05, 0.05],
        [0.15, 0.05],
        [0.15, 0.15],
        [0.05, 0.15],
        [0.05, 0.05],
      ];
      const withHole = calculateAreaHa({ type: 'Polygon', coordinates: [outer, hole] });
      const without = calculateAreaHa({ type: 'Polygon', coordinates: [outer] });
      expect(withHole).toBeLessThan(without);
      expect(withHole).toBeGreaterThan(without * 0.5);
    });

    it('devuelve 0 con geometrías vacías o inválidas', () => {
      expect(calculateAreaHa(null)).toBe(0);
      expect(calculateAreaHa({ type: 'Polygon', coordinates: [] })).toBe(0);
      expect(calculateAreaHa({ type: 'Point', coordinates: [1, 2] })).toBe(0);
    });
  });

  describe('isImportableGeometry', () => {
    it('acepta Polygon y MultiPolygon con coordenadas', () => {
      expect(isImportableGeometry({ type: 'Polygon', coordinates: [[[0, 0]]] })).toBe(true);
      expect(isImportableGeometry({ type: 'MultiPolygon', coordinates: [[[[0, 0]]]] })).toBe(true);
    });

    it('descarta Point/LineString/geometrías vacías/nulas', () => {
      expect(isImportableGeometry({ type: 'Point', coordinates: [1, 2] })).toBe(false);
      expect(isImportableGeometry({ type: 'LineString', coordinates: [[0, 0]] })).toBe(false);
      expect(isImportableGeometry({ type: 'Polygon', coordinates: [] })).toBe(false);
      expect(isImportableGeometry(null)).toBe(false);
      expect(isImportableGeometry(undefined)).toBe(false);
    });
  });

  describe('pickNameFromProperties', () => {
    it('prefiere nombre/nombre_predio en distintos casos', () => {
      expect(pickNameFromProperties({ NOMBRE: 'Hacienda Palo' })).toBe('Hacienda Palo');
      expect(pickNameFromProperties({ nombre_predio: 'La Vega' })).toBe('La Vega');
      expect(pickNameFromProperties({ id_predio: 'PR-001' })).toBe('PR-001');
    });

    it('ignora vacíos y devuelve null si no hay campo útil', () => {
      expect(pickNameFromProperties({ nombre: '   ' })).toBeNull();
      expect(pickNameFromProperties({ codigo: 'X' })).toBeNull();
      expect(pickNameFromProperties(null)).toBeNull();
    });
  });
});
