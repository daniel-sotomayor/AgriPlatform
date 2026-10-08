import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  MapPin,
  Droplets,
  Leaf,
  Edit,
  Trash2,
  Save,
  X,
  Thermometer,
  Cloud,
  TrendingUp,
  Mountain,
  Download,
} from 'lucide-react';
import { useParcelStore } from '@/stores/parcelStore';
import MapView from '@/components/maps/MapView';
import { weatherAPI, getWeatherIcon, CurrentWeather } from '@/services/weather';
import { soilAPI, erosionAPI } from '@/services/api';
import { downloadCSV, downloadPDFReport, downloadXLSX, today } from '@/lib/exporters';

const EROSION_COLORS: Record<string, string> = {
  Leve: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  Moderada: 'bg-amber-100 text-amber-700',
  Severa: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  Extrema: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
};

const CROPS = [
  { id: 'maiz', name: 'Maíz', emoji: '🌽', cycle: 120, kc: 1.15 },
  { id: 'arroz', name: 'Arroz', emoji: '🌾', cycle: 150, kc: 1.20 },
  { id: 'papa', name: 'Papa', emoji: '🥔', cycle: 120, kc: 1.15 },
  { id: 'tomate', name: 'Tomate', emoji: '🍅', cycle: 135, kc: 1.15 },
  { id: 'frijol', name: 'Frijol', emoji: '🫘', cycle: 90, kc: 1.10 },
  { id: 'cafe', name: 'Café', emoji: '☕', cycle: 365, kc: 1.05 },
  { id: 'cacao', name: 'Cacao', emoji: '🍫', cycle: 365, kc: 1.00 },
  { id: 'yuca', name: 'Yuca', emoji: '🌱', cycle: 365, kc: 1.05 },
  { id: 'platano', name: 'Plátano', emoji: '🍌', cycle: 365, kc: 1.20 },
  { id: 'sorgo', name: 'Sorgo', emoji: '🌿', cycle: 120, kc: 1.10 },
];

const SOIL_TYPES = [
  { id: 'sandy', name: 'Arenoso', fc: 20, wp: 8 },
  { id: 'sandy_loam', name: 'Franco arenoso', fc: 25, wp: 10 },
  { id: 'loam', name: 'Franco', fc: 30, wp: 15 },
  { id: 'clay_loam', name: 'Franco arcilloso', fc: 35, wp: 18 },
  { id: 'clay', name: 'Arcilloso', fc: 40, wp: 22 },
];

const METHODS = [
  { id: 'drip', name: 'Goteo', efficiency: 90 },
  { id: 'sprinkler', name: 'Aspersión', efficiency: 75 },
  { id: 'surface', name: 'Superficie', efficiency: 60 },
  { id: 'flood', name: 'Inundación', efficiency: 50 },
  { id: 'center_pivot', name: 'Pivote Central', efficiency: 80 },
];

