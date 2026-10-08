import { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  PieChart,
  Droplets,
  Map,
  Sprout,
  RefreshCw,
  Gauge,
  Thermometer,
  Download,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPie,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { useParcelStore } from '@/stores/parcelStore';
import { weatherAPI, DailyForecast } from '@/services/weather';
import { forecastAPI, statsAPI } from '@/services/api';
import { resolveLocation, getLocationFromParcels } from '@/lib/parcelLocation';
import { downloadCSV, downloadPDFReport, downloadXLSX, today, PDFSection } from '@/lib/exporters';

interface ForecastIndices {
  spi: number | null;
  spiLabel: string;
  gdd: number | null;
  deltaTmax: number | null;
  deltaPrecipPct: number | null;
}

interface YieldCountry {
  code: string;
  name: string;
  latest_year: number | null;
  latest_value: number | null;
  trend_pct_per_year: number | null;
  anomaly_z: number | null;
}

interface MonthlyPoint {
  month: number;
  calendar_month: number;
  label: string;
  precip_mm: number;
  tmean_c: number;
  tmax_c: number;
  tmin_c: number;
  basis: 'pronostico' | 'climatologia' | 'cmip6';
}

interface MonthlyForecast {
  short: MonthlyPoint[];
  medium: MonthlyPoint[];
  long: MonthlyPoint[];
  sources?: Record<string, string>;
}

const BASIS_COLORS: Record<string, string> = {
  pronostico: '#2563eb',
  climatologia: '#94a3b8',
  cmip6: '#f59e0b',
};

const BASIS_LABELS: Record<string, string> = {
  pronostico: 'Previsión real ≤16 días',
  climatologia: 'Climatología NASA POWER',
  cmip6: 'CMIP6 ≈2040',
};

const SPI_COLORS: Record<string, string> = {
  'Sequía extrema': 'text-red-700 dark:text-red-300',
  'Sequía severa': 'text-red-600',
  'Sequía moderada': 'text-orange-600',
  Normal: 'text-green-600',
  Húmedo: 'text-blue-600',
  'Muy húmedo': 'text-blue-700 dark:text-blue-300',
  'Extremadamente húmedo': 'text-indigo-700',
  'Sin datos': 'text-gray-400',
};

const CROP_COLORS: Record<string, string> = {
  maiz: '#22c55e',
  arroz: '#3b82f6',
  papa: '#f59e0b',
  tomate: '#ef4444',
  frijol: '#8b5cf6',
  cafe: '#78350f',
  cacao: '#92400e',
  yuca: '#10b981',
  platano: '#eab308',
  sorgo: '#06b6d4',
};

const CROP_NAMES: Record<string, string> = {
  maiz: 'Maíz',
  arroz: 'Arroz',
  papa: 'Papa',
  tomate: 'Tomate',
  frijol: 'Frijol',
  cafe: 'Café',
  cacao: 'Cacao',
  yuca: 'Yuca',
  platano: 'Plátano',
  sorgo: 'Sorgo',
};

const SOIL_NAMES: Record<string, string> = {
  sandy: 'Arenoso',
  sandy_loam: 'Franco arenoso',
  loam: 'Franco',
  clay_loam: 'Franco arcilloso',
  clay: 'Arcilloso',
};

const METHOD_NAMES: Record<string, string> = {
  drip: 'Goteo',
  sprinkler: 'Aspersión',
  surface: 'Superficie',
  flood: 'Inundación',
  center_pivot: 'Pivote Central',
};

const METHOD_EFFICIENCY: Record<string, number> = {
  drip: 90,
  sprinkler: 75,
  surface: 60,
  flood: 50,
  center_pivot: 80,
};

export default function AnalyticsPage() {
  const { parcels, fetchParcels } = useParcelStore();
  const [forecast, setForecast] = useState<DailyForecast[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationLabel, setLocationLabel] = useState('');
  const [indices, setIndices] = useState<ForecastIndices | null>(null);
  const [indicesSource, setIndicesSource] = useState<'real' | 'offline' | null>(null);
  const [spiSeries, setSpiSeries] = useState<{ month: string; precip_mm: number; spi: number }[]>([]);
  const [yields, setYields] = useState<YieldCountry[] | null>(null);
  const [yieldSource, setYieldSource] = useState<'real' | 'offline' | null>(null);
  const [monthly, setMonthly] = useState<MonthlyForecast | null>(null);
  const [monthlySource, setMonthlySource] = useState<'real' | 'offline' | null>(null);

  useEffect(() => {
    let cancelled = false;
    statsAPI
      .getYield('CO,VE', 2010, 2024)
      .then((r) => {
        if (cancelled) return;
        setYields(r.data?.countries || []);
        setYieldSource('real');
      })
      .catch(() => {
        if (cancelled) return;
        setYields(null);
        setYieldSource('offline');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    fetchParcels().then(() => loadWeather());
  }, [fetchParcels]);

  useEffect(() => {
    let cancelled = false;
    const loadIndices = async () => {
      // parcela con geometría → geolocalización del navegador → Bogotá
      const fromParcel = getLocationFromParcels(parcels);
      let lat = 4.71;
      let lon = -74.07;
      if (fromParcel) {
        lat = fromParcel.lat;
        lon = fromParcel.lon;
      }
      try {
        const [spiRes, gddRes, scenRes, monthlyRes] = await Promise.allSettled([
          forecastAPI.getSpi(lat, lon, 1, 12),
          forecastAPI.getGdd(lat, lon, 10),
          forecastAPI.getScenarios(lat, lon),
          forecastAPI.getMonthly(lat, lon),
        ]);
        if (cancelled) return;
        if (monthlyRes.status === 'fulfilled' && monthlyRes.value.data?.short?.length) {
          setMonthly(monthlyRes.value.data);
          setMonthlySource('real');
        } else {
          setMonthly(null);
          setMonthlySource('offline');
        }
        const ok = [spiRes, gddRes, scenRes].filter((r) => r.status === 'fulfilled').length;
        if (ok === 0) {
          setIndices(null);
          setIndicesSource('offline');
          return;
        }
        const spi =
          spiRes.status === 'fulfilled'
            ? spiRes.value.data
            : { current: { spi: null, label: 'Sin datos' } };
        const gdd = gddRes.status === 'fulfilled' ? gddRes.value.data : { accumulated: null };
        const scen =
          scenRes.status === 'fulfilled'
            ? scenRes.value.data
            : { delta: { tmax_c: null, precip_pct: null } };
        setIndices({
          spi: spi.current?.spi ?? null,
          spiLabel: spi.current?.label || 'Sin datos',
          gdd: gdd.accumulated ?? null,
          deltaTmax: scen.delta?.tmax_c ?? null,
          deltaPrecipPct: scen.delta?.precip_pct ?? null,
        });
        setSpiSeries(
          Array.isArray(spi.series)
            ? spi.series.map((p: { month: string; precip_mm?: number; spi?: number }) => ({
                month: p.month,
                precip_mm: p.precip_mm ?? 0,
                spi: p.spi ?? 0,
              }))
            : []
        );
        setIndicesSource(ok === 3 ? 'real' : 'offline');
      } catch (e) {
        if (!cancelled) setIndicesSource('offline');
      }
    };
    loadIndices();
    return () => {
      cancelled = true;
    };
  }, [parcels]);

  const loadWeather = async () => {
    setLoading(true);
    try {
      const { lat, lon, label } = await resolveLocation(
        useParcelStore.getState().parcels
      );
      const fc = await weatherAPI.getForecast(lat, lon, 7);
      setForecast(fc);
      setLocationLabel(label === 'Bogotá (default)' ? 'Bogotá, Colombia' : label);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const buildAnalyticsRows = (): Record<string, unknown>[] => {
    const rows: Record<string, unknown>[] = [];
    if (indices) {
      rows.push(
        { bloque: 'Indicadores_climaticos', concepto: 'SPI-1', valor: indices.spi ?? '', detalle: indices.spiLabel },
        { bloque: 'Indicadores_climaticos', concepto: 'GDD_7d_base10', valor: indices.gdd ?? '', detalle: 'grados-dia acumulados' },
        { bloque: 'Indicadores_climaticos', concepto: 'Delta_Tmax_2040', valor: indices.deltaTmax ?? '', detalle: 'CMIP6 vs 2015-2024' },
        { bloque: 'Indicadores_climaticos', concepto: 'Delta_precip_2040_pct', valor: indices.deltaPrecipPct ?? '', detalle: 'CMIP6 vs 2015-2024' }
      );
    }
    if (yields) {
      for (const y of yields) {
        rows.push({
          bloque: 'Rendimiento_cereales',
          concepto: y.name,
          valor: y.latest_value ?? '',
          detalle: `${y.latest_year ?? ''} kg/ha | tendencia ${y.trend_pct_per_year ?? ''} %/anio | z=${y.anomaly_z ?? ''}`,
        });
      }
    }
    forecast.forEach((d) =>
      rows.push({
        bloque: 'Clima_7_dias',
        concepto: d.date,
        valor: d.tempMax,
        detalle: `max C, min ${d.tempMin} C, precip ${d.precipitation} mm, uv ${d.uvIndex}`,
      })
    );
    if (monthly) {
      [...monthly.short, ...monthly.medium, ...monthly.long].forEach((p) =>
        rows.push({
          bloque: 'Pronostico_mensual',
          concepto: `${p.label} (mes ${p.month})`,
          valor: p.precip_mm,
          detalle: `mm | ${p.tmean_c} C media (${p.tmax_c} max/${p.tmin_c} min) | base: ${p.basis}`,
        })
      );
    }
    return rows;
  };

  const exportAnalyticsCSV = () => {
    const rows = buildAnalyticsRows();
    if (!rows.length) {
      toast.error('No hay datos para exportar todavía');
      return;
    }
    downloadCSV(rows, `analisis-${today()}`);
    toast.success('CSV de análisis descargado');
  };

  const exportAnalyticsXLSX = async () => {
    const rows = buildAnalyticsRows();
    if (!rows.length) {
      toast.error('No hay datos para exportar todavía');
      return;
    }
    const blocks = [...new Set(rows.map((r) => String(r.bloque)))];
    try {
      await downloadXLSX(
        blocks.map((b) => ({ name: b.slice(0, 31), rows: rows.filter((r) => r.bloque === b) })),
        `analisis-${today()}`
      );
    } catch (e) {
      console.error(e);
      toast.error('No se pudo generar el Excel');
      return;
    }
    toast.success('Excel de análisis descargado');
  };

  const exportAnalyticsPDF = async () => {
    if (!buildAnalyticsRows().length) {
      toast.error('No hay datos para exportar todavía');
      return;
    }
    const sections: PDFSection[] = [];
    if (indices) {
      sections.push({
        heading: 'Indicadores climaticos',
        rows: [
          ['SPI-1', indices.spi != null ? `${indices.spi} (${indices.spiLabel})` : 'Sin datos'],
          ['GDD 7 dias (base 10 C)', indices.gdd != null ? String(indices.gdd) : 'Sin datos'],
          ['Temperatura ~2040', indices.deltaTmax != null ? `+${indices.deltaTmax} C` : 'Sin datos'],
          ['Precipitacion ~2040', indices.deltaPrecipPct != null ? `${indices.deltaPrecipPct} %` : 'Sin datos'],
        ],
        chart:
          spiSeries.length > 1
            ? {
                title: 'SPI mensual (serie historica)',
                labels: spiSeries.map((p) => p.month),
                values: spiSeries.map((p) => p.spi),
                unit: 'SPI',
              }
            : undefined,
      });
    }
    if (forecast.length) {
      sections.push({
        heading: 'Pronostico 7 dias',
        rows: forecast.map((d): [string, string] => [
          d.date,
          `${d.tempMax} C max / ${d.tempMin} C min - ${d.precipitation} mm`,
        ]),
        chart: {
          title: 'Precipitacion pronosticada',
          labels: forecast.map((d) => `${d.date.slice(8)}/${d.date.slice(5, 7)}`),
          values: forecast.map((d) => d.precipitation),
          unit: 'mm',
          color: [59, 130, 246],
        },
      });
    }
    if (monthly) {
      const all = [...monthly.short, ...monthly.medium, ...monthly.long];
      sections.push({
        heading: 'Pronostico mensual 12 meses',
        rows: all.map(
          (p): [string, string] => [
            `${p.label} (mes ${p.month})`,
            `${p.precip_mm} mm - ${p.tmean_c} C media (${p.tmax_c}/${p.tmin_c}) - base ${p.basis}`,
          ]
        ),
        chart: {
          title: 'Precipitacion mensual pronosticada',
          labels: all.map((p) => p.label),
          values: all.map((p) => p.precip_mm),
          unit: 'mm',
          color: [37, 99, 235],
        },
        plain:
          'Los primeros 2 meses mezclan la previsión real (Open-Meteo, hasta 16 días) con la climatología; ' +
          'los meses 3 a 6 son climatología NASA POWER; los meses 7 a 12 aplican el escenario CMIP6 ≈2040 ' +
          'sobre esa climatología. Sirve para planificar siembras y riego, no para decidir día exacto de labranza.',
      });
    }
    if (yields && yields.length) {
      sections.push({
        heading: 'Rendimiento de cereales (World Bank/FAO)',
        rows: yields.map(
          (y): [string, string] => [
            y.name,
            `${y.latest_value != null ? Math.round(y.latest_value) : '-'} kg/ha (${y.latest_year ?? '-'}) - tendencia ${
              y.trend_pct_per_year != null ? `${y.trend_pct_per_year}%/anio` : 'sin datos'
            }`,
          ]
        ),
        chart: yields.every((y) => y.latest_value != null)
          ? {
              title: 'Rendimiento nacional (ultimo ano)',
              labels: yields.map((y) => y.name),
              values: yields.map((y) => y.latest_value ?? 0),
              unit: 'kg/ha',
              color: [99, 102, 241],
            }
          : undefined,
      });
    }
    if (locationLabel) {
      sections.push({ heading: 'Ubicacion', rows: [['Zona de analisis', locationLabel]] });
    }
    if (!sections.length) {
      toast.error('No hay datos para exportar todavia');
      return;
    }
    try {
      await downloadPDFReport('Informe de Analisis Agricola', `AgriPlatform - ${today()}`, sections, `analisis-${today()}`);
    } catch (e) {
      console.error(e);
      toast.error('No se pudo generar el PDF');
      return;
    }
    toast.success('Informe PDF descargado');
  };

  const totalArea = parcels.reduce((sum, p) => sum + (p.area_ha || 0), 0);

  const cropDistribution = Object.entries(
    parcels.reduce((acc, p) => {
      acc[p.crop_id] = (acc[p.crop_id] || 0) + (p.area_ha || 0);
      return acc;
    }, {} as Record<string, number>)
  ).map(([id, area]) => ({
    name: CROP_NAMES[id] || id,
    value: Math.round(area * 100) / 100,
    color: CROP_COLORS[id] || '#8b5cf6',
  }));

  const soilDistribution = Object.entries(
    parcels.reduce((acc, p) => {
      const soil = p.soil_type || 'unknown';
      acc[soil] = (acc[soil] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([id, count]) => ({
    name: SOIL_NAMES[id] || id,
    value: count,
    color: id === 'loam' ? '#22c55e' : id === 'clay' ? '#ef4444' : id === 'sandy' ? '#f59e0b' : '#3b82f6',
  }));

  const methodDistribution = Object.entries(
    parcels.reduce((acc, p) => {
      const method = p.irrigation_method || 'unknown';
      acc[method] = (acc[method] || 0) + (p.area_ha || 0);
      return acc;
    }, {} as Record<string, number>)
  ).map(([id, area]) => ({
    name: METHOD_NAMES[id] || id,
    value: Math.round(area * 100) / 100,
    efficiency: METHOD_EFFICIENCY[id] || 70,
  }));

  const avgEfficiency = methodDistribution.length > 0
    ? methodDistribution.reduce((s, m) => s + m.efficiency, 0) / methodDistribution.length
    : 0;

  const totalRainWeek = forecast.reduce((s, d) => s + d.precipitation, 0);
  const avgTempWeek = forecast.length > 0
    ? forecast.reduce((s, d) => s + d.tempMax, 0) / forecast.length
    : 0;

  const estimatedWaterNeed = parcels.reduce((sum, p) => {
    const eff = METHOD_EFFICIENCY[p.irrigation_method || 'drip'] || 70;
    return sum + (p.area_ha || 0) * 5 * (100 / eff);
  }, 0);

  const estimatedCost = estimatedWaterNeed * 0.5;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Análisis</h1>
          <p className="text-gray-600 dark:text-gray-400">Estadísticas y tendencias de tu actividad</p>
        </div>
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            data-testid="export-analytics-csv"
            onClick={exportAnalyticsCSV}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>
          <button
            data-testid="export-analytics-xlsx"
            onClick={exportAnalyticsXLSX}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" />
            Excel
          </button>
          <button
            data-testid="export-analytics-pdf"
            onClick={exportAnalyticsPDF}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" />
            PDF visual
          </button>
          <button onClick={loadWeather} className="btn-secondary flex items-center gap-2 text-sm">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Parcelas totales</p>
          <p className="text-2xl font-bold">{parcels.length}</p>
          <p className="text-xs text-gray-400">{totalArea.toFixed(1)} ha</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Agua necesaria/semana</p>
          <p className="text-2xl font-bold text-blue-600">{Math.round(estimatedWaterNeed)} m³</p>
          <p className="text-xs text-gray-400">Estimado FAO-56</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Eficiencia promedio</p>
          <p className="text-2xl font-bold text-green-600">{Math.round(avgEfficiency)}%</p>
          <p className="text-xs text-gray-400">Método de riego</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Costo estimado/semana</p>
          <p className="text-2xl font-bold text-orange-600">${Math.round(estimatedCost)}</p>
          <p className="text-xs text-gray-400">USD</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {indicesSource === 'real' && (
          <span
            data-testid="forecast-source"
            className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium"
          >
            Datos reales · SPI · GDD · CMIP6 (SCIP-003)
          </span>
        )}
        {indicesSource === 'offline' && (
          <span
            data-testid="forecast-offline"
            className="px-2 py-1 rounded-full bg-amber-100 text-amber-700 font-medium"
          >
            Servicio de pronóstico no disponible
          </span>
        )}
        {indicesSource === null && (
          <span
            data-testid="forecast-loading"
            className="px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 font-medium"
          >
            Cargando índices climáticos…
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="stat-card" data-testid="forecast-spi">
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
            <Gauge className="w-4 h-4" /> Sequía (SPI-1)
          </p>
          <p
            className={`text-2xl font-bold ${SPI_COLORS[indices?.spiLabel || 'Sin datos'] || 'text-gray-800 dark:text-gray-100'}`}
          >
            {indices?.spi != null ? indices.spi.toFixed(2) : '—'}
          </p>
          <p className="text-xs text-gray-400">{indices?.spiLabel || 'Sin datos'}</p>
        </div>
        <div className="stat-card" data-testid="forecast-gdd">
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
            <Thermometer className="w-4 h-4" /> GDD próxima semana
          </p>
          <p className="text-2xl font-bold text-orange-600">
            {indices?.gdd != null ? Math.round(indices.gdd) : '—'}
          </p>
          <p className="text-xs text-gray-400">Grados-día acumulados (base 10 °C)</p>
        </div>
        <div className="stat-card" data-testid="forecast-scenario">
          <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" /> Clima ≈2040
          </p>
          <p className="text-2xl font-bold text-red-600">
            {indices?.deltaTmax != null ? `+${indices.deltaTmax.toFixed(1)} °C` : '—'}
          </p>
          <p className="text-xs text-gray-400">
            {indices?.deltaPrecipPct != null
              ? `Lluvia anual ${indices.deltaPrecipPct > 0 ? '+' : ''}${indices.deltaPrecipPct.toFixed(1)}% (CMIP6)`
              : 'Proyección CMIP6 vs 2015-2024'}
          </p>
        </div>
      </div>

      <div className="card" data-testid="stats-card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-semibold flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-500" />
            Rendimiento de cereales — estadísticas nacionales
          </h3>
          {yieldSource === 'real' && (
            <span
              data-testid="stats-source"
              className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium"
            >
              Datos reales · World Bank/FAO (DINT-005)
            </span>
          )}
          {yieldSource === 'offline' && (
            <span
              data-testid="stats-offline"
              className="px-2 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-medium"
            >
              Estadísticas no disponibles
            </span>
          )}
        </div>
        {yields && yields.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {yields.map((c) => (
              <div key={c.code} className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">{c.name}</p>
                <p className="text-2xl font-bold text-indigo-600">
                  {c.latest_value != null ? Math.round(c.latest_value).toLocaleString('es') : '—'}{' '}
                  <span className="text-xs font-normal text-gray-500 dark:text-gray-400">kg/ha ({c.latest_year ?? '—'})</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-full font-medium ${
                      (c.trend_pct_per_year ?? 0) >= 0
                        ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300'
                        : 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                    }`}
                  >
                    {c.trend_pct_per_year != null
                      ? `${c.trend_pct_per_year >= 0 ? '+' : ''}${c.trend_pct_per_year}%/año (tendencia)`
                      : 'Sin tendencia'}
                  </span>
                  {c.anomaly_z != null && (
                    <span
                      className={`px-2 py-0.5 rounded-full font-medium ${
                        Math.abs(c.anomaly_z) >= 2
                          ? 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                      }`}
                    >
                      {Math.abs(c.anomaly_z) >= 2 ? 'Anomalía' : 'Normal'} (z={c.anomaly_z})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400 py-4 text-center">
            {yieldSource === 'offline' ? 'Sin conexión con World Bank' : 'Cargando series…'}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Droplets className="w-5 h-5 text-blue-500" />
            Clima 7 días
            {locationLabel && (
              <span
                data-testid="weather-location"
                className="ml-auto text-xs font-normal text-gray-500 dark:text-gray-400"
              >
                {locationLabel}
              </span>
            )}
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Lluvia total</span>
              <span className="font-semibold text-blue-600">{totalRainWeek.toFixed(1)} mm</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Temp. promedio</span>
              <span className="font-semibold text-orange-500">{Math.round(avgTempWeek)}°C</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">Días con lluvia</span>
              <span className="font-semibold">
                {forecast.filter((d) => d.precipitation > 0).length} de {forecast.length}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 dark:text-gray-400">UV máximo</span>
              <span className="font-semibold">
                {Math.max(...forecast.map((d) => d.uvIndex), 0).toFixed(0)}
              </span>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Sprout className="w-5 h-5 text-green-500" />
            Cultivos
          </h3>
          <div className="space-y-3 text-sm">
            {cropDistribution.slice(0, 5).map((crop) => (
              <div key={crop.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: crop.color }} />
                  <span>{crop.name}</span>
                </div>
                <span className="font-semibold">{crop.value} ha</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Map className="w-5 h-5 text-primary-500" />
            Suelos
          </h3>
          <div className="space-y-3 text-sm">
            {soilDistribution.map((soil) => (
              <div key={soil.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: soil.color }} />
                  <span>{soil.name}</span>
                </div>
                <span className="font-semibold">{soil.value} parcela(s)</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <PieChart className="w-5 h-5" />
            Distribución de Cultivos (ha)
          </h3>
          {cropDistribution.length > 0 ? (
            <>
              <div className="h-64 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsPie>
                    <Pie
                      data={cropDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {cropDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </RechartsPie>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 mt-4">
                {cropDistribution.map((item) => (
                  <div key={item.name} className="flex items-center gap-1 text-sm">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: item.color }} />
                    <span>{item.name}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-center text-gray-400 py-8">Sin datos de parcelas</p>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            Métodos de Riego (ha)
          </h3>
          {methodDistribution.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={methodDistribution}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#3b82f6" name="Área (ha)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-center text-gray-400 py-8">Sin datos de parcelas</p>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-green-500" />
          Temperatura y Precipitación (7 días)
        </h3>
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={forecast}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'short' })}
              />
              <YAxis yAxisId="temp" domain={[0, 40]} />
              <YAxis yAxisId="rain" orientation="right" domain={[0, 50]} />
              <Tooltip
                labelFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
              />
              <Line
                yAxisId="temp"
                type="monotone"
                dataKey="tempMax"
                stroke="#ef4444"
                strokeWidth={2}
                name="Temp. Máx (°C)"
              />
              <Line
                yAxisId="rain"
                type="monotone"
                dataKey="precipitation"
                stroke="#3b82f6"
                strokeWidth={2}
                name="Lluvia (mm)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card" data-testid="monthly-card">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <h3 className="font-semibold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            Pronóstico mensual (3.1/3.2) — 12 meses
          </h3>
          {monthlySource === 'real' && (
            <span
              data-testid="monthly-source"
              className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium"
            >
              Datos reales · NASA POWER + Open-Meteo + CMIP6
            </span>
          )}
          {monthlySource === 'offline' && (
            <span
              data-testid="monthly-offline"
              className="px-2 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-medium"
            >
              Serie mensual no disponible
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-3 mb-3 text-xs text-gray-600 dark:text-gray-400">
          {Object.entries(BASIS_LABELS).map(([basis, label]) => (
            <span key={basis} className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: BASIS_COLORS[basis] }} />
              {label}
            </span>
          ))}
        </div>
        {monthlySource === null && (
          <p className="text-sm text-gray-400 animate-pulse" data-testid="monthly-loading">
            Calculando serie mensual…
          </p>
        )}
        {monthly && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Precipitación mensual (mm)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...monthly.short, ...monthly.medium, ...monthly.long]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis fontSize={11} />
                    <Tooltip formatter={(v) => [`${v} mm`, 'Lluvia']} />
                    <Bar dataKey="precip_mm" name="Lluvia (mm)" radius={[4, 4, 0, 0]}>
                      {[...monthly.short, ...monthly.medium, ...monthly.long].map((p, i) => (
                        <Cell key={i} fill={BASIS_COLORS[p.basis] || '#94a3b8'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Temperatura media (°C)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...monthly.short, ...monthly.medium, ...monthly.long]}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis fontSize={11} domain={[0, 45]} />
                    <Tooltip formatter={(v) => [`${v} °C`, 'T media']} />
                    <Bar dataKey="tmean_c" name="T media (°C)" radius={[4, 4, 0, 0]}>
                      {[...monthly.short, ...monthly.medium, ...monthly.long].map((p, i) => (
                        <Cell key={i} fill={BASIS_COLORS[p.basis] || '#94a3b8'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}
        {monthlySource === 'offline' && (
          <p className="text-sm text-gray-400 py-3 text-center">
            Sin conexión con ms-forecast (servicio caído o sin red).
          </p>
        )}
      </div>
    </div>
  );
}
