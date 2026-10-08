import { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  X,
  RefreshCw,
  Thermometer,
  Droplets,
  Wind,
  Sun,
  CloudRain,
  Snowflake,
  Download,
} from 'lucide-react';
import { useAlertStore } from '@/stores/alertStore';
import { useParcelStore } from '@/stores/parcelStore';
import { downloadCSV, downloadXLSX, today } from '@/lib/exporters';

export default function AlertsPage() {
  const {
    alerts,
    dismissAlert,
    markAsRead,
    clearAll,
    refreshAlerts,
    isRefreshing: loading,
    locationLabel,
    lastUpdated,
  } = useAlertStore();
  const { fetchParcels } = useParcelStore();
  const [filter, setFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');
  const lastUpdate = lastUpdated ?? new Date();

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  useEffect(() => {
    refreshAlerts();
  }, [refreshAlerts]);

  const filteredAlerts = filter === 'all' ? alerts : alerts.filter((a) => a.severity === filter);

  const alertRows = () =>
    alerts.map((a) => ({
      id: a.id,
      tipo: a.type,
      severidad: a.severity,
      titulo: a.title,
      mensaje: a.message,
      parcela: a.parcel_id || '',
      timestamp: a.timestamp,
      requiere_accion: a.action_required ? 'si' : 'no',
      recomendacion: a.recommendation,
    }));

  const exportAlertsCSV = () => {
    if (!alerts.length) return;
    downloadCSV(alertRows(), `alertas-${today()}`);
  };

  const exportAlertsXLSX = () => {
    if (!alerts.length) return;
    void downloadXLSX(
      [
        { name: 'Alertas', rows: alertRows() },
        {
          name: 'Resumen',
          rows: ['critical', 'warning', 'info'].map((sev) => ({
            severidad: sev,
            cantidad: alerts.filter((a) => a.severity === sev).length,
          })),
        },
      ],
      `alertas-${today()}`
    ).catch((e) => console.error(e));
  };

  const getSeverityIcon = (type: string) => {
    if (type.includes('heat')) return <Thermometer className="w-5 h-5" />;
    if (type.includes('frost')) return <Snowflake className="w-5 h-5" />;
    if (type.includes('wind')) return <Wind className="w-5 h-5" />;
    if (type.includes('rain')) return <CloudRain className="w-5 h-5" />;
    if (type.includes('uv')) return <Sun className="w-5 h-5" />;
    if (type.includes('humidity')) return <Droplets className="w-5 h-5" />;
    return <AlertTriangle className="w-5 h-5" />;
  };

  const counts = {
    all: alerts.length,
    critical: alerts.filter((a) => a.severity === 'critical').length,
    warning: alerts.filter((a) => a.severity === 'warning').length,
    info: alerts.filter((a) => a.severity === 'info').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Alertas</h1>
          <p className="text-gray-600 dark:text-gray-400">
            {locationLabel && <>📍 {locationLabel} • </>}
            Monitoreo en tiempo real • Última actualización: {lastUpdate.toLocaleTimeString('es')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={refreshAlerts} disabled={loading} className="btn-secondary flex items-center gap-2">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Verificar
          </button>
          {alerts.length > 0 && (
            <button
              data-testid="export-alerts-csv"
              onClick={exportAlertsCSV}
              className="btn-secondary flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              CSV
            </button>
          )}
          {alerts.length > 0 && (
            <button
              data-testid="export-alerts-xlsx"
              onClick={exportAlertsXLSX}
              className="btn-secondary flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Excel
            </button>
          )}
          {alerts.length > 0 && (
            <button onClick={clearAll} className="btn-secondary text-red-600">
              Limpiar todo
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(['all', 'critical', 'warning', 'info'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`p-3 rounded-xl text-center transition-colors ${
              filter === f
                ? f === 'critical'
                  ? 'bg-red-100 dark:bg-red-900/40 border-2 border-red-300'
                  : f === 'warning'
                  ? 'bg-yellow-100 dark:bg-yellow-900/40 border-2 border-yellow-300'
                  : f === 'info'
                  ? 'bg-blue-100 dark:bg-blue-900/40 border-2 border-blue-300'
                  : 'bg-primary-100 dark:bg-primary-900/40 border-2 border-primary-300'
                : 'bg-gray-50 dark:bg-gray-900 border-2 border-transparent hover:bg-gray-100 dark:hover:bg-gray-700'
            }`}
          >
            <p className="text-2xl font-bold">{counts[f]}</p>
            <p className="text-xs text-gray-600 dark:text-gray-400">
              {f === 'all' ? 'Todas' : f === 'critical' ? 'Críticas' : f === 'warning' ? 'Advertencias' : 'Info'}
            </p>
          </button>
        ))}
      </div>

      {loading && alerts.length === 0 ? (
        <div className="card text-center py-12">
          <div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mx-auto" />
          <p className="text-gray-500 dark:text-gray-400 mt-4">Verificando condiciones...</p>
        </div>
      ) : filteredAlerts.length === 0 ? (
        <div className="card text-center py-12">
          <Bell className="w-16 h-16 text-gray-300 mx-auto" />
          <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mt-4">No hay alertas</h3>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Todo está funcionando correctamente</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAlerts.map((alert) => (
            <div
              key={alert.id}
              className={`card border-l-4 transition-all ${
                alert.severity === 'critical'
                  ? 'border-l-red-500 bg-red-50 dark:bg-red-900/30/50'
                  : alert.severity === 'warning'
                  ? 'border-l-yellow-500 bg-yellow-50 dark:bg-yellow-900/30/50'
                  : 'border-l-blue-500 bg-blue-50 dark:bg-blue-900/30/50'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 ${
                      alert.severity === 'critical'
                        ? 'text-red-500'
                        : alert.severity === 'warning'
                        ? 'text-yellow-500'
                        : 'text-blue-500'
                    }`}
                  >
                    {getSeverityIcon(alert.type)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">{alert.title}</h3>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          alert.severity === 'critical'
                            ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                            : alert.severity === 'warning'
                            ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-700 dark:text-yellow-300'
                            : 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {alert.severity === 'critical' ? 'Crítico' : alert.severity === 'warning' ? 'Advertencia' : 'Info'}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{alert.message}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 italic flex items-start gap-1">
                      <span>💡</span>
                      <span>{alert.recommendation}</span>
                    </p>
                    <p className="text-xs text-gray-400 mt-2">
                      {new Date(alert.timestamp).toLocaleString('es')}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => markAsRead(alert.id)}
                    className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                    title="Marcar como leída"
                  >
                    <Check className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  </button>
                  <button
                    onClick={() => dismissAlert(alert.id)}
                    className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/40 dark:bg-red-900/30 rounded-lg"
                    title="Descartar"
                  >
                    <X className="w-4 h-4 text-red-500" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
