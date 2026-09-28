import { useState, useEffect, useCallback } from 'react';
import {
  Cloud,
  Thermometer,
  Droplets,
  Wind,
  Sun,
  Search,
  MapPin,
  Gauge,
  Eye,
  AlertTriangle,
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import {
  weatherAPI,
  getWeatherIcon,
  CurrentWeather,
  DailyForecast,
  GeocodingResult,
} from '@/services/weather';
import { useParcelStore } from '@/stores/parcelStore';
import { resolveLocation } from '@/lib/parcelLocation';

export default function WeatherPage() {
  const { parcels } = useParcelStore();
  const [selectedParcel, setSelectedParcel] = useState<string>('');
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodingResult[]>([]);
  const [current, setCurrent] = useState<CurrentWeather | null>(null);
  const [forecast, setForecast] = useState<DailyForecast[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locationName, setLocationName] = useState('');
  const [coords, setCoords] = useState({ lat: 4.71, lon: -74.07 }); // Bogotá default

  const loadWeather = useCallback(async (lat: number, lon: number, name: string) => {
    setLoading(true);
    setError('');
    try {
      const [cur, fc] = await Promise.all([
        weatherAPI.getCurrent(lat, lon),
        weatherAPI.getForecast(lat, lon, 7),
      ]);
      setCurrent(cur);
      setForecast(fc);
      setLocationName(name);
      setCoords({ lat, lon });
    } catch (e) {
      setError('No se pudo cargar el clima. Verifica tu conexión.');
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Parcela con geometría → ubicación real del navegador → Bogotá
    resolveLocation(useParcelStore.getState().parcels).then(({ lat, lon, label }) => {
      loadWeather(lat, lon, label === 'Bogotá (default)' ? 'Bogotá, Colombia' : label);
    });
  }, [loadWeather]);

  useEffect(() => {
    if (selectedParcel) {
      const parcel = parcels.find((p) => p.id === selectedParcel);
      if (parcel?.geometry) {
        const coords = parcel.geometry.coordinates[0];
        const lon = (coords[0][0] + coords[2][0]) / 2;
        const lat = (coords[0][1] + coords[2][1]) / 2;
        loadWeather(lat, lon, parcel.name);
      }
    }
  }, [selectedParcel, parcels, loadWeather]);

  const searchCity = async () => {
    if (cityQuery.length < 2) return;
    try {
      const results = await weatherAPI.searchCity(cityQuery);
      setCityResults(results);
    } catch (e) {
      console.error(e);
    }
  };

  const selectCity = (city: GeocodingResult) => {
    const name = `${city.name}${city.admin1 ? ', ' + city.admin1 : ''}${city.country ? ', ' + city.country : ''}`;
    loadWeather(city.latitude, city.longitude, name);
    setCityResults([]);
    setCityQuery('');
    setSelectedParcel('');
  };

  const avgTemp = forecast.length > 0
    ? Math.round(forecast.reduce((s, d) => s + d.tempMax, 0) / forecast.length)
    : 0;
  const totalRain = forecast.reduce((s, d) => s + d.precipitation, 0);
  const avgHumidity = forecast.length > 0
    ? Math.round(forecast.reduce((s, d) => s + d.humidity, 0) / forecast.length)
    : 0;
  const maxWind = forecast.length > 0
    ? Math.round(Math.max(...forecast.map((d) => d.windSpeed)))
    : 0;
  const maxUv = forecast.length > 0
    ? Math.round(Math.max(...forecast.map((d) => d.uvIndex)))
    : 0;

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Pronósticos del Clima</h1>
          <p className="text-gray-600 dark:text-gray-400">Datos en tiempo real de Open-Meteo</p>
        </div>
        <div className="card text-center py-16">
          <div className="animate-spin w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full mx-auto" />
          <p className="text-gray-500 dark:text-gray-400 mt-4">Cargando datos climáticos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Pronósticos del Clima</h1>
          <p className="text-gray-600 dark:text-gray-400 flex items-center gap-1">
            <MapPin className="w-4 h-4" />
            {locationName}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchCity()}
              placeholder="Buscar ciudad..."
              className="input-field pl-9 w-48"
            />
            {cityResults.length > 0 && (
              <div className="absolute top-full left-0 mt-1 w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto">
                {cityResults.map((city) => (
                  <button
                    key={city.id}
                    onClick={() => selectCity(city)}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 text-sm"
                  >
                    {city.name}
                    {city.admin1 && <span className="text-gray-400">, {city.admin1}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
          <select
            value={selectedParcel}
            onChange={(e) => setSelectedParcel(e.target.value)}
            className="input-field w-auto"
          >
            <option value="">📍 Mis parcelas</option>
            {parcels.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="card border-l-4 border-l-red-500 bg-red-50 dark:bg-red-900/30 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500" />
          <p className="text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      {current && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card bg-gradient-to-br from-orange-500 to-red-500 text-white">
            <div className="flex items-center justify-between">
              <Thermometer className="w-8 h-8 opacity-80" />
              <span className="text-4xl">{getWeatherIcon(current.weatherCode, current.isDay)}</span>
            </div>
            <p className="text-sm opacity-80 mt-2">Temperatura</p>
            <p className="text-3xl font-bold">{Math.round(current.temperature)}°C</p>
            <p className="text-sm opacity-80">Sensación: {Math.round(current.apparentTemperature)}°C</p>
          </div>
          <div className="card bg-gradient-to-br from-blue-500 to-cyan-500 text-white">
            <Droplets className="w-8 h-8 opacity-80" />
            <p className="text-sm opacity-80 mt-2">Humedad</p>
            <p className="text-3xl font-bold">{current.humidity}%</p>
            <p className="text-sm opacity-80">Precipitación: {current.precipitation} mm</p>
          </div>
          <div className="card bg-gradient-to-br from-gray-500 to-gray-600 text-white">
            <Wind className="w-8 h-8 opacity-80" />
            <p className="text-sm opacity-80 mt-2">Viento</p>
            <p className="text-3xl font-bold">{Math.round(current.windSpeed)} km/h</p>
            <p className="text-sm opacity-80">Nubosidad: {current.cloudCover}%</p>
          </div>
          <div className="card bg-gradient-to-br from-purple-500 to-indigo-500 text-white">
            <Gauge className="w-8 h-8 opacity-80" />
            <p className="text-sm opacity-80 mt-2">Presión</p>
            <p className="text-3xl font-bold">{Math.round(current.pressure)}</p>
            <p className="text-sm opacity-80">hPa</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Temp. promedio (7d)</p>
          <p className="text-2xl font-bold">{avgTemp}°C</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Lluvia total (7d)</p>
          <p className="text-2xl font-bold text-blue-600">{totalRain.toFixed(1)} mm</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">Humedad promedio</p>
          <p className="text-2xl font-bold text-cyan-600">{avgHumidity}%</p>
        </div>
        <div className="stat-card">
          <p className="text-sm text-gray-500 dark:text-gray-400">UV Máximo</p>
          <p className={`text-2xl font-bold ${maxUv >= 8 ? 'text-red-600' : maxUv >= 6 ? 'text-orange-500' : 'text-green-600'}`}>
            {maxUv}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Thermometer className="w-5 h-5 text-red-500" />
            Temperatura 7 días
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecast}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'short' })} />
                <YAxis domain={['dataMin - 3', 'dataMax + 3']} />
                <Tooltip
                  labelFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                />
                <Line type="monotone" dataKey="tempMax" stroke="#ef4444" strokeWidth={2} name="Máx °C" />
                <Line type="monotone" dataKey="tempMin" stroke="#3b82f6" strokeWidth={2} name="Mín °C" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4 flex items-center gap-2">
            <Cloud className="w-5 h-5 text-blue-500" />
            Precipitación 7 días
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecast}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'short' })} />
                <YAxis />
                <Tooltip
                  labelFormatter={(d) => new Date(d).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                />
                <Bar dataKey="precipitation" fill="#3b82f6" name="Lluvia (mm)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Sun className="w-5 h-5 text-yellow-500" />
          Pronóstico diario
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {forecast.map((day) => (
            <div key={day.date} className="text-center p-4 bg-gray-50 dark:bg-gray-900 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                {new Date(day.date).toLocaleDateString('es', { weekday: 'short' })}
              </p>
              <p className="text-xs text-gray-400">
                {new Date(day.date).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
              </p>
              <span className="text-3xl block my-2">{getWeatherIcon(day.weatherCode)}</span>
              <p className="text-lg font-bold">{Math.round(day.tempMax)}°</p>
              <p className="text-xs text-gray-400">{Math.round(day.tempMin)}°</p>
              <div className="flex items-center justify-center gap-1 text-xs text-blue-500 mt-2">
                <Droplets className="w-3 h-3" />
                {day.precipitation}mm
              </div>
              <div className="flex items-center justify-center gap-1 text-xs text-gray-400">
                <Wind className="w-3 h-3" />
                {Math.round(day.windSpeed)}km/h
              </div>
              <div className="flex items-center justify-center gap-1 text-xs text-purple-500">
                <Sun className="w-3 h-3" />
                UV {Math.round(day.uvIndex)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 className="font-semibold mb-4 flex items-center gap-2">
          <Eye className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          Detalles del clima actual
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
            <p className="text-gray-500 dark:text-gray-400">Condición</p>
            <p className="font-semibold">{current?.weatherDescription}</p>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
            <p className="text-gray-500 dark:text-gray-400">Sensación térmica</p>
            <p className="font-semibold">{Math.round(current?.apparentTemperature || 0)}°C</p>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
            <p className="text-gray-500 dark:text-gray-400">Nubosidad</p>
            <p className="font-semibold">{current?.cloudCover}%</p>
          </div>
          <div className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
            <p className="text-gray-500 dark:text-gray-400">Presión atmosférica</p>
            <p className="font-semibold">{Math.round(current?.pressure || 0)} hPa</p>
          </div>
        </div>
      </div>
    </div>
  );
}
