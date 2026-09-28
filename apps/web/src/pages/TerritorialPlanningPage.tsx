import { useEffect, useState, type ReactNode } from 'react';
import {
  MapPin,
  Layers,
  TrendingUp,
  Droplets,
  Mountain,
  Sun,
  Wind,
  Sprout,
  Calculator,
  Download,
  Info,
} from 'lucide-react';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { erosionAPI, forecastAPI, hydrologyAPI, planningAPI } from '@/services/api';
import { useParcelStore } from '@/stores/parcelStore';
import { Parcel } from '@/types';

interface CriteriaWeights {
  water: number;
  soil: number;
  climate: number;
  slope: number;
  market: number;
}

interface ZoneResult {
  id: string;
  name: string;
  score: number;
  suitability: 'Excelente' | 'Buena' | 'Moderada' | 'Limitada' | 'No apta';
  color: string;
  crops: string[];
  criteria: {
    water: number;
    soil: number;
    climate: number;
    slope: number;
    market: number;
  };
  recommendation: string;
}

const DEFAULT_WEIGHTS: CriteriaWeights = {
  water: 30,
  soil: 25,
  climate: 20,
  slope: 15,
  market: 10,
};

const SUITABILITY_LEVELS: Record<string, { color: string; bg: string }> = {
  Excelente: { color: 'text-green-700 dark:text-green-300', bg: 'bg-green-100 dark:bg-green-900/40' },
  Buena: { color: 'text-green-600', bg: 'bg-green-50 dark:bg-green-900/30' },
  Moderada: { color: 'text-yellow-600', bg: 'bg-yellow-50 dark:bg-yellow-900/30' },
  Limitada: { color: 'text-orange-600', bg: 'bg-orange-50 dark:bg-orange-900/30' },
  'No apta': { color: 'text-red-600', bg: 'bg-red-50 dark:bg-red-900/30' },
};

function getSuitability(score: number): ZoneResult['suitability'] {
  if (score >= 80) return 'Excelente';
  if (score >= 65) return 'Buena';
  if (score >= 50) return 'Moderada';
  if (score >= 35) return 'Limitada';
  return 'No apta';
}

function generateZones(weights: CriteriaWeights): ZoneResult[] {
  const zones = [
    { id: 'z1', name: 'Zona Norte - Valle', water: 85, soil: 78, climate: 82, slope: 90, market: 75 },
    { id: 'z2', name: 'Zona Sur - Llanura', water: 72, soil: 88, climate: 76, slope: 95, market: 60 },
    { id: 'z3', name: 'Zona Este - Colinas', water: 55, soil: 65, climate: 70, slope: 45, market: 80 },
    { id: 'z4', name: 'Zona Oeste - Montaña', water: 40, soil: 50, climate: 60, slope: 30, market: 55 },
    { id: 'z5', name: 'Zona Central - Río', water: 92, soil: 70, climate: 78, slope: 85, market: 85 },
  ];

  return zones.map((z) => {
    const score =
      (z.water * weights.water +
        z.soil * weights.soil +
        z.climate * weights.climate +
        z.slope * weights.slope +
        z.market * weights.market) / 100;

    const suitability = getSuitability(score);

    const crops: string[] = [];
    if (z.water >= 70 && z.soil >= 65) crops.push('🌽 Maíz', '🍅 Tomate');
    if (z.water >= 60 && z.soil >= 70) crops.push('🥔 Papa', '🫘 Frijol');
    if (z.water >= 85 && z.soil >= 60) crops.push('🌾 Arroz');
    if (z.climate >= 75 && z.water >= 55) crops.push('☕ Café', '🍫 Cacao');
    if (z.slope >= 80 && z.soil >= 75) crops.push('🌿 Sorgo');
    if (crops.length === 0) crops.push('🌱 Uso de conservación');

    let recommendation = '';
    if (suitability === 'Excelente') {
      recommendation = 'Zona de alta productividad. Priorizar inversión en infraestructura de riego.';
    } else if (suitability === 'Buena') {
      recommendation = 'Buena aptitud con mejoras menores. Considerar riego suplementario.';
    } else if (suitability === 'Moderada') {
      recommendation = 'Aptitud limitada. Requiere manejo especial de suelos y agua.';
    } else if (suitability === 'Limitada') {
      recommendation = 'Restricciones significativas. Evaluar cultivos tolerantes a estrés.';
    } else {
      recommendation = 'No apta para agricultura intensiva. Considerar reforestación o pastoreo.';
    }

    return {
      id: z.id,
      name: z.name,
      score: Math.round(score * 10) / 10,
      suitability,
      color: suitability === 'Excelente' ? '#22c55e' : suitability === 'Buena' ? '#84cc16' : suitability === 'Moderada' ? '#eab308' : suitability === 'Limitada' ? '#f97316' : '#ef4444',
      crops: crops.slice(0, 4),
      criteria: { water: z.water, soil: z.soil, climate: z.climate, slope: z.slope, market: z.market },
      recommendation,
    };
  });
}

