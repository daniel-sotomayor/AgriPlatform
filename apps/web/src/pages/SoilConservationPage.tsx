import { useEffect, useState } from 'react';
import { Mountain, ListChecks, ShieldCheck, AlertTriangle, Loader2 } from 'lucide-react';
import { useParcelStore } from '@/stores/parcelStore';
import { erosionAPI } from '@/services/api';

const EROSION_COLORS: Record<string, string> = {
  Leve: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  Moderada: 'bg-amber-100 text-amber-700',
  Severa: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  Extrema: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
};

const CLASS_COLORS: Record<string, string> = {
  I: 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-200',
  II: 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300',
  III: 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200',
  IV: 'bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300',
  V: 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-200',
  VI: 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300',
  VII: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-200',
  VIII: 'bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-100',
};

const SUBCLASS_NAMES: Record<string, string> = {
  e: 'e — erosión',
  s: 's — suelo',
  c: 'c — clima',
};

export default function SoilConservationPage() {
  const { parcels, fetchParcels } = useParcelStore();
  const [selected, setSelected] = useState('');
  const [cap, setCap] = useState<any>(null);
  const [rusle, setRusle] = useState<any>(null);
  const [source, setSource] = useState<'real' | 'offline' | null>(null);

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  useEffect(() => {
    let cancelled = false;
    const parcel = parcels.find((p) => p.id === selected) || parcels[0];
    if (!parcel) return;
    setCap(null);
    setRusle(null);
    setSource(null);
    const ring = parcel.geometry?.coordinates?.[0];
    if (!ring || ring.length < 4) {
      setSource('offline');
      return;
    }
    const lon = (ring[0][0] + ring[2][0]) / 2;
    const lat = (ring[0][1] + ring[2][1]) / 2;
    Promise.allSettled([
      erosionAPI.getCapability(lat, lon, parcel.crop_id, parcel.soil_type),
      erosionAPI.getRusle(lat, lon, parcel.crop_id, parcel.soil_type),
    ]).then(([c, r]) => {
      if (cancelled) return;
      const ok = [c, r].filter((x) => x.status === 'fulfilled').length;
      if (ok === 0) {
        setSource('offline');
        return;
      }
      if (c.status === 'fulfilled') setCap(c.value.data);
      if (r.status === 'fulfilled') setRusle(r.value.data);
      setSource(ok === 2 ? 'real' : 'offline');
    });
    return () => {
      cancelled = true;
    };
  }, [parcels, selected]);

  const parcel = parcels.find((p) => p.id === selected) || parcels[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Conservación de Suelos</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Capacidad de uso de la tierra, medidas de conservación y pérdida de suelo
          </p>
        </div>
        {parcels.length > 0 && (
          <select
            data-testid="soilcap-parcel-select"
            value={selected || parcels[0]?.id || ''}
            onChange={(e) => setSelected(e.target.value)}
            className="input-field"
          >
            {parcels.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {source === 'real' && (
          <span
            data-testid="soilcap-source"
            className="px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 font-medium"
          >
            Datos reales · USDA · RUSLE (SCIP-002)
          </span>
        )}
        {source === 'offline' && (
          <span
            data-testid="soilcap-offline"
            className="px-2 py-1 rounded-full bg-amber-100 text-amber-700 font-medium"
          >
            Servicio de conservación no disponible
          </span>
        )}
        {source === null && (
          <span
            data-testid="soilcap-loading"
            className="px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 font-medium flex items-center gap-1"
          >
            <Loader2 className="w-3 h-3 animate-spin" /> Clasificando terreno…
          </span>
        )}
      </div>

      {parcels.length === 0 && (
        <div className="card text-center py-12 text-gray-500 dark:text-gray-400">
          No hay parcelas registradas. Crea una parcela para ver su capacidad de uso.
        </div>
      )}

      {parcel && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 2.2 Clasificación por capacidad de uso */}
          <div className="card" data-testid="capability-card">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <Mountain className="w-5 h-5 text-amber-600" />
              2.2 Capacidad de uso de la tierra
            </h3>
            {cap ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span
                    className={`text-3xl font-bold px-4 py-1 rounded-lg ${
                      CLASS_COLORS[cap.land_capability_class] || 'bg-gray-100 dark:bg-gray-800'
                    }`}
                  >
                    {cap.land_capability_class}
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {cap.subclasses.map((s: string) => (
                      <span
                        key={s}
                        data-testid={`subclass-${s}`}
                        className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 text-xs font-medium"
                      >
                        {SUBCLASS_NAMES[s] || s}
                      </span>
                    ))}
                    {cap.subclasses.length === 0 && (
                      <span className="text-xs text-gray-500 dark:text-gray-400">Sin limitaciones marcadas</span>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-sm">
                  <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-2">
                    <p className="text-gray-500 dark:text-gray-400 text-xs">Pérdida estimada</p>
                    <p className="font-semibold" data-testid="cap-loss">
                      {cap.soil_loss_t_ha_yr} t/ha/año
                    </p>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-2">
                    <p className="text-gray-500 dark:text-gray-400 text-xs">Pendiente</p>
                    <p className="font-semibold">{cap.slope_pct != null ? `${cap.slope_pct}%` : '—'}</p>
                  </div>
                  <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-2">
                    <p className="text-gray-500 dark:text-gray-400 text-xs">Precipitación</p>
                    <p className="font-semibold">
                      {cap.annual_precip_mm != null ? `${Math.round(cap.annual_precip_mm)} mm` : '—'}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400" data-testid="cap-uses">
                  {cap.permitted_uses}
                </p>
              </div>
            ) : (
              <p className="text-gray-400 text-sm">Sin datos de clasificación.</p>
            )}
          </div>

          {/* 2.1 Medidas prácticas */}
          <div className="card" data-testid="measures-card">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-green-600" />
              2.1 Medidas prácticas de conservación
            </h3>
            {cap?.measures?.length ? (
              <ul className="space-y-2 text-sm" data-testid="measures-list">
                {cap.measures.map((m: string, i: number) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-green-600 font-bold">✓</span>
                    <span className="text-gray-700 dark:text-gray-300">{m}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-400 text-sm">Sin recomendaciones de medidas.</p>
            )}
          </div>

          {/* 2.3 Cuantificación de pérdida de suelo */}
          <div className="card" data-testid="loss-card">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
              2.3 Cuantificación de pérdida de suelo (RUSLE)
            </h3>
            {rusle ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                    {rusle.soil_loss_t_ha_yr}
                  </span>
                  <span className="text-sm text-gray-500 dark:text-gray-400">t/ha/año</span>
                  <span
                    className={`px-2 py-1 rounded-full text-sm font-medium ${
                      EROSION_COLORS[rusle.classification] || 'bg-gray-100 dark:bg-gray-800'
                    }`}
                    data-testid="loss-class"
                  >
                    {rusle.classification}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1 text-center text-xs">
                  {(['R', 'K', 'LS', 'C', 'P'] as const).map((f) => (
                    <div key={f} className="bg-gray-50 dark:bg-gray-900 rounded p-1.5">
                      <p className="text-gray-500 dark:text-gray-400">{f}</p>
                      <p className="font-semibold">{rusle.factors[f]}</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  Pérdida tolerable de referencia: {rusle.tolerable_t_ha_yr} t/ha/año
                </p>
              </div>
            ) : (
              <p className="text-gray-400 text-sm">Sin cálculo RUSLE.</p>
            )}
          </div>

          {/* 2.4 Limitantes y manejo */}
          <div className="card" data-testid="limitations-card">
            <h3 className="font-semibold mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" />
              2.4 Limitantes y condiciones de manejo
            </h3>
            {cap?.limitations?.length ? (
              <ul className="space-y-2 text-sm" data-testid="limitations-list">
                {cap.limitations.map((l: string, i: number) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-red-400">•</span>
                    <span className="text-gray-700 dark:text-gray-300">{l}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-400 text-sm">Sin limitantes calculadas.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
