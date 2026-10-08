import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useQuery } from '@tanstack/react-query';
import {
  Droplets,
  Map,
  Cloud,
  AlertTriangle,
  TrendingUp,
  Thermometer,
  Wind,
  Eye,
  RefreshCw,
  Download,
} from 'lucide-react';
import { useParcelStore } from '@/stores/parcelStore';
import { useAlertStore } from '@/stores/alertStore';
import { weatherAPI, getWeatherIcon, CurrentWeather, DailyForecast } from '@/services/weather';
import { resolveLocation } from '@/lib/parcelLocation';
import { downloadFullReport } from '@/lib/fullReport';

export default function DashboardPage() {
  const { parcels, fetchParcels, isLoading: parcelsLoading } = useParcelStore();
  const { alerts, refreshAlerts } = useAlertStore();
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    fetchParcels();
    refreshAlerts();
  }, [fetchParcels, refreshAlerts]);

  // Caché del cliente: se ejecuta tras cargar parcelas (para resolver la
  // ubicación) y se re-ejecuta solo si cambia el conjunto de parcelas.
  const parcelsKey = parcels.map((p) => p.id).join(',');
  const weatherQuery = useQuery({
    queryKey: ['dashboard-weather', parcelsKey],
    enabled: !parcelsLoading,
    queryFn: async () => {
      const { lat, lon, label } = await resolveLocation(
        useParcelStore.getState().parcels
      );
      const [cur, fc] = await Promise.all([
        weatherAPI.getCurrent(lat, lon),
        weatherAPI.getForecast(lat, lon, 7),
      ]);
      return { cur, fc, label };
    },
    staleTime: 60_000,
  });
  const weather = weatherQuery.data?.cur ?? null;
  const forecast = weatherQuery.data?.fc ?? [];
  const loadingWeather = weatherQuery.isPending;
  const locationLabel = weatherQuery.data?.label ?? '';

  const handleFullReport = async () => {
    if (reporting) return;
    setReporting(true);
    const tid = toast.loading('Preparando su informe completo… (reúne todos los servicios)');
    try {
      const n = await downloadFullReport();
      toast.success(`Informe descargado: ${n} secciones con gráficas`, { id: tid });
    } catch (e) {
      console.error('[fullReport]', e);
      toast.error(
        e instanceof Error && e.message ? e.message : 'No hay datos suficientes para el informe',
        { id: tid }
      );
    } finally {
      setReporting(false);
    }
  };

  const totalArea = parcels.reduce((sum, p) => sum + (p.area_ha || 0), 0);
  const activeAlerts = alerts.filter((a) => a.severity === 'critical').length;
  const rainToday = forecast.length > 0 ? forecast[0].precipitation : 0;

  const statCards = [
    { label: 'Mis Parcelas', value: parcels.length, icon: Map, color: 'bg-primary-500', link: '/parcels' },
    { label: 'Área Total', value: `${totalArea.toFixed(1)} ha`, icon: TrendingUp, color: 'bg-water-500', link: '/parcels' },
    { label: 'Alertas Activas', value: activeAlerts, icon: AlertTriangle, color: 'bg-red-500', link: '/alerts' },
    { label: 'Lluvia Hoy', value: `${rainToday} mm`, icon: Droplets, color: 'bg-cyan-500', link: '/weather' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Resumen de tu actividad agrícola{locationLabel && <> • 📍 {locationLabel}</>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            data-testid="export-full-report"
            onClick={handleFullReport}
            disabled={reporting}
            className="btn-primary flex items-center gap-2 text-sm disabled:opacity-60"
          >
            <Download className={`w-4 h-4 ${reporting ? 'animate-pulse' : ''}`} />
            Informe completo (PDF)
          </button>
          <button
            onClick={() => weatherQuery.refetch()}
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loadingWeather ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <Link key={card.label} to={card.link} className="stat-card hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{card.label}</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">{card.value}</p>
              </div>
              <div className={`${card.color} p-3 rounded-xl`}>
                <card.icon className="w-6 h-6 text-white" />
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Mapa de Parcelas</h2>
            <Link to="/parcels" className="text-sm text-primary-600 hover:text-primary-700 dark:hover:text-primary-300 dark:text-primary-300">
              Ver todas →
            </Link>
          </div>
          <div className="h-80">
            <Link to="/parcels" className="block h-full bg-gradient-to-br from-green-50 to-blue-50 dark:from-green-950 dark:to-blue-950 rounded-xl flex items-center justify-center hover:from-green-100 hover:to-blue-100 transition-colors">
              <div className="text-center">
                <Map className="w-16 h-16 text-primary-400 mx-auto" />
                <p className="text-gray-600 dark:text-gray-400 mt-3 font-medium">Mapa interactivo de parcelas</p>
                <p className="text-sm text-gray-400 mt-1">{parcels.length} parcela(s) registrada(s)</p>
                <span className="btn-primary mt-4 inline-block">Abrir Mapa</span>
              </div>
            </Link>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Clima Actual</h2>
              <button
                onClick={() => weatherQuery.refetch()}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
              >
                <RefreshCw className={`w-4 h-4 text-gray-400 ${loadingWeather ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {weather ? (
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <span className="text-5xl">{getWeatherIcon(weather.weatherCode, weather.isDay)}</span>
                  <div>
                    <p className="text-3xl font-bold">{Math.round(weather.temperature)}°C</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{weather.weatherDescription}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Thermometer className="w-5 h-5 text-orange-500" />
                      <span className="text-gray-600 dark:text-gray-400">Sensación</span>
                    </div>
                    <span className="font-semibold">{Math.round(weather.apparentTemperature)}°C</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Droplets className="w-5 h-5 text-blue-500" />
                      <span className="text-gray-600 dark:text-gray-400">Humedad</span>
                    </div>
                    <span className="font-semibold">{weather.humidity}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Wind className="w-5 h-5 text-gray-500 dark:text-gray-400" />
                      <span className="text-gray-600 dark:text-gray-400">Viento</span>
                    </div>
                    <span className="font-semibold">{Math.round(weather.windSpeed)} km/h</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Cloud className="w-5 h-5 text-gray-400" />
                      <span className="text-gray-600 dark:text-gray-400">Lluvia</span>
                    </div>
                    <span className="font-semibold">{weather.precipitation} mm</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-6">
                <div className="animate-spin w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full mx-auto" />
                <p className="text-sm text-gray-400 mt-2">Cargando...</p>
              </div>
            )}
            <Link to="/weather" className="btn-secondary w-full mt-4 text-center">
              Ver Pronóstico
            </Link>
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">Alertas Recientes</h2>
            {alerts.length > 0 ? (
              <div className="space-y-2">
                {alerts.slice(0, 3).map((alert) => (
                  <div key={alert.id} className="flex items-start gap-3 p-2 bg-gray-50 dark:bg-gray-900 rounded-lg">
                    <AlertTriangle
                      className={`w-4 h-4 mt-0.5 ${
                        alert.severity === 'critical'
                          ? 'text-red-500'
                          : alert.severity === 'warning'
                          ? 'text-yellow-500'
                          : 'text-blue-500'
                      }`}
                    />
                    <div>
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{alert.title}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{alert.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">No hay alertas</p>
            )}
            <Link to="/alerts" className="btn-secondary w-full mt-4 text-center">
              Ver Todas
            </Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Accesos Rápidos</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Link
            to="/irrigation"
            className="p-4 bg-water-50 dark:bg-water-900/30 rounded-xl hover:bg-water-100 dark:hover:bg-water-900/40 dark:bg-water-900/40 transition-colors text-center"
          >
            <Droplets className="w-8 h-8 text-water-600 mx-auto" />
            <p className="text-sm font-medium text-water-700 dark:text-water-300 mt-2">Calculadora de Riego</p>
          </Link>
          <Link
            to="/weather"
            className="p-4 bg-blue-50 dark:bg-blue-900/30 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-900/40 dark:bg-blue-900/40 transition-colors text-center"
          >
            <Cloud className="w-8 h-8 text-blue-600 mx-auto" />
            <p className="text-sm font-medium text-blue-700 dark:text-blue-300 mt-2">Pronósticos</p>
          </Link>
          <Link
            to="/parcels"
            className="p-4 bg-primary-50 dark:bg-primary-900/30 rounded-xl hover:bg-primary-100 dark:hover:bg-primary-900/40 dark:bg-primary-900/40 transition-colors text-center"
          >
            <Map className="w-8 h-8 text-primary-600 mx-auto" />
            <p className="text-sm font-medium text-primary-700 dark:text-primary-300 mt-2">Mis Parcelas</p>
          </Link>
          <Link
            to="/alerts"
            className="p-4 bg-red-50 dark:bg-red-900/30 rounded-xl hover:bg-red-100 dark:hover:bg-red-900/40 dark:bg-red-900/40 transition-colors text-center"
          >
            <Eye className="w-8 h-8 text-red-600 mx-auto" />
            <p className="text-sm font-medium text-red-700 dark:text-red-300 mt-2">Ver Alertas</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