const radarData = (zone: ZoneResult) => [
  { criterion: 'Agua', value: zone.criteria.water },
  { criterion: 'Suelo', value: zone.criteria.soil },
  { criterion: 'Clima', value: zone.criteria.climate },
  { criterion: 'Pendiente', value: zone.criteria.slope },
  { criterion: 'Mercado', value: zone.criteria.market },
];

const SUITABILITY_COLOR: Record<ZoneResult['suitability'], string> = {
  Excelente: '#22c55e',
  Buena: '#84cc16',
  Moderada: '#eab308',
  Limitada: '#f97316',
  'No apta': '#ef4444',
};

const SUITABILITY_RECOMMENDATION: Record<ZoneResult['suitability'], string> = {
  Excelente: 'Zona de alta productividad. Priorizar inversión en infraestructura de riego.',
  Buena: 'Buena aptitud con mejoras menores. Considerar riego suplementario.',
  Moderada: 'Aptitud limitada. Requiere manejo especial de suelos y agua.',
  Limitada: 'Restricciones significativas. Evaluar cultivos tolerantes a estrés.',
  'No apta': 'No apta para agricultura intensiva. Considerar reforestación o pastoreo.',
};

/** Re-calcula puntuación/aptitud/recomendación con los pesos actuales (criterios intactos). */
function recalcZone(z: ZoneResult, w: CriteriaWeights): ZoneResult {
  const c = z.criteria;
  const raw =
    (c.water * w.water + c.soil * w.soil + c.climate * w.climate + c.slope * w.slope + c.market * w.market) / 100;
  const score = Math.round(raw * 10) / 10;
  const suitability = getSuitability(score);
  return {
    ...z,
    score,
    suitability,
    color: SUITABILITY_COLOR[suitability],
    recommendation: SUITABILITY_RECOMMENDATION[suitability],
  };
}

/** Centroide robusto: polígonos normales, multipolígonos y anillos mal
 * formados (coordenadas sin anidamiento). Fallback: Arauca. */
function parcelCentroid(p: Parcel): { lat: number; lon: number } {
  const pts: number[][] = [];
  const walk = (node: unknown, depth: number) => {
    if (!Array.isArray(node) || depth > 6) return;
    if (node.length >= 2 && typeof node[0] === 'number' && typeof node[1] === 'number') {
      pts.push([node[0], node[1]]);
      return;
    }
    for (const child of node) walk(child, depth + 1);
  };
  walk((p.geometry as { coordinates?: unknown } | undefined)?.coordinates, 0);
  if (pts.length === 0 || !pts.every((pt) => Number.isFinite(pt[0]) && Number.isFinite(pt[1]))) {
    return { lat: 7.99, lon: -67.0 };
  }
  const lon = pts.reduce((s, pt) => s + pt[0], 0) / pts.length;
  const lat = pts.reduce((s, pt) => s + pt[1], 0) / pts.length;
  return { lat, lon };
}

interface Module5Data {
  capFuture: any | null;
  flood: any | null;
  degradation: any | null;
  runoffMod: any | null;
  niche: any | null;
  futureFlow: any | null;
}

function parcelInput(p: Parcel) {
  const c = parcelCentroid(p);
  return {
    id: p.id,
    name: p.name,
    lat: c.lat,
    lon: c.lon,
    soil_type: p.soil_type,
    crop_id: p.crop_id,
    irrigation_method: p.irrigation_method,
  };
}

const CLASS_CHIP: Record<string, string> = {
  Leve: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  Moderada: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300',
  Fuerte: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  Severa: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  Baja: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  Media: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300',
  Alta: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  'Muy alta': 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  'Muy adecuado': 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  Adecuado: 'bg-lime-100 text-lime-700',
  Limitado: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300',
  'No adecuado': 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
};

function chipClass(value: string): string {
  return CLASS_CHIP[value] || 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400';
}

