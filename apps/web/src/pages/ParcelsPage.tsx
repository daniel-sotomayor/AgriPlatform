import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Plus, Trash2, Edit, Droplets, Leaf, Map as MapIcon, LayoutGrid, Download, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { useParcelStore } from '@/stores/parcelStore';
import { useAuthStore } from '@/stores/authStore';
import { layersAPI } from '@/services/api';
import MapView from '@/components/maps/MapView';
import PolygonDrawMap from '@/components/maps/PolygonDrawMap';
import { downloadCSV, downloadGeoJSON, downloadXLSX, today } from '@/lib/exporters';

const CROPS = [
  { id: 'maiz', name: 'Maíz', emoji: '🌽' },
  { id: 'arroz', name: 'Arroz', emoji: '🌾' },
  { id: 'papa', name: 'Papa', emoji: '🥔' },
  { id: 'tomate', name: 'Tomate', emoji: '🍅' },
  { id: 'frijol', name: 'Frijol', emoji: '🫘' },
  { id: 'cafe', name: 'Café', emoji: '☕' },
  { id: 'cacao', name: 'Cacao', emoji: '🍫' },
  { id: 'yuca', name: 'Yuca', emoji: '🌱' },
  { id: 'platano', name: 'Plátano', emoji: '🍌' },
  { id: 'sorgo', name: 'Sorgo', emoji: '🌿' },
];

