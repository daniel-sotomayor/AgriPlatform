import { useState, useEffect } from 'react';
import {
  Droplets,
  Calculator,
  AlertTriangle,
  TrendingUp,
  Waves,
  Thermometer,
  Wind,
  CloudRain,
  Play,
  Info,
  CheckCircle,
  Clock,
  MapPin,
} from 'lucide-react';
import { etAPI, advisoryAPI, hydrologyAPI, soilAPI } from '@/services/api';
import { useParcelStore } from '@/stores/parcelStore';
import WaterBalanceChart from '@/components/irrigation/WaterBalanceChart';
import IrrigationCalendar from '@/components/irrigation/IrrigationCalendar';

const CROPS = [
  { id: 'maiz', name: 'Maíz', emoji: '🌽', cycle: 120, kc: 1.2 },
  { id: 'arroz', name: 'Arroz', emoji: '🌾', cycle: 150, kc: 1.2 },
  { id: 'papa', name: 'Papa', emoji: '🥔', cycle: 120, kc: 1.15 },
  { id: 'tomate', name: 'Tomate', emoji: '🍅', cycle: 135, kc: 1.15 },
  { id: 'frijol', name: 'Frijol', emoji: '🫘', cycle: 90, kc: 1.15 },
  { id: 'cafe', name: 'Café', emoji: '☕', cycle: 365, kc: 1.0 },
  { id: 'cacao', name: 'Cacao', emoji: '🍫', cycle: 365, kc: 1.0 },
  { id: 'yuca', name: 'Yuca', emoji: '🌱', cycle: 365, kc: 1.1 },
  { id: 'platano', name: 'Plátano', emoji: '🍌', cycle: 365, kc: 1.1 },
  { id: 'sorgo', name: 'Sorgo', emoji: '🌿', cycle: 120, kc: 1.15 },
];

const METHODS = [
  { id: 'drip', name: 'Goteo', efficiency: 90, icon: '💧' },
  { id: 'sprinkler', name: 'Aspersión', efficiency: 75, icon: '🌧️' },
  { id: 'surface', name: 'Superficie', efficiency: 60, icon: '🌊' },
  { id: 'flood', name: 'Inundación', efficiency: 50, icon: '🏞️' },
  { id: 'center_pivot', name: 'Pivote Central', efficiency: 80, icon: '🔄' },
];

