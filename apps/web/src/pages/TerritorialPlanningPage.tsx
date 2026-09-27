import { useEffect, useState } from 'react';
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
import { planningAPI } from '@/services/api';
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
  Excelente: { color: 'text-green-700', bg: 'bg-green-100' },
  Buena: { color: 'text-green-600', bg: 'bg-green-50' },
  Moderada: { color: 'text-yellow-600', bg: 'bg-yellow-50' },
  Limitada: { color: 'text-orange-600', bg: 'bg-orange-50' },
  'No apta': { color: 'text-red-600', bg: 'bg-red-50' },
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

/** Centroide del polígono de la parcela (lon, lat en GeoJSON). */
function parcelCentroid(p: Parcel): { lat: number; lon: number } {
  const ring = p.geometry?.coordinates?.[0] || [];
  let lon = 0;
  let lat = 0;
  for (const [lo, la] of ring) {
    lon += lo;
    lat += la;
  }
  const n = ring.length || 1;
  return { lat: lat / n, lon: lon / n };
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

export default function TerritorialPlanningPage() {
  const [weights, setWeights] = useState<CriteriaWeights>(DEFAULT_WEIGHTS);
  const [selectedZone, setSelectedZone] = useState<string | null>(null);
  const [zones, setZones] = useState<ZoneResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const fetchParcels = useParcelStore((s) => s.fetchParcels);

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
            <h1 className="text-2xl font-bold text-gray-900">Planificación Territorial</h1>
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
          <p className="text-gray-600">Análisis multi-criterio para zonificación agrícola (SCIP-005)</p>
        </div>
        <button onClick={resetWeights} className="btn-secondary">
          Restablecer Pesos
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-sm text-gray-500">Puntuación promedio</p>
          <p className="text-2xl font-bold">{avgScore.toFixed(1)}</p>
          <p className="text-xs text-gray-400">de 100</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Zona óptima</p>
          <p className="text-2xl font-bold text-green-600 truncate">{bestZone?.name.split(' - ')[0]}</p>
          <p className="text-xs text-gray-400">{bestZone?.score} pts</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Zonas analizadas</p>
          <p className="text-2xl font-bold">{zones.length}</p>
          <p className="text-xs text-gray-400">5 criterios</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500">Suma de pesos</p>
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
          <p className="text-sm text-gray-500 mb-4">
            Ajusta la importancia de cada criterio para la evaluación
          </p>
          <div className="space-y-4">
            {[
              { key: 'water' as const, label: 'Disponibilidad de Agua', icon: Droplets, color: 'text-blue-500' },
              { key: 'soil' as const, label: 'Calidad de Suelo', icon: Mountain, color: 'text-amber-600' },
              { key: 'climate' as const, label: 'Clima Favorable', icon: Sun, color: 'text-orange-500' },
              { key: 'slope' as const, label: 'Pendiente Terreno', icon: Wind, color: 'text-gray-500' },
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
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary-500"
                />
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-primary-50 rounded-xl">
            <p className="text-sm font-medium text-primary-800 flex items-center gap-1">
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
                <p className="text-sm text-gray-500 animate-pulse" data-testid="planning-loading">
                  Evaluando aptitud de tus parcelas con datos reales...
                </p>
              )}
              {!loading && zones.length === 0 && (
                <p className="text-sm text-gray-500" data-testid="planning-empty">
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
                        ? 'border-primary-400 bg-primary-50'
                        : 'border-gray-100 hover:border-gray-200 bg-white'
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
                              <span key={c} className="text-xs bg-gray-100 px-2 py-0.5 rounded-full">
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
                    <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden">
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
                  <h3 className="text-sm font-medium text-gray-700 mb-3">Perfil de Criterios</h3>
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
                      <div key={key} className="p-2 bg-gray-50 rounded-lg">
                        <p className="text-xs text-gray-500 capitalize">
                          {key === 'water' ? 'Agua' : key === 'soil' ? 'Suelo' : key === 'climate' ? 'Clima' : key === 'slope' ? 'Pendiente' : 'Mercado'}
                        </p>
                        <p className="font-bold">{val}/100</p>
                        <div className="h-1.5 bg-gray-200 rounded-full mt-1">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${val}%`, backgroundColor: zone.color }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="p-3 bg-blue-50 rounded-lg">
                    <p className="text-sm font-medium text-blue-800 mb-1">Recomendación</p>
                    <p className="text-sm text-blue-700">{zone.recommendation}</p>
                  </div>
                  <div className="p-3 bg-green-50 rounded-lg">
                    <p className="text-sm font-medium text-green-800 mb-1">Cultivos Sugeridos</p>
                    <div className="flex flex-wrap gap-1">
                      {zone.crops.map((c) => (
                        <span key={c} className="text-xs bg-green-100 px-2 py-0.5 rounded-full">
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
    </div>
  );
}