export default function ParcelDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { parcels, fetchParcels, updateParcel, deleteParcel, isLoading } = useParcelStore();
  const [editing, setEditing] = useState(false);
  const [weather, setWeather] = useState<CurrentWeather | null>(null);
  const [soilProps, setSoilProps] = useState<any>(null);
  const [erosion, setErosion] = useState<any>(null);
  const [erosionSource, setErosionSource] = useState<'real' | 'offline' | null>(null);
  const [form, setForm] = useState({
    name: '',
    crop_id: 'maiz',
    soil_type: 'loam',
    irrigation_method: 'drip',
    area_ha: 0,
    planting_date: '',
  });

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  const parcel = parcels.find((p) => p.id === id);

  useEffect(() => {
    if (parcel) {
      setForm({
        name: parcel.name,
        crop_id: parcel.crop_id,
        soil_type: parcel.soil_type || 'loam',
        irrigation_method: parcel.irrigation_method || 'drip',
        area_ha: parcel.area_ha || 0,
        planting_date: parcel.planting_date || '',
      });

      if (parcel.geometry) {
        const coords = parcel.geometry.coordinates[0];
        const lon = (coords[0][0] + coords[2][0]) / 2;
        const lat = (coords[0][1] + coords[2][1]) / 2;
        weatherAPI.getCurrent(lat, lon).then(setWeather).catch(console.error);
        // Propiedades reales del suelo (ms-soil: SoilGrids + pedotransfer)
        soilAPI
          .getProperties(lat, lon, parcel.soil_type)
          .then((r) => setSoilProps(r.data))
          .catch(() => setSoilProps(null));
        // Pérdida de suelo RUSLE (ms-erosion: R·K·LS·C·P con datos reales)
        erosionAPI
          .getRusle(lat, lon, parcel.crop_id, parcel.soil_type)
          .then((r) => {
            setErosion(r.data);
            setErosionSource('real');
          })
          .catch(() => {
            setErosion(null);
            setErosionSource('offline');
          });
      }
    }
  }, [parcel]);

  if (isLoading) {
    return (
      <div className="card text-center py-16">
        <div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mx-auto" />
        <p className="text-gray-500 dark:text-gray-400 mt-4">Cargando parcela...</p>
      </div>
    );
  }

  if (!parcel) {
    return (
      <div className="card text-center py-16">
        <MapPin className="w-16 h-16 text-gray-300 mx-auto" />
        <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mt-4">Parcela no encontrada</h3>
        <Link to="/parcels" className="btn-primary mt-4 inline-block">
          Volver a Parcelas
        </Link>
      </div>
    );
  }

  const crop = CROPS.find((c) => c.id === parcel.crop_id);
  const soil = SOIL_TYPES.find((s) => s.id === form.soil_type);
  const method = METHODS.find((m) => m.id === form.irrigation_method);

  const getDaysSincePlanting = () => {
    if (!form.planting_date) return null;
    const planted = new Date(form.planting_date);
    const now = new Date();
    const days = Math.floor((now.getTime() - planted.getTime()) / (1000 * 60 * 60 * 24));
    return days >= 0 ? days : null;
  };

  const daysSincePlanting = getDaysSincePlanting();
  const growthStage = daysSincePlanting !== null && crop
    ? daysSincePlanting < crop.cycle * 0.1 ? 'Inicial'
    : daysSincePlanting < crop.cycle * 0.8 ? 'Desarrollo/Medio'
    : 'Final'
    : '—';

  const exportParcelPDF = () => {
    void downloadPDFReport(
      `Ficha de Parcela: ${parcel.name}`,
      `AgriPlatform - Reporte ${today()}`,
      [
        {
          heading: 'Parcela',
          rows: [
            ['Cultivo', crop?.name || parcel.crop_id],
            ['Area', `${parcel.area_ha} ha`],
            ['Tipo de suelo', soil?.name || form.soil_type],
            [
              'Metodo de riego',
              `${method?.name || form.irrigation_method}${method ? ` (eficiencia ${method.efficiency}%)` : ''}`,
            ],
            ['Fecha de siembra', form.planting_date || 'No definida'],
            [
              'Dias desde siembra',
              daysSincePlanting !== null ? String(daysSincePlanting) : 'No definida',
            ],
            ['Etapa del cultivo', growthStage],
          ],
        },
        {
          heading: 'Clima actual',
          rows: weather
            ? [
                ['Temperatura', `${weather.temperature} °C`],
                ['Sensacion termica', `${weather.apparentTemperature} °C`],
                ['Humedad relativa', `${weather.humidity}%`],
                ['Viento', `${weather.windSpeed} km/h`],
                ['Precipitacion', `${weather.precipitation} mm`],
                ['Condicion', weather.weatherDescription],
              ]
            : [['Estado', 'No disponible']],
        },
        {
          heading: 'Propiedades del suelo (SoilGrids)',
          chart:
            soilProps && soilProps.sand_pct != null
              ? {
                  title: 'Textura del suelo',
                  labels: ['Arena', 'Limo', 'Arcilla'],
                  values: [
                    soilProps.sand_pct,
                    soilProps.silt_pct ?? 0,
                    soilProps.clay_pct ?? 0,
                  ],
                  unit: '%',
                  color: [59, 130, 246] as [number, number, number],
                }
              : undefined,
          rows: soilProps
            ? [
                ['Textura USDA', soilProps.texture?.label_es ?? '—'],
                ['pH', soilProps.ph != null ? String(soilProps.ph) : '—'],
                [
                  'Materia organica',
                  soilProps.organic_carbon_pct != null
                    ? `${soilProps.organic_carbon_pct}%`
                    : '—',
                ],
                ['Arena', soilProps.sand_pct != null ? `${soilProps.sand_pct}%` : '—'],
                ['Limo', soilProps.silt_pct != null ? `${soilProps.silt_pct}%` : '—'],
                ['Arcilla', soilProps.clay_pct != null ? `${soilProps.clay_pct}%` : '—'],
                [
                  'Agua disponible',
                  soilProps.available_water_mm_per_m != null
                    ? `${soilProps.available_water_mm_per_m} mm/m`
                    : '—',
                ],
              ]
            : [['Estado', 'No disponible']],
        },
        {
          heading: 'Perdida de suelo - RUSLE',
          chart: erosion
            ? {
                title: 'Pérdida estimada vs tolerancia',
                labels: ['Pérdida', 'Tolerable'],
                values: [erosion.soil_loss_t_ha_yr, erosion.tolerable_t_ha_yr],
                unit: 't/ha/año',
                color: [245, 158, 11] as [number, number, number],
              }
            : undefined,
          rows: erosion
            ? [
                ['Perdida estimada', `${erosion.soil_loss_t_ha_yr} t/ha/anio`],
                ['Clasificacion', erosion.classification],
                ['Tolerable', `${erosion.tolerable_t_ha_yr} t/ha/anio`],
                ['Factor R (erosividad)', String(erosion.factors.R)],
                ['Factor K (erodabilidad)', String(erosion.factors.K)],
                ['Factor LS (topografia)', String(erosion.factors.LS)],
                ['Factor C (cobertura)', String(erosion.factors.C)],
                ['Factor P (practicas)', String(erosion.factors.P)],
                ...(erosion.recommendations || [])
                  .slice(0, 4)
                  .map((r: string, i: number): [string, string] => [
                    `Recomendacion ${i + 1}`,
                    r,
                  ]),
              ]
            : [['Estado', erosionSource === 'offline' ? 'Servicio no disponible' : 'No cargado']],
        },
      ],
      `parcela-${parcel.name}-${today()}`
    )
      .then(() => toast.success('Ficha PDF descargada'))
      .catch((e) => {
        console.error(e);
        toast.error('No se pudo generar la ficha PDF');
      });
  };

  const buildParcelRows = (): Record<string, unknown>[] => [
      { seccion: 'Parcela', campo: 'Nombre', valor: parcel.name },
      { seccion: 'Parcela', campo: 'Cultivo', valor: crop?.name || parcel.crop_id },
      { seccion: 'Parcela', campo: 'Area_ha', valor: parcel.area_ha },
      { seccion: 'Parcela', campo: 'Suelo', valor: soil?.name || form.soil_type },
      { seccion: 'Parcela', campo: 'Riego', valor: method?.name || form.irrigation_method },
      { seccion: 'Parcela', campo: 'Siembra', valor: form.planting_date || '' },
      ...(weather
        ? ([
            { seccion: 'Clima', campo: 'Temperatura_C', valor: weather.temperature },
            { seccion: 'Clima', campo: 'Humedad_pct', valor: weather.humidity },
            { seccion: 'Clima', campo: 'Viento_kmh', valor: weather.windSpeed },
            { seccion: 'Clima', campo: 'Precipitacion_mm', valor: weather.precipitation },
          ] as Record<string, unknown>[])
        : []),
      ...(soilProps
        ? ([
            { seccion: 'Suelo', campo: 'Textura_USDA', valor: soilProps.texture?.label_es ?? '' },
            { seccion: 'Suelo', campo: 'pH', valor: soilProps.ph ?? '' },
            { seccion: 'Suelo', campo: 'Materia_organica_pct', valor: soilProps.organic_carbon_pct ?? '' },
            { seccion: 'Suelo', campo: 'Arena_pct', valor: soilProps.sand_pct ?? '' },
            { seccion: 'Suelo', campo: 'Arcilla_pct', valor: soilProps.clay_pct ?? '' },
          ] as Record<string, unknown>[])
        : []),
      ...(erosion
        ? ([
            { seccion: 'Erosion_RUSLE', campo: 'Perdida_t_ha_anio', valor: erosion.soil_loss_t_ha_yr },
            { seccion: 'Erosion_RUSLE', campo: 'Clasificacion', valor: erosion.classification },
            { seccion: 'Erosion_RUSLE', campo: 'Tolerable_t_ha_anio', valor: erosion.tolerable_t_ha_yr },
            { seccion: 'Erosion_RUSLE', campo: 'Factor_R', valor: erosion.factors.R },
            { seccion: 'Erosion_RUSLE', campo: 'Factor_K', valor: erosion.factors.K },
            { seccion: 'Erosion_RUSLE', campo: 'Factor_LS', valor: erosion.factors.LS },
            { seccion: 'Erosion_RUSLE', campo: 'Factor_C', valor: erosion.factors.C },
            { seccion: 'Erosion_RUSLE', campo: 'Factor_P', valor: erosion.factors.P },
          ] as Record<string, unknown>[])
        : []),
  ];

  const exportParcelCSV = () => {
    downloadCSV(buildParcelRows(), `parcela-${parcel.name}-${today()}`);
    toast.success('CSV descargado');
  };

  const exportParcelXLSX = () => {
    const rows = buildParcelRows();
    const secciones = [...new Set(rows.map((r) => String(r.seccion)))];
    downloadXLSX(
      secciones.map((s) => ({ name: s, rows: rows.filter((r) => r.seccion === s) })),
      `parcela-${parcel.name}-${today()}`
    )
      .then(() => toast.success('Excel descargado'))
      .catch((e) => {
        console.error(e);
        toast.error('No se pudo generar el Excel');
      });
  };

  const handleSave = async () => {
    try {
      await updateParcel(parcel.id, form);
      setEditing(false);
      toast.success('Parcela actualizada');
    } catch {
      toast.error('No se pudo guardar los cambios');
    }
  };

  const handleDelete = async () => {
    if (window.confirm('¿Estás seguro de eliminar esta parcela?')) {
      try {
        await deleteParcel(parcel.id);
        navigate('/parcels');
      } catch {
        // el store ya hizo rollback y mostró toast de error
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/parcels')} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg">
            <ArrowLeft className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              {crop?.emoji} {parcel.name}
            </h1>
            <p className="text-gray-600 dark:text-gray-400">{crop?.name} • {parcel.area_ha?.toFixed(2) || '—'} ha</p>
          </div>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <>
              <button onClick={() => setEditing(false)} className="btn-secondary flex items-center gap-2">
                <X className="w-4 h-4" /> Cancelar
              </button>
              <button onClick={handleSave} className="btn-primary flex items-center gap-2">
                <Save className="w-4 h-4" /> Guardar
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setEditing(true)} className="btn-secondary flex items-center gap-2">
                <Edit className="w-4 h-4" /> Editar
              </button>
              <button onClick={handleDelete} className="btn-secondary text-red-600 flex items-center gap-2">
                <Trash2 className="w-4 h-4" /> Eliminar
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-primary-500" /> Ubicación
            </h2>
            <MapView
              center={parcel.geometry ? [
                (parcel.geometry.coordinates[0][0][0] + parcel.geometry.coordinates[0][2][0]) / 2,
                (parcel.geometry.coordinates[0][0][1] + parcel.geometry.coordinates[0][2][1]) / 2,
              ] : [-66.9, 10.5]}
              zoom={12}
              height="350px"
              parcels={[parcel]}
            />
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Leaf className="w-5 h-5 text-green-500" /> Información de la Parcela
            </h2>
            {editing ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label">Nombre</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">Área (ha)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.area_ha}
                    onChange={(e) => setForm({ ...form, area_ha: parseFloat(e.target.value) })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label">Cultivo</label>
                  <select
                    value={form.crop_id}
                    onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
                    className="input-field"
                  >
                    {CROPS.map((c) => (
                      <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Tipo de Suelo</label>
                  <select
                    value={form.soil_type}
                    onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
                    className="input-field"
                  >
                    {SOIL_TYPES.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Método de Riego</label>
                  <select
                    value={form.irrigation_method}
                    onChange={(e) => setForm({ ...form, irrigation_method: e.target.value })}
                    className="input-field"
                  >
                    {METHODS.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Fecha de Siembra</label>
                  <input
                    type="date"
                    value={form.planting_date}
                    onChange={(e) => setForm({ ...form, planting_date: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Cultivo</p>
                  <p className="font-semibold text-lg">{crop?.emoji} {crop?.name || parcel.crop_id}</p>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Área</p>
                  <p className="font-semibold text-lg">{parcel.area_ha?.toFixed(2) || '—'} ha</p>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Tipo de Suelo</p>
                  <p className="font-semibold">{soil?.name || parcel.soil_type || '—'}</p>
                  {soil && <p className="text-xs text-gray-400">PC: {soil.fc}% • PMP: {soil.wp}%</p>}
                  {soilProps && (
                    <p className="text-xs text-gray-400" data-testid="soil-props">
                      USDA: {soilProps.texture.label_es}
                      {soilProps.ph != null && <> • pH {soilProps.ph}</>}
                      {soilProps.organic_carbon_pct != null && <> • MO {soilProps.organic_carbon_pct}%</>}
                    </p>
                  )}
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Método de Riego</p>
                  <p className="font-semibold">{method?.name || parcel.irrigation_method || '—'}</p>
                  {method && <p className="text-xs text-gray-400">Eficiencia: {method.efficiency}%</p>}
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Fecha de Siembra</p>
                  <p className="font-semibold">{form.planting_date || '—'}</p>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Días desde siembra</p>
                  <p className="font-semibold">{daysSincePlanting !== null ? `${daysSincePlanting} días` : '—'}</p>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Etapa de crecimiento</p>
                  <p className="font-semibold">{growthStage}</p>
                </div>
                <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <p className="text-gray-500 dark:text-gray-400">Coeficiente Kc (medio)</p>
                  <p className="font-semibold">{crop?.kc || '—'}</p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          {weather && (
            <div className="card">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Cloud className="w-5 h-5 text-blue-500" /> Clima en la Parcela
              </h2>
              <div className="text-center mb-4">
                <span className="text-6xl">{getWeatherIcon(weather.weatherCode, weather.isDay)}</span>
                <p className="text-3xl font-bold mt-2">{Math.round(weather.temperature)}°C</p>
                <p className="text-gray-500 dark:text-gray-400">{weather.weatherDescription}</p>
              </div>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Sensación</span>
                  <span className="font-semibold">{Math.round(weather.apparentTemperature)}°C</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Humedad</span>
                  <span className="font-semibold">{weather.humidity}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Viento</span>
                  <span className="font-semibold">{Math.round(weather.windSpeed)} km/h</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Lluvia</span>
                  <span className="font-semibold">{weather.precipitation} mm</span>
                </div>
              </div>
            </div>
          )}

          {erosion && (
            <div className="card" data-testid="erosion-card">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Mountain className="w-5 h-5 text-amber-600" /> Erosión del Suelo (RUSLE)
              </h2>
              <div className="text-center mb-3">
                <p className="text-3xl font-bold">
                  {erosion.soil_loss_t_ha_yr}{' '}
                  <span className="text-sm font-normal text-gray-500 dark:text-gray-400">t/ha/año</span>
                </p>
                <span
                  className={`mt-1 inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                    EROSION_COLORS[erosion.classification] || 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                  }`}
                >
                  {erosion.classification}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 text-center text-xs mb-3">
                {(['R', 'K', 'LS', 'C', 'P'] as const).map((f) => (
                  <div key={f} className="bg-gray-50 dark:bg-gray-900 rounded p-1">
                    <p className="font-bold text-gray-700 dark:text-gray-300">{f}</p>
                    <p className="text-gray-500 dark:text-gray-400">{erosion.factors[f]}</p>
                  </div>
                ))}
              </div>
              <p
                className={`text-xs mb-2 ${
                  erosion.soil_loss_t_ha_yr > erosion.tolerable_t_ha_yr
                    ? 'text-red-600 font-semibold'
                    : 'text-green-600'
                }`}
              >
                {erosion.soil_loss_t_ha_yr > erosion.tolerable_t_ha_yr
                  ? `Supera el umbral tolerable (${erosion.tolerable_t_ha_yr} t/ha/año)`
                  : `Dentro del umbral tolerable (${erosion.tolerable_t_ha_yr} t/ha/año)`}
              </p>
              <ul className="text-xs text-gray-600 dark:text-gray-400 space-y-1 list-disc list-inside">
                {erosion.recommendations.slice(0, 2).map((rec: string) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
              <span
                data-testid="erosion-source"
                className="mt-3 inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-medium"
              >
                Datos reales · lluvia · suelo · pendiente (SCIP-002)
              </span>
            </div>
          )}
          {!erosion && erosionSource === 'offline' && (
            <div className="card" data-testid="erosion-offline">
              <h2 className="text-lg font-semibold mb-2 flex items-center gap-2">
                <Mountain className="w-5 h-5 text-amber-600" /> Erosión del Suelo
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">Servicio de erosión no disponible</p>
            </div>
          )}
          {!erosion && erosionSource === null && (
            <div className="card" data-testid="erosion-loading">
              <h2 className="text-lg font-semibold mb-2 flex items-center gap-2">
                <Mountain className="w-5 h-5 text-amber-600" /> Erosión del Suelo
              </h2>
              <div className="animate-pulse text-sm text-gray-400">Calculando RUSLE…</div>
            </div>
          )}

          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Droplets className="w-5 h-5 text-water-500" /> Acciones Rápidas
            </h2>
            <div className="space-y-2">
              <button
                data-testid="export-pdf"
                onClick={exportParcelPDF}
                className="block w-full btn-primary text-center py-2"
              >
                <Download className="w-4 h-4 inline mr-2" />
                Descargar Ficha (PDF)
              </button>
              <button
                data-testid="export-csv-detail"
                onClick={exportParcelCSV}
                className="block w-full btn-secondary text-center py-2"
              >
                <Download className="w-4 h-4 inline mr-2" />
                Exportar Datos (CSV)
              </button>
              <button
                data-testid="export-xlsx-detail"
                onClick={exportParcelXLSX}
                className="block w-full btn-secondary text-center py-2"
              >
                <Download className="w-4 h-4 inline mr-2" />
                Exportar Datos (Excel)
              </button>
              <Link
                to={`/irrigation?parcel=${parcel.id}`}
                className="block w-full btn-water text-center py-2"
              >
                💧 Calculadora de Riego
              </Link>
              <Link
                to={`/crop-health?parcel=${parcel.id}`}
                className="block w-full btn-secondary text-center py-2"
              >
                🌿 Salud del Cultivo
              </Link>
              <Link
                to={`/alerts?parcel=${parcel.id}`}
                className="block w-full btn-secondary text-center py-2"
              >
                🔔 Ver Alertas
              </Link>
            </div>
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-500" /> Resumen Hídrico
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Capacidad de campo</span>
                <span className="font-semibold">{soil?.fc || '—'}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Punto de marchitez</span>
                <span className="font-semibold">{soil?.wp || '—'}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Agua utilizable</span>
                <span className="font-semibold">{soil ? soil.fc - soil.wp : '—'}%</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500 dark:text-gray-400">Eficiencia riego</span>
                <span className="font-semibold">{method?.efficiency || '—'}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