export default function ParcelsPage() {
  const { parcels, fetchParcels, deleteParcel, isLoading } = useParcelStore();
  const plan = useAuthStore((s) => s.user?.plan || 'free');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [hiddenLayerIds, setHiddenLayerIds] = useState<Set<string>>(new Set());
  const navigate = useNavigate();

  useEffect(() => {
    fetchParcels();
  }, [fetchParcels]);

  // G7d: las capas con hidden=true se ocultan SOLO del mapa (la lista/grid sigue viéndolas).
  // Nota: el GET inmediato tras un PATCH de hidden puede servir estado stale (unos
  // segundos); por eso se hace un único retry barato.
  useEffect(() => {
    if (plan !== 'business') {
      setHiddenLayerIds(new Set());
      return;
    }
    let cancelled = false;
    const loadHidden = () =>
      layersAPI
        .list()
        .then((res) => {
          if (cancelled) return;
          const ids = (res.data.items ?? []).filter((l) => l.hidden).map((l) => l.id);
          setHiddenLayerIds(new Set(ids));
        })
        .catch((err) => {
          // sin permiso (plan) o red: no filtrar nada
          console.error('list layers (parcels)', err);
        });
    void loadHidden();
    const retry = setTimeout(() => void loadHidden(), 4000);
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, [plan]);

  // Parcelas visibles en el mapa: excluye las de capas ocultas
  const mapParcels = useMemo(
    () =>
      parcels.filter((p) => !(p.layer_id && hiddenLayerIds.has(p.layer_id))),
    [parcels, hiddenLayerIds],
  );

  const getCropEmoji = (cropId: string) => {
    return CROPS.find((c) => c.id === cropId)?.emoji || '🌱';
  };

  const getCropName = (cropId: string) => {
    return CROPS.find((c) => c.id === cropId)?.name || cropId;
  };

  const toParcelRows = () =>
    parcels.map((p) => ({
      id: p.id,
      nombre: p.name,
      cultivo: p.crop_id,
      area_ha: p.area_ha,
      suelo: p.soil_type,
      riego: p.irrigation_method,
      siembra: p.planting_date || '',
      lat:
        p.geometry?.coordinates?.[0]?.length > 0
          ? ((p.geometry.coordinates[0][0][1] + p.geometry.coordinates[0][2][1]) / 2).toFixed(6)
          : '',
      lon:
        p.geometry?.coordinates?.[0]?.length > 0
          ? ((p.geometry.coordinates[0][0][0] + p.geometry.coordinates[0][2][0]) / 2).toFixed(6)
          : '',
    }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Mis Parcelas</h1>
          <p className="text-gray-600 dark:text-gray-400">Gestiona tus terrenos agrícolas</p>
        </div>
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            data-testid="export-csv"
            onClick={() => downloadCSV(toParcelRows(), `parcelas-${today()}`)}
            className="btn-secondary flex items-center gap-2 text-sm"
            title="Descargar parcelas en CSV"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button
            data-testid="export-xlsx"
            onClick={() => {
              void downloadXLSX(
                [{ name: 'Parcelas', rows: toParcelRows() }],
                `parcelas-${today()}`
              ).catch((e) => console.error(e));
            }}
            className="btn-secondary flex items-center gap-2 text-sm"
            title="Descargar parcelas en Excel"
          >
            <Download className="w-4 h-4" />
            Excel
          </button>
          <button
            data-testid="export-geojson"
            onClick={() => downloadGeoJSON(parcels, `parcelas-${today()}`)}
            className="btn-secondary flex items-center gap-2 text-sm"
            title="Descargar polígonos en GeoJSON"
          >
            <Download className="w-4 h-4" />
            GeoJSON
          </button>
          <div className="flex bg-gray-100 dark:bg-gray-800 rounded-lg p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded ${viewMode === 'grid' ? 'bg-white dark:bg-gray-800 shadow-sm' : 'text-gray-500 dark:text-gray-400'}`}
              title="Vista cuadrícula"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`p-2 rounded ${viewMode === 'map' ? 'bg-white dark:bg-gray-800 shadow-sm' : 'text-gray-500 dark:text-gray-400'}`}
              title="Vista mapa"
            >
              <MapIcon className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Nueva Parcela
          </button>
        </div>
      </div>

      {isLoading && parcels.length === 0 ? (
        <div className="card text-center py-12">
          <div className="animate-spin w-8 h-8 border-4 border-primary-500 border-t-transparent rounded-full mx-auto" />
          <p className="text-gray-500 dark:text-gray-400 mt-4">Cargando parcelas...</p>
        </div>
      ) : parcels.length === 0 ? (
        <div className="card text-center py-12">
          <MapPin className="w-16 h-16 text-gray-300 mx-auto" />
          <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300 mt-4">No tienes parcelas</h3>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Crea tu primera parcela para comenzar</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary mt-4"
          >
            Crear Parcela
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <div className="card p-0 overflow-hidden">
          <MapView
            center={[-66.9, 10.5]}
            zoom={8}
            height="600px"
            parcels={mapParcels}
            onParcelClick={(p) => navigate(`/parcels/${p.id}`)}
          />
          {hiddenLayerIds.size > 0 && (
            <p className="text-xs text-gray-500 dark:text-gray-400 px-4 py-2 flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5" />
              {hiddenLayerIds.size} capa{hiddenLayerIds.size > 1 ? 's' : ''} oculta
              {hiddenLayerIds.size > 1 ? 's' : ''} en el mapa (visibles en la cuadrícula)
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {parcels.map((parcel) => (
            <div key={parcel.id} className="card hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{getCropEmoji(parcel.crop_id)}</span>
                  <div>
                    <h3 className="font-semibold text-gray-900 dark:text-gray-100">{parcel.name}</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{getCropName(parcel.crop_id)}</p>
                    {parcel.layer_name && (
                      <span
                        className="badge-info mt-1 inline-flex !py-0.5 !px-1.5 text-[10px] max-w-[14rem] truncate"
                        title={`Importada de la capa "${parcel.layer_name}"`}
                        data-testid="parcel-layer-badge"
                      >
                        Capa: {parcel.layer_name}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Link
                    to={`/parcels/${parcel.id}`}
                    className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
                    title="Editar"
                  >
                    <Edit className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  </Link>
                  <button
                    onClick={() => deleteParcel(parcel.id).catch(() => {})}
                    className="p-1.5 hover:bg-red-50 dark:hover:bg-red-900/40 dark:bg-red-900/30 rounded-lg"
                    title="Eliminar"
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Área</span>
                  <span className="font-medium">{parcel.area_ha?.toFixed(2) || '—'} ha</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Tipo de suelo</span>
                  <span className="font-medium capitalize">{parcel.soil_type || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 dark:text-gray-400">Riego</span>
                  <span className="font-medium capitalize">{parcel.irrigation_method || '—'}</span>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <Link
                  to={`/irrigation?parcel=${parcel.id}`}
                  className="flex-1 btn-water text-center text-sm py-2"
                >
                  <Droplets className="w-4 h-4 inline mr-1" />
                  Riego
                </Link>
                <Link
                  to={`/parcels/${parcel.id}`}
                  className="flex-1 btn-secondary text-center text-sm py-2"
                >
                  <Leaf className="w-4 h-4 inline mr-1" />
                  Detalles
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <CreateParcelModal onClose={() => setShowCreateModal(false)} />
      )}
    </div>
  );
}

function CreateParcelModal({ onClose }: { onClose: () => void }) {
  const { createParcel } = useParcelStore();
  const [form, setForm] = useState({
    name: '',
    crop_id: 'maiz',
    soil_type: 'loam',
    irrigation_method: 'drip',
  });
  const [geometry, setGeometry] = useState<GeoJSON.Polygon | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!geometry) {
      toast.error('Dibuja la polígono de tu terreno en el mapa');
      return;
    }
    setSubmitting(true);
    try {
      await createParcel({ ...form, geometry });
      toast.success('Parcela creada');
      onClose();
    } catch {
      toast.error('No se pudo crear la parcela');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-5xl p-4 md:p-6 max-h-[95vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-semibold">Nueva Parcela</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Dibuja la polígono de tu terreno sobre el mapa
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg text-gray-500 dark:text-gray-400"
            title="Cerrar"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <PolygonDrawMap onChange={setGeometry} height="380px" />
            {geometry ? (
              <p className="text-sm text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg px-3 py-2">
                ✓ Polígono listo — la área se calculará automáticamente
              </p>
            ) : (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Obligatorio: dibuja al menos 3 puntos y pulsa «Terminar»
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div>
              <label className="label">Nombre</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
                placeholder="Mi parcela"
                required
              />
            </div>
            <div>
              <label className="label">Cultivo</label>
              <select
                value={form.crop_id}
                onChange={(e) => setForm({ ...form, crop_id: e.target.value })}
                className="input-field"
              >
                {CROPS.map((crop) => (
                  <option key={crop.id} value={crop.id}>
                    {crop.emoji} {crop.name}
                  </option>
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
                <option value="sandy">Arenoso</option>
                <option value="sandy_loam">Franco arenoso</option>
                <option value="loam">Franco</option>
                <option value="clay_loam">Franco arcilloso</option>
                <option value="clay">Arcilloso</option>
              </select>
            </div>
            <div>
              <label className="label">Método de Riego</label>
              <select
                value={form.irrigation_method}
                onChange={(e) => setForm({ ...form, irrigation_method: e.target.value })}
                className="input-field"
              >
                <option value="drip">Goteo</option>
                <option value="sprinkler">Aspersión</option>
                <option value="surface">Superficie</option>
                <option value="flood">Inundación</option>
                <option value="center_pivot">Pivote Central</option>
              </select>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={onClose} className="flex-1 btn-secondary">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!geometry || submitting}
                className="flex-1 btn-primary disabled:opacity-50"
              >
                {submitting ? 'Creando...' : 'Crear'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
