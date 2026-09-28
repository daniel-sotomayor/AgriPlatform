import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { climateAPI, cropHealthAPI, hydrologyAPI } from '../services/api';
import {
  Sprout,
  Leaf,
  Satellite,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  MapPin,
  Calendar,
  Droplets,
  Sun,
  FlaskConical,
  CloudRain,
  Waves,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useParcelStore } from '@/stores/parcelStore';

const CROPS = [
  { id: 'maiz', name: 'Maíz', emoji: '🌽', optimalNdvi: 0.75, optimalNdwi: 0.35 },
  { id: 'arroz', name: 'Arroz', emoji: '🌾', optimalNdvi: 0.80, optimalNdwi: 0.50 },
  { id: 'papa', name: 'Papa', emoji: '🥔', optimalNdvi: 0.70, optimalNdwi: 0.40 },
  { id: 'tomate', name: 'Tomate', emoji: '🍅', optimalNdvi: 0.65, optimalNdwi: 0.45 },
  { id: 'frijol', name: 'Frijol', emoji: '🫘', optimalNdvi: 0.60, optimalNdwi: 0.30 },
  { id: 'cafe', name: 'Café', emoji: '☕', optimalNdvi: 0.85, optimalNdwi: 0.55 },
  { id: 'cacao', name: 'Cacao', emoji: '🍫', optimalNdvi: 0.82, optimalNdwi: 0.52 },
  { id: 'yuca', name: 'Yuca', emoji: '🌱', optimalNdvi: 0.68, optimalNdwi: 0.38 },
  { id: 'platano', name: 'Plátano', emoji: '🍌', optimalNdvi: 0.78, optimalNdwi: 0.48 },
  { id: 'sorgo', name: 'Sorgo', emoji: '🌿', optimalNdvi: 0.72, optimalNdwi: 0.35 },
];

function getHealthStatus(ndvi: number): { label: string; color: string; bgColor: string } {
  if (ndvi >= 0.7) return { label: 'Excelente', color: 'text-green-600', bgColor: 'bg-green-100 dark:bg-green-900/40' };
  if (ndvi >= 0.5) return { label: 'Saludable', color: 'text-green-500', bgColor: 'bg-green-50 dark:bg-green-900/30' };
  if (ndvi >= 0.3) return { label: 'Estrés moderado', color: 'text-yellow-600', bgColor: 'bg-yellow-50 dark:bg-yellow-900/30' };
  if (ndvi >= 0.2) return { label: 'Estrés severo', color: 'text-orange-600', bgColor: 'bg-orange-50 dark:bg-orange-900/30' };
  return { label: 'Crítico', color: 'text-red-600', bgColor: 'bg-red-50 dark:bg-red-900/30' };
}

function getWaterStress(ndwi: number): { label: string; color: string } {
  if (ndwi >= 0.4) return { label: 'Bien hidratado', color: 'text-blue-600' };
  if (ndwi >= 0.2) return { label: 'Hidratación normal', color: 'text-blue-500' };
  if (ndwi >= 0.1) return { label: 'Estrés hídrico leve', color: 'text-yellow-600' };
  if (ndwi >= 0) return { label: 'Estrés hídrico moderado', color: 'text-orange-600' };
  return { label: 'Sequía severa', color: 'text-red-600' };
}

function generateNDVIHistory(cropId: string, days: number = 30): { date: string; ndvi: number; ndwi: number }[] {
  const crop = CROPS.find((c) => c.id === cropId) || CROPS[0];
  const base = crop.optimalNdvi;
  const baseNwdi = crop.optimalNdwi;
  const data = [];
  for (let i = days; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const noise = (Math.sin(i * 0.5) * 0.05) + (Math.cos(i * 0.3) * 0.03);
    const trend = (days - i) / days * 0.1;
    data.push({
      date: date.toISOString().slice(0, 10),
      ndvi: Math.min(0.95, Math.max(0.1, base - 0.05 + trend + noise)),
      ndwi: Math.min(0.7, Math.max(-0.2, baseNwdi - 0.03 + trend * 0.5 + noise * 0.8)),
    });
  }
  return data;
}