export default function IrrigationPage() {
  const { parcels, fetchParcels } = useParcelStore();
  const [activeTab, setActiveTab] = useState<'calculator' | 'schedule' | 'alerts' | 'hydrology' | 'balance'>('calculator');

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Agua y Riego</h1>
        <p className="text-gray-600 dark:text-gray-400">Sistema completo de gestión hídrica para tus cultivos</p>
      </div>

      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700 pb-2 overflow-x-auto">
        {[
          { id: 'calculator', label: 'Calculadora FAO-56', icon: Calculator, active: 'bg-water-100 dark:bg-water-900/40 text-water-700 dark:text-water-300 border border-water-300' },
          { id: 'schedule', label: 'Calendario de Riego', icon: Clock, active: 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 border border-cyan-300' },
          { id: 'balance', label: 'Balance Hídrico', icon: Droplets, active: 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-300' },
          { id: 'alerts', label: 'Alertas de Riego', icon: AlertTriangle, active: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 border border-red-300' },
          { id: 'hydrology', label: 'Caudales de Ríos', icon: Waves, active: 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-300' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id ? tab.active : 'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'calculator' && <CalculatorTab parcels={parcels} />}
      {activeTab === 'schedule' && <ScheduleTab parcels={parcels} />}
      {activeTab === 'balance' && <BalanceTab parcels={parcels} />}
      {activeTab === 'alerts' && <AlertsTab parcels={parcels} />}
      {activeTab === 'hydrology' && <HydrologyTab />}
    </div>
  );
}

// ========== PRODUCTO 1.1: Calculadora FAO-56 ==========
function CalculatorTab({ parcels }: { parcels: any[] }) {
  const [form, setForm] = useState({
    temperature: 28,
    humidity: 70,
    solar_radiation: 20,
    wind_speed: 2,
    altitude: 100,
    crop_id: 'maiz',
    day_of_cycle: 30,
    irrigation_method: 'drip',
    parcel_id: '',
  });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const calculateLocalET0 = (t: number, rh: number, rs: number, ws: number, alt: number) => {
    const delta = 0.408 * (0.6108 * Math.exp((17.27 * t) / (t + 237.3))) * (17.27 * (t + 237.3)) / Math.pow(t + 237.3, 2);
    const gamma = 0.000665 * 101.3 * Math.pow((293 - 0.0065 * alt) / 293, 5.26);
    const es = 0.6108 * Math.exp((17.27 * t) / (t + 237.3));
    const ea = es * (rh / 100);
    const et0 = (0.408 * delta * (rs - 0) + gamma * (900 / (t + 273)) * ws * (es - ea)) / (delta + gamma * (1 + 0.34 * ws));
    return Math.max(0, et0);
  };

  const calculateLocalKc = (cropId: string, day: number) => {
    const kcData: Record<string, [number, number, number, number]> = {
      maiz: [0.30, 1.15, 0.65, 120], arroz: [1.05, 1.20, 0.90, 150],
      papa: [0.50, 1.15, 0.75, 120], tomate: [0.60, 1.15, 0.80, 135],
      frijol: [0.40, 1.10, 0.60, 90], cafe: [0.50, 1.05, 0.90, 365],
      cacao: [0.50, 1.00, 0.85, 365], yuca: [0.40, 1.05, 0.70, 365],
      platano: [0.40, 1.20, 1.00, 365], sorgo: [0.35, 1.10, 0.55, 120],
    };
    const [ki, km, kl, cycle] = kcData[cropId] || [0.3, 1.15, 0.65, 120];
    if (day < cycle * 0.1) return ki;
    if (day < cycle * 0.8) return km;
    return kl;
  };

  const calculate = async () => {
    setLoading(true);
    setError('');
    try {
      const [et0Res, kcRes] = await Promise.all([
        etAPI.calculateET0({
          temperature: form.temperature,
          humidity: form.humidity,
          solar_radiation: form.solar_radiation,
          wind_speed: form.wind_speed,
          wind_height: 2,
          altitude_m: form.altitude,
        }),
        etAPI.getCropKc(form.crop_id, form.day_of_cycle),
      ]);

      const etcRes = await etAPI.calculateETc({
        et0: et0Res.data.et0_mm_day,
        kc: kcRes.data.kc,
      });

      const method = METHODS.find((m) => m.id === form.irrigation_method);
      const girMm = etcRes.data.etc_mm_day / (method?.efficiency || 90) * 100;

      setResult({
        et0: et0Res.data,
        kc: kcRes.data,
        etc: etcRes.data,
        gir: girMm,
        volume: {
          m3_ha: girMm * 10,
          liters_ha: girMm * 10000,
          liters_m2: girMm * 10,
        },
        method: method,
        source: 'backend',
      });
    } catch (error: any) {
      console.log('Backend no disponible, usando cálculo local FAO-56:', error?.message);
      try {
        const et0 = calculateLocalET0(form.temperature, form.humidity, form.solar_radiation, form.wind_speed, form.altitude);
        const kc = calculateLocalKc(form.crop_id, form.day_of_cycle);
        const etc = et0 * kc;
        const method = METHODS.find((m) => m.id === form.irrigation_method);
        const girMm = etc / (method?.efficiency || 90) * 100;

        setResult({
          et0: { et0_mm_day: et0, inputs: { temperature: form.temperature, humidity: form.humidity }, method: 'FAO-56 Penman-Monteith (local)' },
          kc: { kc, crop_id: form.crop_id, day_of_cycle: form.day_of_cycle },
          etc: { etc_mm_day: etc, et0_mm_day: et0, kc },
          gir: girMm,
          volume: { m3_ha: girMm * 10, liters_ha: girMm * 10000, liters_m2: girMm * 10 },
          method,
          source: 'local',
        });
        setError('Servicio ET no disponible — cálculo realizado localmente con FAO-56');
      } catch (localError) {
        setError('No se pudo realizar el cálculo. Verifica los datos.');
      }
    }
    setLoading(false);
  };

  const getCrop = () => CROPS.find((c) => c.id === form.crop_id);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Calculator className="w-5 h-5 text-water-600" />
          Parámetros de Cálculo
        </h2>

        {parcels.length > 0 && (
          <div>
            <label className="label flex items-center gap-1">
              <MapPin className="w-3 h-3" /> Seleccionar Parcela (opcional)
            </label>
            <select
              value={form.parcel_id}
              onChange={(e) => {
                const parcel = parcels.find((p) => p.id === e.target.value);
                if (parcel) {
                  setForm({ ...form, parcel_id: e.target.value, crop_id: parcel.crop_id || 'maiz' });
                }
              }}
              className="input-field"
            >
              <option value="">Ingresar datos manualmente</option>
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="bg-gray-50 dark:bg-gray-900 rounded-xl p-4">
          <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Datos Climáticos</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label text-xs flex items-center gap-1">
                <Thermometer className="w-3 h-3 text-orange-500" /> Temperatura (°C)
              </label>
              <input
                type="number"
                value={form.temperature}
                onChange={(e) => setForm({ ...form, temperature: +e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label text-xs flex items-center gap-1">
                <Droplets className="w-3 h-3 text-blue-500" /> Humedad Relativa (%)
              </label>
              <input
                type="number"
                value={form.humidity}
                onChange={(e) => setForm({ ...form, humidity: +e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label text-xs flex items-center gap-1">
                <CloudRain className="w-3 h-3 text-yellow-500" /> Radiación Solar (MJ/m²/día)
              </label>
              <input
                type="number"
                value={form.solar_radiation}
                onChange={(e) => setForm({ ...form, solar_radiation: +e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label text-xs flex items-center gap-1">
                <Wind className="w-3 h-3 text-gray-500 dark:text-gray-400" /> Velocidad Viento (m/s)
              </label>
              <input
                type="number"
                value={form.wind_speed}
                onChange={(e) => setForm({ ...form, wind_speed: +e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="label text-xs">Altitud (m)</label>
            <input
              type="number"
              value={form.altitude}
              onChange={(e) => setForm({ ...form, altitude: +e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="bg-primary-50 dark:bg-primary-900/30 rounded-xl p-4">
          <h3 className="text-sm font-medium text-primary-700 dark:text-primary-300 mb-3">Cultivo y Riego</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="label text-xs">Cultivo</label>
              <select
                value={form.crop_id}
                onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
                className="input-field"
              >
                {CROPS.map((c) => (
                  <option key={c.id} value={c.id}>{c.emoji} {c.name} ({c.cycle} días)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-xs">Día del Ciclo (1-{getCrop()?.cycle})</label>
              <input
                type="number"
                value={form.day_of_cycle}
                onChange={(e) => setForm({ ...form, day_of_cycle: +e.target.value })}
                className="input-field"
                min={1}
                max={getCrop()?.cycle}
              />
            </div>
          </div>
          <div className="mt-3">
            <label className="label text-xs">Método de Riego</label>
            <select
              value={form.irrigation_method}
              onChange={(e) => setForm({ ...form, irrigation_method: e.target.value })}
              className="input-field"
            >
              {METHODS.map((m) => (
                <option key={m.id} value={m.id}>{m.icon} {m.name} - {m.efficiency}% eficiencia</option>
              ))}
            </select>
          </div>
        </div>

        <button onClick={calculate} disabled={loading} className="btn-water w-full flex items-center justify-center gap-2 py-3">
          <Play className="w-5 h-5" />
          {loading ? 'Calculando con FAO-56...' : 'Calcular Necesidades de Riego'}
        </button>

        {error && (
          <div className="p-3 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 rounded-lg text-sm text-yellow-700 dark:text-yellow-300">
            ⚠️ {error}
          </div>
        )}
      </div>

      <div className="space-y-4">
        {result ? (
          <>
            <div className="card bg-gradient-to-br from-water-50 to-blue-50 dark:from-blue-950 dark:to-gray-800 border-water-200 dark:border-water-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-water-800 dark:text-water-200 flex items-center gap-2">
                  <Info className="w-5 h-5" />
                  Resultados FAO-56 Penman-Monteith
                </h3>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                  result.source === 'backend' ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300' : 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300'
                }`}>
                  {result.source === 'backend' ? '🟢 Servicio SCIP-001' : '🟡 Cálculo local'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center shadow-sm">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">ET₀</p>
                  <p className="text-3xl font-bold text-water-600">{result.et0.et0_mm_day}</p>
                  <p className="text-xs text-gray-400">mm/día</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center shadow-sm">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">Kc</p>
                  <p className="text-3xl font-bold text-primary-600">{result.kc.kc}</p>
                  <p className="text-xs text-gray-400">{result.kc.stage}</p>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-4 text-center shadow-sm">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">ETc</p>
                  <p className="text-3xl font-bold text-cyan-600">{result.etc.etc_mm_day}</p>
                  <p className="text-xs text-gray-400">mm/día</p>
                </div>
              </div>
            </div>

            <div className="card">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Droplets className="w-5 h-5 text-water-600" />
                1.3 Volumen de Agua Requerido
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between items-center p-3 bg-blue-50 dark:bg-blue-900/30 rounded-lg">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Neta (NIR)</span>
                  <span className="font-bold text-blue-700 dark:text-blue-300">{result.etc.etc_mm_day} mm</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-water-50 dark:bg-water-900/30 rounded-lg">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Bruta (GIR) - {result.method?.name}</span>
                  <span className="font-bold text-water-700 dark:text-water-300">{result.gir.toFixed(1)} mm</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-cyan-50 dark:bg-cyan-900/30 rounded-lg">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Por metro cuadrado</span>
                  <span className="font-bold text-cyan-700 dark:text-cyan-300">{result.volume.liters_m2.toFixed(1)} L/m²</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-900/30 rounded-lg">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Por hectárea al día</span>
                  <span className="font-bold text-green-700 dark:text-green-300">{result.volume.liters_ha.toLocaleString()} L/ha</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-purple-50 dark:bg-purple-900/30 rounded-lg">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Por hectárea al mes</span>
                  <span className="font-bold text-purple-700 dark:text-purple-300">{(result.volume.liters_ha * 30).toLocaleString()} L/ha</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-orange-50 dark:bg-orange-900/30 rounded-lg">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Por hectárea al mes (m³)</span>
                  <span className="font-bold text-orange-700 dark:text-orange-300">{(result.volume.m3_ha * 30).toFixed(1)} m³/ha</span>
                </div>
              </div>
            </div>

            <div className="card bg-yellow-50 dark:bg-yellow-900/30 border-yellow-200 dark:border-yellow-800">
              <h3 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                Fórmula Aplicada
              </h3>
              <p className="text-xs text-yellow-700 dark:text-yellow-300 font-mono bg-white dark:bg-gray-800 p-2 rounded">
                ET₀ = [0.408·Δ·(Rn-G) + γ·(900/(T+273))·u₂·(es-ea)] / [Δ + γ·(1+0.34·u₂)]
              </p>
              <p className="text-xs text-yellow-600 mt-2">
                ETc = Kc × ET₀ = {result.kc.kc} × {result.et0.et0_mm_day} = {result.etc.etc_mm_day} mm/día
              </p>
            </div>
          </>
        ) : (
          <div className="card text-center py-16">
            <Droplets className="w-20 h-20 text-gray-200 mx-auto" />
            <h3 className="text-lg font-medium text-gray-500 dark:text-gray-400 mt-4">Calculadora FAO-56</h3>
            <p className="text-gray-400 mt-2 max-w-sm mx-auto">
              Ingresa los datos climáticos y selecciona tu cultivo para calcular las necesidades exactas de riego
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ========== PRODUCTO 1.1: Calendario de Riego ==========
function ScheduleTab({ parcels }: { parcels: any[] }) {
  const [selectedParcelId, setSelectedParcelId] = useState('');
  const [forecastDays, setForecastDays] = useState(7);
  const [schedule, setSchedule] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generateSchedule = async () => {
    const parcel = parcels.find((p) => p.id === selectedParcelId);
    if (!parcel) return;
    setLoading(true);
    setError('');
    try {
      const crop = CROPS.find((c) => c.id === parcel.crop_id);

      const lat = parcel.geometry ? (parcel.geometry.coordinates[0][0][1] + parcel.geometry.coordinates[0][2][1]) / 2 : 4.71;
      const lon = parcel.geometry ? (parcel.geometry.coordinates[0][0][0] + parcel.geometry.coordinates[0][2][0]) / 2 : -74.07;

      // Suelo real (ms-soil: SoilGrids + humedad Open-Meteo); fallback local
      let soil = { fc: 30, wp: 15, current: 22.5 };
      try {
        const bal = await soilAPI.getBalance(lat, lon, parcel.soil_type, parcel.crop_id);
        soil = {
          fc: bal.data.field_capacity,
          wp: bal.data.wilting_point,
          current: bal.data.current_moisture,
        };
      } catch {
        const soilMap: Record<string, { fc: number; wp: number }> = {
          sandy: { fc: 20, wp: 8 }, sandy_loam: { fc: 25, wp: 10 }, loam: { fc: 30, wp: 15 },
          clay_loam: { fc: 35, wp: 18 }, clay: { fc: 40, wp: 22 },
        };
        const local = soilMap[parcel.soil_type || 'loam'] || soilMap.loam;
        soil = { ...local, current: (local.fc + local.wp) / 2 };
      }

      let rainfall = Array(forecastDays).fill(0);
      let etcBase = 5;
      try {
        const { weatherAPI } = await import('@/services/weather');
        const fc = await weatherAPI.getForecast(lat, lon, forecastDays);
        rainfall = fc.map((d) => d.precipitation);
        const avgTemp = fc.reduce((s, d) => s + d.tempMax, 0) / fc.length;
        etcBase = Math.round((0.0023 * (avgTemp + 17.8) * Math.sqrt(avgTemp - 4.4)) * 10) / 10;
        if (crop) etcBase = etcBase * crop.kc;
      } catch {
        console.log('Usando valores por defecto (servicio clima no disponible)');
      }

      const res = await etAPI.getSchedule({
        crop_id: parcel.crop_id || 'maiz',
        etc_daily: Array(forecastDays).fill(etcBase),
        rainfall_forecast: rainfall,
        field_capacity: soil.fc,
        wilting_point: soil.wp,
        current_moisture: soil.current,
        root_depth_m: 1,
        irrigation_method: parcel.irrigation_method || 'drip',
      });
      setSchedule(res.data);
    } catch (error: any) {
      setError('Servicio ET no disponible. Ejecuta iniciar.bat para levantar ms-evapotranspiration (puerto 8011).');
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Clock className="w-5 h-5 text-cyan-600" />
          Generar Calendario de Riego
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2">
            <label className="label">Parcela</label>
            <select
              value={selectedParcelId}
              onChange={(e) => setSelectedParcelId(e.target.value)}
              className="input-field"
            >
              <option value="">Seleccionar parcela...</option>
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} - {CROPS.find((c) => c.id === p.crop_id)?.emoji} {CROPS.find((c) => c.id === p.crop_id)?.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Días de Pronóstico</label>
            <input
              type="number"
              value={forecastDays}
              onChange={(e) => setForecastDays(+e.target.value)}
              className="input-field"
              min={3}
              max={30}
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={generateSchedule}
              disabled={!selectedParcelId || loading}
              className="btn-water w-full"
            >
              {loading ? 'Generando...' : 'Generar'}
            </button>
          </div>
        </div>
      </div>

      {schedule && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="stat-card text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Días Totales</p>
              <p className="text-2xl font-bold">{schedule.summary.total_days}</p>
            </div>
            <div className="stat-card text-center bg-water-50 dark:bg-water-900/30">
              <p className="text-xs text-gray-500 dark:text-gray-400">Días de Riego</p>
              <p className="text-2xl font-bold text-water-600">{schedule.summary.irrigation_days}</p>
            </div>
            <div className="stat-card text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">ETc Total</p>
              <p className="text-2xl font-bold">{schedule.summary.total_etc_mm} mm</p>
            </div>
            <div className="stat-card text-center">
              <p className="text-xs text-gray-500 dark:text-gray-400">Riego Total</p>
              <p className="text-2xl font-bold text-blue-600">{schedule.summary.total_irrigation_mm} mm</p>
            </div>
            <div className="stat-card text-center bg-green-50 dark:bg-green-900/30">
              <p className="text-xs text-gray-500 dark:text-gray-400">Volumen</p>
              <p className="text-2xl font-bold text-green-600">{schedule.summary.total_irrigation_m3_ha} m³/ha</p>
            </div>
          </div>
          <IrrigationCalendar schedule={schedule.schedule} totalDays={schedule.summary.total_days} />
        </>
      )}
    </div>
  );
}

// ========== Balance Hídrico ==========
function BalanceTab({ parcels }: { parcels: any[] }) {
  const [form, setForm] = useState({
    field_capacity: 30,
    wilting_point: 15,
    current_moisture: 25,
    etc_mm: 5,
    rainfall_mm: 0,
    irrigation_mm: 0,
    root_depth_m: 1,
  });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [soilSource, setSoilSource] = useState('');

  // Carga FC/PMP/humedad reales del servicio de suelo (ms-soil) para una parcela
  const loadFromParcel = async (parcelId: string) => {
    const parcel = parcels.find((p) => p.id === parcelId);
    if (!parcel) return;
    const lat = parcel.geometry ? (parcel.geometry.coordinates[0][0][1] + parcel.geometry.coordinates[0][2][1]) / 2 : 4.71;
    const lon = parcel.geometry ? (parcel.geometry.coordinates[0][0][0] + parcel.geometry.coordinates[0][2][0]) / 2 : -74.07;
    try {
      const { data } = await soilAPI.getBalance(lat, lon, parcel.soil_type, parcel.crop_id);
      setForm((f) => ({
        ...f,
        field_capacity: data.field_capacity,
        wilting_point: data.wilting_point,
        current_moisture: data.current_moisture,
        root_depth_m: data.root_depth_m,
      }));
      setSoilSource(`${data.label_es} (PC ${data.field_capacity}% · PMP ${data.wilting_point}%) — ${data.sources.properties} + ${data.sources.moisture}`);
    } catch {
      setSoilSource('Servicio de suelo no disponible (ms-soil, puerto 8003)');
    }
  };

  const calculate = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await etAPI.getWaterBalance(form);
      setResult(res.data);
    } catch (error: any) {
      setError('Servicio ET no disponible. Ejecuta iniciar.bat para levantar ms-evapotranspiration (puerto 8011).');
      const available = form.current_moisture >= form.wilting_point
        ? form.current_moisture - form.wilting_point : 0;
      const total = form.field_capacity - form.wilting_point;
      const afterETc = Math.max(form.current_moisture - form.etc_mm + form.rainfall_mm + form.irrigation_mm, form.wilting_point);
      setResult({
        current_moisture_mm: form.current_moisture * 0.01 * 200,
        available_water_mm: available * 0.01 * 200,
        total_available_mm: total * 0.01 * 200,
        after_etc_mm: afterETc * 0.01 * 200,
        deficit_mm: Math.max(0, form.etc_mm - form.rainfall_mm - form.irrigation_mm),
        status: afterETc <= form.wilting_point ? 'critical' : afterETc < (form.field_capacity + form.wilting_point) / 2 ? 'warning' : 'normal',
        source: 'local',
      });
    }
    setLoading(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="card space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Droplets className="w-5 h-5 text-blue-600" />
          Balance Hídrico del Suelo
        </h2>
        {parcels.length > 0 && (
          <div>
            <label className="label text-xs">Cargar datos de una parcela (datos reales de suelo)</label>
            <select
              value=""
              onChange={(e) => e.target.value && loadFromParcel(e.target.value)}
              className="input-field"
            >
              <option value="">Seleccionar parcela...</option>
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {soilSource && <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{soilSource}</p>}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="label text-xs">Capacidad de Campo (%)</label>
            <input type="number" value={form.field_capacity} onChange={(e) => setForm({ ...form, field_capacity: +e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label text-xs">Punto de Marchitez (%)</label>
            <input type="number" value={form.wilting_point} onChange={(e) => setForm({ ...form, wilting_point: +e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label text-xs">Humedad Actual (%)</label>
            <input type="number" value={form.current_moisture} onChange={(e) => setForm({ ...form, current_moisture: +e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label text-xs">ETc (mm)</label>
            <input type="number" value={form.etc_mm} onChange={(e) => setForm({ ...form, etc_mm: +e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label text-xs">Lluvia (mm)</label>
            <input type="number" value={form.rainfall_mm} onChange={(e) => setForm({ ...form, rainfall_mm: +e.target.value })} className="input-field" />
          </div>
          <div>
            <label className="label text-xs">Riego (mm)</label>
            <input type="number" value={form.irrigation_mm} onChange={(e) => setForm({ ...form, irrigation_mm: +e.target.value })} className="input-field" />
          </div>
        </div>
        <button onClick={calculate} className="btn-water w-full">Calcular Balance</button>
      </div>

      <div className="space-y-4">
        {result ? (
          <WaterBalanceChart
            fieldCapacity={form.field_capacity}
            wiltingPoint={form.wilting_point}
            currentMoisture={form.current_moisture}
            etc={form.etc_mm}
            rainfall={form.rainfall_mm}
          />
        ) : (
          <div className="card text-center py-12">
            <Droplets className="w-16 h-16 text-gray-200 mx-auto" />
            <p className="text-gray-400 mt-4">Ingresa los datos y presiona calcular</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ========== PRODUCTO 1.2: Alertas de Riego ==========
function AlertsTab({ parcels }: { parcels: any[] }) {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedParcelId, setSelectedParcelId] = useState(parcels[0]?.id || '');
  const [error, setError] = useState('');

  const checkAlerts = async () => {
    setLoading(true);
    setError('');
    try {
      const parcel = parcels.find((p) => p.id === selectedParcelId);
      const lat = parcel?.geometry ? (parcel.geometry.coordinates[0][0][1] + parcel.geometry.coordinates[0][2][1]) / 2 : 4.71;
      const lon = parcel?.geometry ? (parcel.geometry.coordinates[0][0][0] + parcel.geometry.coordinates[0][2][0]) / 2 : -74.07;

      let weather = { temperature: 28, humidity: 70, windSpeed: 10, rainfallForecast: 0 };
      try {
        const { weatherAPI } = await import('@/services/weather');
        const [cur, fc] = await Promise.all([
          weatherAPI.getCurrent(lat, lon),
          weatherAPI.getForecast(lat, lon, 1),
        ]);
        weather = {
          temperature: cur.temperature,
          humidity: cur.humidity,
          windSpeed: cur.windSpeed,
          rainfallForecast: fc.length > 0 ? fc[0].precipitation : 0,
        };
      } catch {
        console.log('Usando clima por defecto');
      }

      const res = await advisoryAPI.checkAlerts({
        parcelId: selectedParcelId || 'demo',
        ...weather,
      });
      setAlerts(Array.isArray(res.data) ? res.data : res.data?.alerts || []);
    } catch (error: any) {
      setError('Servicio de asesoría no disponible. Ejecuta iniciar.bat para levantar ms-advisory (puerto 3012).');
      setAlerts([]);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              Sistema de Alertas de Riego
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">Verificación con clima real de tu parcela</p>
          </div>
          <div className="flex gap-2">
            <select
              value={selectedParcelId}
              onChange={(e) => setSelectedParcelId(e.target.value)}
              className="input-field w-auto text-sm"
            >
              <option value="">Sin parcela</option>
              {parcels.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button onClick={checkAlerts} disabled={loading} className="btn-primary">
              {loading ? 'Verificando...' : 'Verificar Alertas'}
            </button>
          </div>
        </div>
        {error && (
          <div className="mt-3 p-3 bg-yellow-50 dark:bg-yellow-900/30 border border-yellow-200 dark:border-yellow-800 rounded-lg text-sm text-yellow-700 dark:text-yellow-300">
            ⚠️ {error}
          </div>
        )}
      </div>

      {alerts.length > 0 && (
        <div className="space-y-3">
          {alerts.map((alert: any) => (
            <div
              key={alert.id}
              className={`card border-l-4 ${
                alert.severity === 'critical'
                  ? 'border-l-red-500 bg-red-50 dark:bg-red-900/30'
                  : alert.severity === 'warning'
                  ? 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-900/30'
                  : 'border-l-blue-500 bg-blue-50 dark:bg-blue-900/30'
              }`}
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className={`w-5 h-5 mt-0.5 ${
                  alert.severity === 'critical' ? 'text-red-500' :
                  alert.severity === 'warning' ? 'text-yellow-500' : 'text-blue-500'
                }`} />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{alert.title}</h3>
                    <span className={`badge-${alert.severity}`}>
                      {alert.severity === 'critical' ? 'Crítico' :
                       alert.severity === 'warning' ? 'Advertencia' : 'Info'}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{alert.message}</p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 italic flex items-center gap-1">
                    💡 {alert.recommendation}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {alerts.length === 0 && (
        <div className="card text-center py-12">
          <AlertTriangle className="w-16 h-16 text-gray-300 mx-auto" />
          <h3 className="text-lg font-medium text-gray-500 dark:text-gray-400 mt-4">Sistema de Alertas</h3>
          <p className="text-gray-400 mt-2 max-w-md mx-auto">
            Verifica automáticamente: humedad del suelo, pronóstico de lluvia, temperatura, viento y caudal de ríos cercanos
          </p>
          <button onClick={checkAlerts} className="btn-primary mt-6">
            Ejecutar Verificación
          </button>
        </div>
      )}
    </div>
  );
}

// ========== PRODUCTO 1.4: Caudales de Ríos ==========
function HydrologyTab() {
  const [siteId, setSiteId] = useState('01646500');
  const [statistics, setStatistics] = useState<any>(null);
  const [classification, setClassification] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const analyzeSite = async () => {
    if (!siteId) return;
    setLoading(true);
    setError('');
    try {
      const [statsRes, classRes] = await Promise.all([
        hydrologyAPI.getStatistics(siteId),
        hydrologyAPI.getIrrigationClassification(siteId),
      ]);
      setStatistics(statsRes.data);
      setClassification(classRes.data);
    } catch (error: any) {
      setError('Servicio de hidrología no disponible. Ejecuta iniciar.bat para levantar ms-hydrology (puerto 8004).');
      setStatistics(null);
      setClassification(null);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="card">
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Waves className="w-5 h-5 text-purple-600" />
          1.4 Análisis Multitemporal de Caudales
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
          Consulta datos históricos de caudales de ríos y clasificación para riego
        </p>
        <div className="flex gap-3">
          <input
            type="text"
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="input-field flex-1"
            placeholder="ID de estación USGS (ej: 01646500)"
          />
          <button onClick={analyzeSite} disabled={!siteId || loading} className="btn-water">
            {loading ? 'Analizando...' : '🔍 Analizar Caudal'}
          </button>
        </div>
        <p className="text-xs text-gray-400 mt-2">
          Estaciones de ejemplo: 01646500 (Potomac), 08014500 (Buffalo Bayou), 11084000 (Santa Ana)
        </p>
        {error && (
          <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
            ❌ {error}
          </div>
        )}
      </div>

      {statistics && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="card">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Estadísticas Históricas
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                <span>Promedio</span>
                <span className="font-bold">{statistics.mean_cfs} cfs</span>
              </div>
              <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                <span>Mínimo registrado</span>
                <span className="font-bold text-red-600">{statistics.min_cfs} cfs</span>
              </div>
              <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                <span>Máximo registrado</span>
                <span className="font-bold text-green-600">{statistics.max_cfs} cfs</span>
              </div>
              <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                <span>Mediana</span>
                <span className="font-bold">{statistics.median_cfs} cfs</span>
              </div>
              <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                <span>Coef. variación</span>
                <span className="font-bold">{(statistics.coefficient_of_variation * 100).toFixed(1)}%</span>
              </div>
            </div>
          </div>

          {classification && (
            <div className="card">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Droplets className="w-4 h-4" />
                Clasificación para Riego
              </h3>
              <div className={`p-4 rounded-xl mb-3 ${
                classification.status === 'Abundant' ? 'bg-green-50 dark:bg-green-900/30' :
                classification.status === 'Normal' ? 'bg-blue-50 dark:bg-blue-900/30' :
                classification.status === 'Critical' ? 'bg-red-50 dark:bg-red-900/30' : 'bg-yellow-50 dark:bg-yellow-900/30'
              }`}>
                <p className="text-2xl font-bold">{classification.status}</p>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{classification.irrigation_availability}</p>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                  <span>Caudal actual</span>
                  <span className="font-bold">{classification.current_flow_cfs} cfs</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                  <span>Promedio histórico</span>
                  <span className="font-bold">{classification.mean_flow_cfs} cfs</span>
                </div>
                <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                  <span>Relación</span>
                  <span className="font-bold">{(classification.ratio_to_mean * 100).toFixed(0)}%</span>
                </div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-3 p-3 bg-gray-50 dark:bg-gray-900 rounded">
                💡 {classification.recommendation}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
