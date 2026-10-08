import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/authStore';
import { useParcelStore } from '@/stores/parcelStore';
import { useAlertStore } from '@/stores/alertStore';
import { authAPI } from '@/services/api';
import { downloadBlob } from '@/lib/exporters';
import {
  User,
  Map,
  Droplets,
  Calendar,
  Shield,
  Edit,
  Mail,
  Phone,
  Activity,
  Download,
} from 'lucide-react';

export default function ProfilePage() {
  const { user } = useAuthStore();
  const { parcels, fetchParcels } = useParcelStore();
  const { alerts } = useAlertStore();
  const [settings, setSettings] = useState<any>({});
  const [calcCount, setCalcCount] = useState(0);
  const [exporting, setExporting] = useState(false);

  const handleExportData = async () => {
    setExporting(true);
    try {
      const res = await authAPI.exportData();
      downloadBlob(
        JSON.stringify(res.data, null, 2),
        `agriplatform-datos-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json'
      );
      toast.success('Datos descargados');
    } catch (e) {
      console.error(e);
      toast.error('No se pudieron descargar los datos');
    } finally {
      setExporting(false);
    }
  };

  useEffect(() => {
    fetchParcels();
    try {
      const s = JSON.parse(localStorage.getItem('userSettings') || '{}');
      setSettings(s);
      const c = parseInt(localStorage.getItem('calcCount') || '0', 10);
      setCalcCount(c);
    } catch {}
  }, [fetchParcels]);

  const totalArea = parcels.reduce((sum, p) => sum + (p.area_ha || 0), 0);
  const criticalAlerts = alerts.filter((a) => a.severity === 'critical').length;

  const stats = [
    { label: 'Parcelas', value: parcels.length, icon: Map, color: 'bg-primary-500' },
    { label: 'Área Total (ha)', value: totalArea.toFixed(1), icon: Activity, color: 'bg-water-500' },
    { label: 'Cálculos FAO-56', value: calcCount, icon: Droplets, color: 'bg-cyan-500' },
    { label: 'Alertas Críticas', value: criticalAlerts, icon: Calendar, color: 'bg-red-500' },
  ];

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'farmer': return 'Agricultor';
      case 'government': return 'Gobierno';
      case 'admin': return 'Administrador';
      case 'researcher': return 'Investigador';
      default: return role || 'Usuario';
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Mi Perfil</h1>
          <p className="text-gray-600 dark:text-gray-400">Información de tu cuenta</p>
        </div>
        <Link to="/settings" className="btn-secondary flex items-center gap-2">
          <Edit className="w-4 h-4" />
          Editar Perfil
        </Link>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-4 md:gap-6">
          <div className="w-16 h-16 sm:w-24 sm:h-24 shrink-0 bg-primary-100 dark:bg-primary-900/40 rounded-full flex items-center justify-center">
            <span className="text-3xl font-bold text-primary-600">
              {getInitials(settings.fullName || user?.full_name)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl sm:text-2xl font-bold truncate">
              {settings.fullName || user?.full_name || 'Usuario'}
            </h2>
            <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mt-1 min-w-0">
              <Mail className="w-4 h-4 shrink-0" />
              <span className="truncate">{settings.email || user?.email}</span>
            </div>
            {settings.phone && (
              <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 mt-1">
                <Phone className="w-4 h-4" />
                {settings.phone}
              </div>
            )}
            <span className="inline-flex items-center gap-1 mt-2 px-3 py-1 rounded-full text-sm font-medium bg-primary-100 dark:bg-primary-900/40 text-primary-800 dark:text-primary-200">
              <Shield className="w-4 h-4" />
              {getRoleLabel(user?.role)}
            </span>
          </div>
          <div className="w-full sm:w-auto text-left sm:text-right text-sm text-gray-500 dark:text-gray-400">
            <p>Miembro desde</p>
            <p className="font-medium text-gray-700 dark:text-gray-300">{new Date().toLocaleDateString('es', { month: 'long', year: 'numeric' })}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card text-center">
            <div className={`${stat.color} w-12 h-12 rounded-xl flex items-center justify-center mx-auto`}>
              <stat.icon className="w-6 h-6 text-white" />
            </div>
            <p className="text-2xl font-bold mt-3">{stat.value}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Cultivos Registrados</h3>
          {parcels.length > 0 ? (
            <div className="space-y-2">
              {parcels.slice(0, 5).map((p) => (
                <Link
                  key={p.id}
                  to={`/parcels/${p.id}`}
                  className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Map className="w-4 h-4 text-primary-500" />
                    <div>
                      <p className="font-medium text-sm">{p.name}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">{p.crop_id} • {p.area_ha?.toFixed(1)} ha</p>
                    </div>
                  </div>
                  <span className="text-xs text-gray-400">Ver →</span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <Map className="w-12 h-12 text-gray-300 mx-auto" />
              <p className="text-gray-500 dark:text-gray-400 mt-2">Sin parcelas registradas</p>
              <Link to="/parcels" className="btn-primary mt-3 inline-block text-sm">
                Crear Parcela
              </Link>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">Preferencias</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <span className="text-gray-600 dark:text-gray-400">Idioma</span>
              <span className="font-medium">
                {settings.language === 'en' ? 'English' : settings.language === 'pt' ? 'Português' : 'Español'}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <span className="text-gray-600 dark:text-gray-400">Unidades</span>
              <span className="font-medium">
                {settings.units === 'imperial' ? 'Imperial' : 'Métrico'}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <span className="text-gray-600 dark:text-gray-400">Alertas de riego</span>
              <span className={`font-medium ${settings.notifications?.irrigation !== false ? 'text-green-600' : 'text-gray-400'}`}>
                {settings.notifications?.irrigation !== false ? 'Activadas' : 'Desactivadas'}
              </span>
            </div>
            <div className="flex justify-between items-center p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
              <span className="text-gray-600 dark:text-gray-400">Alertas de helada</span>
              <span className={`font-medium ${settings.notifications?.frost !== false ? 'text-green-600' : 'text-gray-400'}`}>
                {settings.notifications?.frost !== false ? 'Activadas' : 'Desactivadas'}
              </span>
            </div>
            <Link to="/settings" className="block text-center btn-secondary mt-4">
              Editar Preferencias
            </Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-semibold flex items-center gap-2">
              <Download className="w-4 h-4 text-primary-600" />
              Mis datos
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Descarga un JSON con tu cuenta, parcelas, tarjetas (solo últimos 4 dígitos) y
              pagos.{' '}
              <Link to="/privacy" className="text-primary-600 hover:text-primary-700 dark:text-primary-300">
                Política de privacidad
              </Link>
            </p>
          </div>
          <button
            onClick={handleExportData}
            disabled={exporting}
            data-testid="export-my-data"
            className="btn-secondary flex items-center gap-2 text-sm"
          >
            <Download className="w-4 h-4" />
            {exporting ? 'Generando…' : 'Descargar mis datos (JSON)'}
          </button>
        </div>
      </div>
    </div>
  );
}