export default function CropHealthPage() {
  const [searchParams] = useSearchParams();
  const { parcels, fetchParcels } = useParcelStore();
  const [selectedParcel, setSelectedParcel] = useState(searchParams.get('parcel') || '');
  const [ndviHistory, setNdviHistory] = useState<{ date: string; ndvi: number; ndwi: number }[]>([]);
  const [dataSource, setDataSource] = useState<'loading' | 'sentinel' | 'simulated'>('loading');
  const [sceneInfo, setSceneInfo] = useState<{ scene_date?: string; cloud_cover?: number } | null>(null);
  const [soilMoisture, setSoilMoisture] = useState<any>(null);
  const [runoffData, setRunoffData] = useState<any>(null);
  const [reservoirData, setReservoirData] = useState<any>(null);

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  useEffect(() => {
    if (!selectedParcel && parcels.length > 0) {
      setSelectedParcel(parcels[0].id);
    }
  }, [parcels, selectedParcel]);

  useEffect(() => {
    if (!selectedParcel) return;
    const p = parcels.find((par) => par.id === selectedParcel);
    if (!p) return;

    let cancelled = false;
    const finishSimulated = () => {
      if (cancelled) return;
      setNdviHistory(generateNDVIHistory(p.crop_id, 30));
      setDataSource('simulated');
      setSceneInfo(null);
    };

    // Placeholder inmediato mientras consulta Sentinel-2 (evita estados vacíos)
    setNdviHistory(generateNDVIHistory(p.crop_id, 30));
    setDataSource('loading');
    setSceneInfo(null);

    const ring = p.geometry?.coordinates?.[0];
    if (!ring || ring.length < 3) {
      finishSimulated();
      return;
    }
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (const [lng, lat] of ring) {
      minx = Math.min(minx, lng); maxx = Math.max(maxx, lng);
      miny = Math.min(miny, lat); maxy = Math.max(maxy, lat);
    }
    const bbox = `${minx.toFixed(6)},${miny.toFixed(6)},${maxx.toFixed(6)},${maxy.toFixed(6)}`;

    cropHealthAPI
      .getHistory(bbox, { days: 60, maxScenes: 6 })
      .then((res) => {
        if (cancelled) return;
        const points = res.data?.data || [];
        if (points.length === 0) {
          finishSimulated();
          return;
        }
        setNdviHistory(points.map((pt: any) => ({ date: pt.date, ndvi: pt.ndvi, ndwi: pt.ndwi })));
        setDataSource('sentinel');
        setSceneInfo(res.data?.meta || null);
      })
      .catch(() => finishSimulated());

    return () => {
      cancelled = true;
    };
  }, [selectedParcel, parcels]);

  // 4.2-4.6 - Datos ambientales (ms-climate + ms-hydrology) por centroide
  useEffect(() => {
    const p = parcels.find((par) => par.id === selectedParcel);
    const ring = p?.geometry?.coordinates?.[0];
    if (!p || !ring || ring.length < 3) {
      setSoilMoisture(null);
      setRunoffData(null);
      setReservoirData(null);
      return;
    }
    let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
    for (const [lng, lat] of ring) {
      minx = Math.min(minx, lng); maxx = Math.max(maxx, lng);
      miny = Math.min(miny, lat); maxy = Math.max(maxy, lat);
    }
    const lat = (miny + maxy) / 2;
    const lon = (minx + maxx) / 2;
    let cancelled = false;
    climateAPI
      .getSoilMoisture(lat, lon, 7)
      .then((r) => { if (!cancelled) setSoilMoisture(r.data); })
      .catch(() => { if (!cancelled) setSoilMoisture(null); });
    hydrologyAPI
      .getRunoff(lat, lon, p.soil_type || 'loam', 7)
      .then((r) => { if (!cancelled) setRunoffData(r.data); })
      .catch(() => { if (!cancelled) setRunoffData(null); });
    hydrologyAPI
      .getReservoirBalance(lat, lon)
      .then((r) => { if (!cancelled) setReservoirData(r.data); })
      .catch(() => { if (!cancelled) setReservoirData(null); });
    return () => {
      cancelled = true;
    };
  }, [selectedParcel, parcels]);

  const parcel = parcels.find((p) => p.id === selectedParcel);
  const crop = parcel ? CROPS.find((c) => c.id === parcel.crop_id) : null;
  const currentData = ndviHistory.length > 0 ? ndviHistory[ndviHistory.length - 1] : null;
  const prevData = ndviHistory.length > 1 ? ndviHistory[ndviHistory.length - 2] : null;

  const ndviTrend = currentData && prevData ? currentData.ndvi - prevData.ndvi : 0;
  const ndwiTrend = currentData && prevData ? currentData.ndwi - prevData.ndwi : 0;

  const healthStatus = currentData ? getHealthStatus(currentData.ndvi) : null;
  const waterStress = currentData ? getWaterStress(currentData.ndwi) : null;

  const avgNdvi = ndviHistory.length > 0
    ? ndviHistory.reduce((s, d) => s + d.ndvi, 0) / ndviHistory.length
    : 0;
  const minNdvi = ndviHistory.length > 0
    ? Math.min(...ndviHistory.map((d) => d.ndvi))
    : 0;
  const maxNdvi = ndviHistory.length > 0
    ? Math.max(...ndviHistory.map((d) => d.ndvi))
    : 0;

  const nDelta = currentData && crop ? currentData.ndvi - crop.optimalNdvi : 0;
  const nStatus =
    nDelta < -0.15
      ? { label: 'Deficiencia de N (posible)', cls: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300' }
      : nDelta > 0.1
        ? { label: 'Exceso de N (posible)', cls: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300' }
        : { label: 'N suficiente', cls: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' };

  const smLastDay = soilMoisture?.days?.length ? soilMoisture.days[soilMoisture.days.length - 1] : null;
  const trendCls =
    reservoirData?.trend === 'Subiendo'
      ? 'text-blue-600'
      : reservoirData?.trend === 'Bajando'
        ? 'text-orange-600'
        : 'text-gray-700 dark:text-gray-300';

  const getRecommendations = (): string[] => {
    const recs: string[] = [];
    if (currentData) {
      if (currentData.ndvi < 0.4) {
        recs.push('⚠️ NDVI bajo: Revisar nutrientes del suelo y posible plaga');
      }
      if (currentData.ndwi < 0.1) {
        recs.push('💧 NDWI bajo: Estrés hídrico detectado, aumentar riego');
      }
      if (currentData.ndvi > (crop?.optimalNdvi || 0.7) + 0.1) {
        recs.push('🌿 NDVI alto: Posible exceso de nitrógeno');
      }
      if (ndviTrend < -0.02) {
        recs.push('📉 Tendencia descendente: Monitorear salud del cultivo');
      }
      if (recs.length === 0) {
        recs.push('✅ Cultivo en buenas condiciones, mantener manejo actual');
      }
    }
    return recs;
  };

  if (parcels.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Salud de Cultivos</h1>
          <p className="text-gray-600 dark:text-gray-400">Monitoreo NDVI/NDWI por parcela</p>
        </div>
        <div className="card text-center py-16">
          <Satellite className="w-20 h-20 text-gray-300 mx-auto" />
          <h3 className="text-xl font-semibold mt-4">Sin parcelas registradas</h3>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Crea una parcela para ver el monitoreo de salud</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Salud de Cultivos</h1>
          <p className="text-gray-600 dark:text-gray-400">Monitoreo NDVI/NDWI con Sentinel-2</p>
          <div className="mt-1" data-testid="ndvi-source">
            {dataSource === 'loading' && (
              <span className="badge-success text-xs animate-pulse">Consultando Sentinel-2...</span>
            )}
            {dataSource === 'sentinel' && sceneInfo?.scene_date && (
              <span className="badge-success text-xs">
                Sentinel-2 · {sceneInfo.scene_date} · nube {sceneInfo.cloud_cover ?? 0}%
              </span>
            )}
            {dataSource === 'simulated' && (
              <span className="badge-success text-xs" data-testid="ndvi-offline">
                Datos estimados (satélite no disponible)
              </span>
            )}
          </div>
        </div>
        <select
          value={selectedParcel}
          onChange={(e) => setSelectedParcel(e.target.value)}
          className="input-field w-auto"
        >
          {parcels.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.crop_id})
            </option>
          ))}
        </select>
      </div>

      {parcel && crop && currentData && healthStatus && waterStress && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className={`card ${healthStatus.bgColor} border-2`}>
              <div className="flex items-center justify-between mb-2">
                <Sprout className="w-8 h-8 text-green-600" />
                <div className={`flex items-center gap-1 text-sm font-medium ${ndviTrend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {ndviTrend >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {ndviTrend >= 0 ? '+' : ''}{ndviTrend.toFixed(3)}
                </div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">NDVI (Vegetación)</p>
              <p className="text-4xl font-bold text-gray-900 dark:text-gray-100">{currentData.ndvi.toFixed(2)}</p>
              <p className={`text-sm font-medium ${healthStatus.color}`}>{healthStatus.label}</p>
            </div>

            <div className="card bg-blue-50 dark:bg-blue-900/30 border-2 border-blue-200 dark:border-blue-800">
              <div className="flex items-center justify-between mb-2">
                <Droplets className="w-8 h-8 text-blue-600" />
                <div className={`flex items-center gap-1 text-sm font-medium ${ndwiTrend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                  {ndwiTrend >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                  {ndwiTrend >= 0 ? '+' : ''}{ndwiTrend.toFixed(3)}
                </div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">NDWI (Agua Vegetal)</p>
              <p className="text-4xl font-bold text-gray-900 dark:text-gray-100">{currentData.ndwi.toFixed(2)}</p>
              <p className={`text-sm font-medium ${waterStress.color}`}>{waterStress.label}</p>
            </div>

            <div className="card bg-purple-50 dark:bg-purple-900/30 border-2 border-purple-200 dark:border-purple-800">
              <div className="flex items-center justify-between mb-2">
                <Satellite className="w-8 h-8 text-purple-600" />
                <span className="text-sm text-gray-500 dark:text-gray-400">Sentinel-2</span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Última imagen</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100">Hoy</p>
              <p className="text-sm text-purple-600">Resolución: 10m</p>
            </div>
          </div>

          <div className="space-y-3" data-testid="env-section">
            <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Monitoreo ambiental (Módulo 4)
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="card border-2 border-indigo-200 bg-indigo-50" data-testid="n-def-card">
                <div className="flex items-center justify-between mb-2">
                  <FlaskConical className="w-8 h-8 text-indigo-600" />
                  <span className="badge-success text-xs">4.2 Nutrientes</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Nitrógeno (índice NDVI)</p>
                <p className="text-4xl font-bold text-gray-900 dark:text-gray-100">{currentData.ndvi.toFixed(2)}</p>
                <span
                  data-testid="n-status"
                  className={`inline-block mt-1 px-2 py-1 rounded-full text-xs font-medium ${nStatus.cls}`}
                >
                  {nStatus.label}
                </span>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Óptimo {crop.optimalNdvi} · Δ {nDelta >= 0 ? '+' : ''}
                  {nDelta.toFixed(2)} · proxy NDVI
                </p>
              </div>

              <div className="card border-2 border-sky-200 bg-sky-50" data-testid="sm-card">
                <div className="flex items-center justify-between mb-2">
                  <Droplets className="w-8 h-8 text-sky-600" />
                  <span className="badge-success text-xs">4.4 Humedad</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Humedad superficial (0–1 cm)</p>
                <p className="text-4xl font-bold text-gray-900 dark:text-gray-100">
                  <span data-testid="sm-pct">{soilMoisture?.current_pct ?? '—'}</span>%
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {soilMoisture?.current_time ? `Última hora: ${soilMoisture.current_time}` : 'Sin datos de humedad'}
                </p>
                {smLastDay && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 font-mono">
                    0–1cm {smLastDay.sm_0_1cm_pct}% · 1–3cm {smLastDay.sm_1_3cm_pct}% · 3–9cm {smLastDay.sm_3_9cm_pct}%
                  </p>
                )}
                <span
                  data-testid={soilMoisture ? 'sm-source' : 'sm-offline'}
                  className={`inline-block mt-2 text-xs ${soilMoisture ? 'badge-success' : 'badge-critical'}`}
                >
                  {soilMoisture ? 'Open-Meteo · ms-climate' : 'Sin datos de humedad'}
                </span>
              </div>

              <div className="card border-2 border-teal-200 bg-teal-50" data-testid="reservoir-card">
                <div className="flex items-center justify-between mb-2">
                  <Waves className="w-8 h-8 text-teal-600" />
                  <span className="badge-success text-xs">4.5 Embalses</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Balance hídrico (P − ET0)</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-gray-100" data-testid="reservoir-trend">
                  {reservoirData?.trend ?? '—'}
                </p>
                {reservoirData ? (
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 font-mono">
                    30d {reservoirData.past30.balance_mm > 0 ? '+' : ''}
                    {reservoirData.past30.balance_mm} mm · próx7d {reservoirData.next7.balance_mm > 0 ? '+' : ''}
                    {reservoirData.next7.balance_mm} mm
                  </p>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Sin datos de balance</p>
                )}
                <span
                  data-testid={reservoirData ? 'reservoir-source' : 'reservoir-offline'}
                  className={`inline-block mt-2 text-xs ${reservoirData ? 'badge-success' : 'badge-critical'}`}
                >
                  {reservoirData ? 'Balance P−ET0 (modelo)' : 'Sin datos de embalses'}
                </span>
              </div>

              <div className="card border-2 border-amber-200 bg-amber-50" data-testid="runoff-card">
                <div className="flex items-center justify-between mb-2">
                  <CloudRain className="w-8 h-8 text-amber-600" />
                  <span className="badge-success text-xs">4.6 Escurrimiento</span>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Escurrimiento máximo (7d)</p>
                <p className="text-4xl font-bold text-gray-900 dark:text-gray-100">
                  <span data-testid="runoff-max">{runoffData?.max_runoff_mm ?? '—'}</span>
                  <span className="text-xl"> mm</span>
                </p>
                <p
                  data-testid="runoff-class"
                  className={`text-sm font-medium ${runoffData?.max_runoff_mm >= 10 ? 'text-red-600' : 'text-gray-700 dark:text-gray-300'}`}
                >
                  {runoffData ? `Clase: ${runoffData.days?.[runoffData.days.length - 1]?.classification ?? '—'}` : 'Sin datos de escurrimiento'}
                </p>
                {runoffData && (
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 font-mono">
                    CN {runoffData.curve_number} · Grupo {runoffData.hydrologic_group} · total{' '}
                    {runoffData.total_runoff_mm} mm
                  </p>
                )}
                <span
                  data-testid={runoffData ? 'runoff-source' : 'runoff-offline'}
                  className={`inline-block mt-2 text-xs ${runoffData ? 'badge-success' : 'badge-critical'}`}
                >
                  {runoffData ? 'SCS-CN · ms-hydrology' : 'Sin datos de escurrimiento'}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 card">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-500" />
                Evolución NDVI/NDWI (30 días)
              </h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ndviHistory}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(d) => new Date(d).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
                    />
                    <YAxis domain={[0, 1]} />
                    <Tooltip
                      labelFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                    />
                    <Line type="monotone" dataKey="ndvi" stroke="#22c55e" strokeWidth={2} name="NDVI" dot={false} />
                    <Line type="monotone" dataKey="ndwi" stroke="#3b82f6" strokeWidth={2} name="NDWI" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex gap-4 mt-2 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full" />
                  <span>NDVI (Salud vegetal)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-blue-500 rounded-full" />
                  <span>NDWI (Contenido de agua)</span>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="card">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary-500" />
                  Parcela Seleccionada
                </h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Nombre</span>
                    <span className="font-semibold">{parcel.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Cultivo</span>
                    <span className="font-semibold">{crop.emoji} {crop.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">Área</span>
                    <span className="font-semibold">{parcel.area_ha?.toFixed(2)} ha</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">NDVI óptimo</span>
                    <span className="font-semibold">{crop.optimalNdvi}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">NDWI óptimo</span>
                    <span className="font-semibold">{crop.optimalNdwi}</span>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 className="font-semibold mb-4 flex items-center gap-2">
                  <Sun className="w-5 h-5 text-yellow-500" />
                  Estadísticas (30d)
                </h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">NDVI promedio</span>
                    <span className="font-semibold">{avgNdvi.toFixed(3)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">NDVI mínimo</span>
                    <span className="font-semibold text-red-500">{minNdvi.toFixed(3)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">NDVI máximo</span>
                    <span className="font-semibold text-green-500">{maxNdvi.toFixed(3)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
              Recomendaciones
            </h3>
            <div className="space-y-2">
              {getRecommendations().map((rec, i) => (
                <div key={i} className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg text-sm">
                  {rec}
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              Historial Reciente
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-700">
                    <th className="text-left py-2 px-3">Fecha</th>
                    <th className="text-right py-2 px-3">NDVI</th>
                    <th className="text-right py-2 px-3">NDWI</th>
                    <th className="text-left py-2 px-3">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {ndviHistory.slice(-7).reverse().map((day) => {
                    const status = getHealthStatus(day.ndvi);
                    return (
                      <tr key={day.date} className="border-b border-gray-100 dark:border-gray-700">
                        <td className="py-2 px-3">
                          {new Date(day.date).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
                        </td>
                        <td className="py-2 px-3 text-right font-mono">{day.ndvi.toFixed(3)}</td>
                        <td className="py-2 px-3 text-right font-mono">{day.ndwi.toFixed(3)}</td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.bgColor} ${status.color}`}>
                            {status.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