/** Tarjeta del Módulo 5: carga → datos; falto → badge n-def. */
function M5Card({
  testId,
  title,
  icon,
  loading,
  ok,
  children,
}: {
  testId: string;
  title: string;
  icon: ReactNode;
  loading?: boolean;
  ok?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="card" data-testid={testId}>
      <div className="flex items-center justify-between mb-2 gap-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          {icon}
          {title}
        </h3>
        {!loading && !ok && (
          <span className="text-[10px] bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-1.5 py-0.5 rounded" data-testid={`${testId}-nodef`}>
            n-def
          </span>
        )}
      </div>
      {loading ? (
        <p className="text-xs text-gray-400 animate-pulse">Calculando con datos reales…</p>
      ) : ok ? (
        children
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400">Servicio no disponible (servicio caído o sin red).</p>
      )}
    </div>
  );
}

export default function TerritorialPlanningPage() {
  const [weights, setWeights] = useState<CriteriaWeights>(DEFAULT_WEIGHTS);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [zones, setZones] = useState<ZoneResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const fetchParcels = useParcelStore((s) => s.fetchParcels);
  const [m5, setM5] = useState<Module5Data>({
    capFuture: null,
    flood: null,
    degradation: null,
    runoffMod: null,
    niche: null,
    futureFlow: null,
  });
  const [m5Loading, setM5Loading] = useState(true);

  // Módulo 5 (5.1–5.6): seis productos en paralelo sobre la primera parcela
  // (o coordenadas por defecto si aún no hay parcelas). Fallos individuales → null.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (useParcelStore.getState().parcels.length === 0) {
        await fetchParcels();
      }
      if (cancelled) return;
      const parcels = useParcelStore.getState().parcels;
      const first = parcels[0];
      const c = first ? parcelCentroid(first) : { lat: 7.99, lon: -67.0 };
      const soil = first?.soil_type || 'loam';
      const crop = first?.crop_id || 'maiz';
      const settle = async <T,>(p: Promise<T>): Promise<T | null> => (await p.catch(() => null));
      const [capFuture, flood, degradation, runoffMod, niche, futureFlow] = await Promise.all([
        settle(erosionAPI.getCapabilityFuture(c.lat, c.lon, crop, soil).then((r) => r.data)),
        settle(hydrologyAPI.getFloodRisk(c.lat, c.lon, soil).then((r) => r.data)),
        settle(erosionAPI.getDegradation(c.lat, c.lon, crop, soil).then((r) => r.data)),
        settle(hydrologyAPI.getRunoffModules(c.lat, c.lon, soil).then((r) => r.data)),
        settle(forecastAPI.getNiche(c.lat, c.lon, 5).then((r) => r.data)),
        settle(hydrologyAPI.getFutureFlow(c.lat, c.lon, soil).then((r) => r.data)),
      ]);
      if (cancelled) return;
      setM5({ capFuture, flood, degradation, runoffMod, niche, futureFlow });
      setM5Loading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchParcels]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (useParcelStore.getState().parcels.length === 0) {
        await fetchParcels();
      }
      if (cancelled) return;
      const parcels = useParcelStore.getState().parcels;
      if (parcels.length === 0) {
        setZones([]);
        setLoading(false);
        return;
      }
      try {
        const resp = await planningAPI.rank(
          DEFAULT_WEIGHTS as unknown as Record<string, number>,
          parcels.map(parcelInput),
        );
        if (!cancelled) {
          setZones(resp.data.data as ZoneResult[]);
          setOffline(false);
        }
      } catch {
        if (!cancelled) {
          setZones(generateZones(DEFAULT_WEIGHTS));
          setOffline(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchParcels]);

  const updateWeight = (key: keyof CriteriaWeights, value: number) => {
    const newWeights = { ...weights, [key]: value };
    const total = Object.values(newWeights).reduce((s, v) => s + v, 0);
    if (total > 0) {
      const normalized = Object.fromEntries(
        Object.entries(newWeights).map(([k, v]) => [k, Math.round((v / total) * 100)])
      ) as unknown as CriteriaWeights;
      setWeights(normalized);
      setZones((zs) => zs.map((z) => recalcZone(z, normalized)));
    } else {
      setWeights(newWeights);
    }
  };

  const resetWeights = () => {
    setWeights(DEFAULT_WEIGHTS);
    setZones((zs) => zs.map((z) => recalcZone(z, DEFAULT_WEIGHTS)));
  };

  const zone = zones.find((z) => z.id === selectedZone);
  const avgScore = zones.length > 0 ? zones.reduce((s, z) => s + z.score, 0) / zones.length : 0;
  const bestZone = zones.length > 0 ? zones.reduce((a, b) => (a.score > b.score ? a : b)) : null;

  const weightSum = Object.values(weights).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Planificación Territorial</h1>
            {!loading && offline && (
              <span className="badge-success text-xs" data-testid="planning-offline">
                Zonificación de demostración (servicio no disponible)
              </span>
            )}
            {!loading && !offline && zones.length > 0 && (
              <span className="badge-success text-xs" data-testid="planning-source">
                Datos reales · suelo · clima · pendiente
              </span>
            )}
          </div>
          <p className="text-gray-600 dark:text-gray-400">Análisis multi-criterio para zonificación agrícola (SCIP-005)</p>
        </div>
        <button onClick={resetWeights} className="btn-secondary">
          Restablecer Pesos
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Puntuación promedio</p>
          <p className="text-2xl font-bold">{avgScore.toFixed(1)}</p>
          <p className="text-xs text-gray-400">de 100</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Zona óptima</p>
          <p className="text-2xl font-bold text-green-600 truncate">{bestZone?.name.split(' - ')[0]}</p>
          <p className="text-xs text-gray-400">{bestZone?.score} pts</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Zonas analizadas</p>
          <p className="text-2xl font-bold">{zones.length}</p>
          <p className="text-xs text-gray-400">5 criterios</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Suma de pesos</p>
          <p className={`text-2xl font-bold ${weightSum === 100 ? 'text-green-600' : 'text-red-500'}`}>
            {weightSum}%
          </p>
          <p className="text-xs text-gray-400">{weightSum === 100 ? 'Normalizado' : 'Se normaliza'}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-primary-500" />
            Pesos de Criterios
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Ajusta la importancia de cada criterio para la evaluación
          </p>
          <div className="space-y-4">
            {[
              { key: 'water' as const, label: 'Disponibilidad de Agua', icon: Droplets, color: 'text-blue-500' },
              { key: 'soil' as const, label: 'Calidad de Suelo', icon: Mountain, color: 'text-amber-600' },
              { key: 'climate' as const, label: 'Clima Favorable', icon: Sun, color: 'text-orange-500' },
              { key: 'slope' as const, label: 'Pendiente Terreno', icon: Wind, color: 'text-gray-500 dark:text-gray-400' },
              { key: 'market' as const, label: 'Acceso a Mercado', icon: TrendingUp, color: 'text-green-500' },
            ].map((item) => (
              <div key={item.key}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2 text-sm">
                    <item.icon className={`w-4 h-4 ${item.color}`} />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-sm font-bold">{weights[item.key]}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="60"
                  value={weights[item.key]}
                  onChange={(e) => updateWeight(item.key, +e.target.value)}
                  className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-primary-500"
                />
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-primary-50 dark:bg-primary-900/30 rounded-xl">
            <p className="text-sm font-medium text-primary-800 dark:text-primary-200 flex items-center gap-1">
              <Info className="w-4 h-4" /> Método AHP simplificado
            </p>
            <p className="text-xs text-primary-600 mt-1">
              Los pesos se normalizan automáticamente para que sumen 100%. Cada zona se evalúa
              contra los 5 criterios y se calcula una puntuación ponderada.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-primary-500" />
              Zonas de Aptitud Agrícola
            </h2>
            <div className="space-y-3">
              {loading && (
                <p className="text-sm text-gray-500 dark:text-gray-400 animate-pulse" data-testid="planning-loading">
                  Evaluando aptitud de tus parcelas con datos reales...
                </p>
              )}
              {!loading && zones.length === 0 && (
                <p className="text-sm text-gray-500 dark:text-gray-400" data-testid="planning-empty">
                  Aún no tienes parcelas. Crea una parcela para ver su aptitud multi-criterio.
                </p>
              )}
              {zones.map((z) => {
                const level = SUITABILITY_LEVELS[z.suitability];
                return (
                  <button
                    key={z.id}
                    onClick={() => setSelectedZone(selectedZone === z.id ? null : z.id)}
                    className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
                      selectedZone === z.id
                        ? 'border-primary-400 bg-primary-50 dark:bg-primary-900/30'
                        : 'border-gray-100 dark:border-gray-700 hover:border-gray-200 dark:hover:border-gray-600 bg-white dark:bg-gray-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-4 h-4 rounded-full"
                          style={{ backgroundColor: z.color }}
                        />
                        <div>
                          <p className="font-semibold">{z.name}</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {z.crops.map((c) => (
                              <span key={c} className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                                {c}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold" style={{ color: z.color }}>
                          {z.score}
                        </p>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${level.bg} ${level.color}`}>
                          {z.suitability}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${z.score}%`, backgroundColor: z.color }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {zone && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary-500" />
                Detalle: {zone.name}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Perfil de Criterios</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData(zone)}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="criterion" fontSize={12} />
                        <PolarRadiusAxis domain={[0, 100]} fontSize={10} />
                        <Radar
                          dataKey="value"
                          stroke={zone.color}
                          fill={zone.color}
                          fillOpacity={0.3}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {Object.entries(zone.criteria).map(([key, val]) => (
                      <div key={key} className="p-2 bg-gray-50 dark:bg-gray-900 rounded-lg">
                        <p className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                          {key === 'water' ? 'Agua' : key === 'soil' ? 'Suelo' : key === 'climate' ? 'Clima' : key === 'slope' ? 'Pendiente' : 'Mercado'}
                        </p>
                        <p className="font-bold">{val}/100</p>
                        <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full mt-1">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${val}%`, backgroundColor: zone.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-3 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                    <p className="text-sm font-medium text-blue-800 dark:text-blue-200 mb-1">Recomendación</p>
                    <p className="text-sm text-blue-700 dark:text-blue-300">{zone.recommendation}</p>
                  </div>
                  <div className="p-3 bg-green-50 dark:bg-green-900/30 rounded-lg">
                    <p className="text-sm font-medium text-green-800 dark:text-green-200 mb-1">Cultivos Sugeridos</p>
                    <div className="flex flex-wrap gap-1">
                      {zone.crops.map((c) => (
                        <span key={c} className="text-xs bg-green-100 dark:bg-green-900/40 px-2 py-0.5 rounded-full">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary-500" />
          Comparativa de Zonas
        </h2>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={zones}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" tickFormatter={(n) => n.split(' - ')[0]} fontSize={12} />
              <YAxis domain={[0, 100]} />
              <Tooltip
                formatter={(value) => [value, 'Puntuación']}
                labelFormatter={(label) => zones.find((z) => z.name === label)?.name || label}
              />
              <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                {zones.map((z, i) => (
                  <Cell key={i} fill={z.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Sprout className="w-5 h-5 text-primary-500" />
            Módulo 5 · Escenarios y aptitud territorial
          </h2>
          {!m5Loading && (m5.capFuture || m5.flood || m5.niche) && (
            <span className="badge-success text-xs" data-testid="m5-source">
              Datos reales · CMIP6 ≈2040 · NASA POWER
            </span>
          )}
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          5.1 capacidad futura · 5.2 inundaciones · 5.3 degradación · 5.4 escurrimiento · 5.5 nicho · 5.6 caudal futuro
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <M5Card
            testId="cap-future-card"
            title="5.1 · Capacidad futura"
            icon={<Mountain className="w-4 h-4 text-amber-600" />}
            loading={m5Loading}
            ok={!!m5.capFuture}
          >
            {m5.capFuture && (
              <div className="space-y-1">
                <p className="text-2xl font-bold">
                  {m5.capFuture.current.land_capability_class}
                  <span className="text-gray-400 mx-1">→</span>
                  {m5.capFuture.future.land_capability_class}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">clase de capacidad · horizonte {m5.capFuture.horizon}</p>
                <p className="text-sm">
                  Pérdida:{' '}
                  <b>{m5.capFuture.current.soil_loss_t_ha_yr}</b>
                  <span className="text-gray-400"> → </span>
                  <b>{m5.capFuture.future.soil_loss_t_ha_yr}</b> t/ha/año
                </p>
                <p className="text-xs text-gray-400">
                  Lluvia {m5.capFuture.current.annual_precip_mm ?? 'n-d'} → {m5.capFuture.future.annual_precip_mm} mm (
                  {m5.capFuture.future.precip_delta_pct}%)
                </p>
              </div>
            )}
          </M5Card>

          <M5Card
            testId="flood-card"
            title="5.2 · Riesgo de inundación"
            icon={<Droplets className="w-4 h-4 text-blue-500" />}
            loading={m5Loading}
            ok={!!m5.flood}
          >
            {m5.flood && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-bold">{m5.flood.probability_pct}%</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${chipClass(m5.flood.classification)}`}>
                    {m5.flood.classification}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  P95 {m5.flood.p95_precip_mm} mm · {(m5.flood.wet_days_frac * 100).toFixed(0)}% días con lluvia · pendiente{' '}
                  {m5.flood.slope_pct}%
                </p>
                <p className="text-xs text-gray-400">{m5.flood.interpretation}</p>
              </div>
            )}
          </M5Card>

          <M5Card
            testId="degradation-card"
            title="5.3 · Degradación de suelos"
            icon={<Mountain className="w-4 h-4 text-red-500" />}
            loading={m5Loading}
            ok={!!m5.degradation}
          >
            {m5.degradation && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-bold">A/T {m5.degradation.ratio}</p>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${chipClass(m5.degradation.degradation)}`}
                  >
                    {m5.degradation.degradation}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {m5.degradation.soil_loss_t_ha_yr} t/ha/año vs tolerable {m5.degradation.tolerable_t_ha_yr} t/ha/año
                </p>
                <p className="text-xs text-gray-400">{m5.degradation.recommendations?.[0]}</p>
              </div>
            )}
          </M5Card>

          <M5Card
            testId="runoff-mod-card"
            title="5.4 · Módulos de escurrimiento"
            icon={<Droplets className="w-4 h-4 text-cyan-600" />}
            loading={m5Loading}
            ok={!!m5.runoffMod}
          >
            {m5.runoffMod && (
              <div className="space-y-2">
                <div className="flex gap-1 flex-wrap">
                  {[
                    ['AMC I', m5.runoffMod.cn_i],
                    ['AMC II', m5.runoffMod.cn_ii],
                    ['AMC III', m5.runoffMod.cn_iii],
                  ].map(([label, cn]) => (
                    <span key={label as string} className="text-xs bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                      {label}: CN {cn}
                    </span>
                  ))}
                </div>
                {(() => {
                  const wettest = [...m5.runoffMod.months].reduce((a: any, b: any) =>
                    b.runoff_ii_mm > a.runoff_ii_mm ? b : a,
                  );
                  return (
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Mayor escurrimiento: <b>{wettest.label}</b> {wettest.runoff_ii_mm} mm (AMC II) sobre{' '}
                      {wettest.precip_mm} mm de lluvia
                    </p>
                  );
                })()}
                <p className="text-xs text-gray-400">{m5.runoffMod.method}</p>
              </div>
            )}
          </M5Card>

          <M5Card
            testId="niche-card"
            title="5.5 · Nicho agroclimático"
            icon={<Sprout className="w-4 h-4 text-green-600" />}
            loading={m5Loading}
            ok={!!m5.niche}
          >
            {m5.niche && (
              <div className="space-y-1">
                {m5.niche.crops.slice(0, 3).map((c: any) => (
                  <div key={c.crop_id} className="flex items-center justify-between text-sm">
                    <span>{c.name}</span>
                    <span className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${chipClass(c.classification)}`}>
                        {c.classification}
                      </span>
                      <b>{c.score}</b>
                    </span>
                  </div>
                ))}
                <p className="text-xs text-gray-400">
                  {m5.niche.annual_tmean_c} °C · {m5.niche.annual_precip_mm} mm/año (NASA POWER)
                </p>
              </div>
            )}
          </M5Card>

          <M5Card
            testId="future-flow-card"
            title="5.6 · Caudal futuro"
            icon={<TrendingUp className="w-4 h-4 text-indigo-500" />}
            loading={m5Loading}
            ok={!!m5.futureFlow}
          >
            {m5.futureFlow && (
              <div className="space-y-1">
                <p className="text-2xl font-bold">
                  {m5.futureFlow.present.specific_l_s_km2}
                  <span className="text-gray-400 mx-1">→</span>
                  {m5.futureFlow.future.specific_l_s_km2} l/s/km²
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  horizonte {m5.futureFlow.horizon} · lluvia {m5.futureFlow.precip_delta_pct}% · T{' '}
                  +{m5.futureFlow.tmax_delta_c} °C
                </p>
                <p className="text-xs text-gray-400">
                  Escorrentía anual {m5.futureFlow.present.annual_runoff_mm} → {m5.futureFlow.future.annual_runoff_mm} mm
                </p>
              </div>
            )}
          </M5Card>
        </div>
      </div>
    </div>
  );
}
