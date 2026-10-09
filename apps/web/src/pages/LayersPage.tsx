import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  UploadCloud,
  Layers,
  Trash2,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  Lock,
  X,
} from 'lucide-react';
import { layersAPI, paymentsAPI, type LayerItem } from '@/services/api';
import { useAuthStore } from '@/stores/authStore';
import MapView from '@/components/maps/MapView';

const ACCEPT = '.gpkg,.geojson,.json,.zip,.kml,.kmz';
const MAX_LIMIT = 5000;

interface UploadResult {
  layer: LayerItem;
  preview: { type: string; features: any[] };
  available_layers: { name: string; features: number; geometry_type: string }[];
}

interface ConfirmResult {
  imported: number;
  skipped: number;
  total_in_file: number;
  capped: boolean;
}

function errMsg(err: any): string {
  const data = err?.response?.data;
  const raw = data?.detail ?? data?.message ?? err?.message ?? 'Error inesperado';
  if (Array.isArray(raw)) return raw.join(' · ');
  return String(raw);
}

export default function LayersPage() {
  const plan = useAuthStore((s) => s.user?.plan || 'free');
  const isBusiness = plan === 'business';
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [limit, setLimit] = useState(MAX_LIMIT);
  const [importing, setImporting] = useState(false);
  const [layers, setLayers] = useState<LayerItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busyDelete, setBusyDelete] = useState<string | null>(null);

  const loadLayers = useCallback(async () => {
    if (!isBusiness) return;
    setLoadingList(true);
    try {
      const res = await layersAPI.list();
      setLayers(res.data.items ?? []);
    } catch (err) {
      console.error('list layers', err);
    } finally {
      setLoadingList(false);
    }
  }, [isBusiness]);

  useEffect(() => {
    void loadLayers();
  }, [loadLayers]);

  const previewParcels = useMemo(() => {
    const features = uploadResult?.preview?.features ?? [];
    return features
      .filter((f) => f?.geometry)
      .map((f, i) => ({
        id: i,
        name:
          f.properties?.NOMBRE ??
          f.properties?.nombre ??
          f.properties?.name ??
          `${uploadResult?.layer.name ?? 'Feature'} ${i + 1}`,
        geometry: f.geometry,
      }));
  }, [uploadResult]);

  const handleFile = async (file: File | undefined | null) => {
    if (!file || uploading) return;
    if (!isBusiness) return;
    setUploading(true);
    setProgress(0);
    setUploadResult(null);
    try {
      const res = await layersAPI.upload(file, setProgress);
      setUploadResult(res.data as UploadResult);
      const total = res.data.layer?.feature_count ?? 0;
      setLimit(Math.max(1, Math.min(total || MAX_LIMIT, MAX_LIMIT)));
      toast.success('Capa analizada: revisa el preview y confirma la importación');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    void handleFile(e.dataTransfer.files?.[0]);
  };

  const handleImport = async () => {
    if (!uploadResult || importing) return;
    setImporting(true);
    try {
      const res = await layersAPI.confirm(uploadResult.layer.id, { limit });
      const r = res.data as ConfirmResult;
      const parts = [`${r.imported} parcelas importadas`];
      if (r.skipped > 0) parts.push(`${r.skipped} geometrías descartadas (no polígonos)`);
      if (r.capped) parts.push(`límite de ${limit} alcanzado`);
      toast.success(parts.join(' · '), { duration: 6000 });
      setUploadResult(null);
      await loadLayers();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setImporting(false);
    }
  };

  const handleDelete = async (layer: LayerItem) => {
    if (busyDelete) return;
    const ok = window.confirm(
      `¿Eliminar la capa "${layer.name}"? Se borrarán también sus ${layer.imported_count} parcelas importadas.`,
    );
    if (!ok) return;
    setBusyDelete(layer.id);
    try {
      const res = await layersAPI.remove(layer.id);
      const removed = res.data?.removed_parcels ?? 0;
      toast.success(`Capa eliminada${removed ? ` (${removed} parcelas borradas)` : ''}`);
      await loadLayers();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyDelete(null);
    }
  };

  const upgrade = async () => {
    try {
      const r = await paymentsAPI.createIntent('business');
      navigate(`/checkout/${r.data.id}`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  if (!isBusiness) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Capas GIS</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Importa archivos territoriales como parcelas
          </p>
        </div>
        <div
          className="card max-w-2xl mx-auto text-center space-y-4"
          data-testid="layers-paywall"
        >
          <div className="w-14 h-14 mx-auto bg-primary-100 dark:bg-primary-900/40 rounded-2xl flex items-center justify-center">
            <Lock className="w-7 h-7 text-primary-600 dark:text-primary-300" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
            Función del Plan Empresas
          </h2>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            Sube archivos <strong>.gpkg</strong>, <strong>GeoJSON</strong> o{' '}
            <strong>shapefile (.zip)</strong>, visualízalos en el mapa e impórtalos como parcelas
            en un solo paso. Disponible en el Plan Empresas.
          </p>
          <button
            className="btn-primary"
            onClick={() => void upgrade()}
            data-testid="layers-upgrade-btn"
          >
            Activar Plan Empresas
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Capas GIS</h1>
          <p className="text-gray-600 dark:text-gray-400">
            Importa archivos territoriales como parcelas
          </p>
        </div>
        {uploadResult && (
          <button className="btn-secondary text-sm" onClick={() => setUploadResult(null)}>
            <X className="w-4 h-4" />
            Cancelar
          </button>
        )}
      </div>

      {/* Zona de subida */}
      {!uploadResult && (
        <div
          className={`card border-2 border-dashed text-center py-10 transition-colors ${
            dragOver
              ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
              : 'border-gray-300 dark:border-gray-600'
          }`}
          data-testid="layer-dropzone"
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          role="button"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            data-testid="layer-file-input"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          {uploading ? (
            <div className="space-y-3 max-w-sm mx-auto" data-testid="layer-upload-progress">
              <UploadCloud className="w-10 h-10 mx-auto text-primary-500 animate-pulse" />
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Subiendo y analizando… {progress}%
              </p>
              <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-600 transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          ) : (
            <>
              <UploadCloud className="w-10 h-10 mx-auto text-primary-500 mb-3" />
              <p className="font-medium text-gray-800 dark:text-gray-100">
                Arrastra un archivo o haz clic para seleccionarlo
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                .gpkg · .geojson · .zip (shapefile) · .kml — hasta 512 MB
              </p>
            </>
          )}
        </div>
      )}

      {/* Preview + confirmación */}
      {uploadResult && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" data-testid="layer-preview">
          <div className="lg:col-span-2 card space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-primary-600" />
                <h2 className="font-semibold text-gray-900 dark:text-gray-100 truncate">
                  {uploadResult.layer.name}
                </h2>
                <span className="badge-info uppercase">{uploadResult.layer.format}</span>
              </div>
              <span className="text-sm text-gray-500">
                {uploadResult.layer.feature_count.toLocaleString()} features
                {uploadResult.layer.crs_origin ? ` · ${uploadResult.layer.crs_origin}` : ''}
              </span>
            </div>

            {uploadResult.layer.warnings && uploadResult.layer.warnings.length > 0 && (
              <div className="badge-warning flex items-start gap-2 !whitespace-normal text-left">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{uploadResult.layer.warnings.join(' · ')}</span>
              </div>
            )}

            <MapView
              parcels={previewParcels}
              height="380px"
            />

            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="label" htmlFor="layer-limit">
                  Polígonos a importar (máx. {MAX_LIMIT})
                </label>
                <input
                  id="layer-limit"
                  type="number"
                  min={1}
                  max={MAX_LIMIT}
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  className="input-field w-40"
                  data-testid="layer-limit-input"
                />
              </div>
              <button
                className="btn-primary"
                onClick={() => void handleImport()}
                disabled={importing}
                data-testid="layer-import-btn"
              >
                <CheckCircle2 className="w-4 h-4" />
                {importing ? 'Importando…' : 'Importar parcelas'}
              </button>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Se crearán parcelas con los polígonos del archivo (se reproyectan a EPSG:4326).
              Las geometrías que no sean polígonos se descartan.
            </p>
          </div>

          <div className="card space-y-3 h-fit">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">Capas del archivo</h3>
            {uploadResult.available_layers.length === 0 && (
              <p className="text-sm text-gray-500">Sin capas listadas</p>
            )}
            {uploadResult.available_layers.map((l) => (
              <div
                key={l.name}
                className="flex items-center justify-between gap-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2"
              >
                <span className="truncate">{l.name}</span>
                <span className="text-gray-500 shrink-0">
                  {l.features.toLocaleString()} · {l.geometry_type}
                </span>
              </div>
            ))}
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Importada: <strong>{uploadResult.layer.source_layer ?? '—'}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Listado de capas */}
      <div className="card" data-testid="layer-list">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="w-5 h-5 text-primary-600" />
          <h2 className="font-semibold text-gray-900 dark:text-gray-100">
            Mis capas ({layers.length})
          </h2>
        </div>
        {loadingList ? (
          <p className="text-sm text-gray-500">Cargando…</p>
        ) : layers.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Aún no has importado ninguna capa.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b border-gray-200 dark:border-gray-700">
                  <th className="py-2 pr-3">Nombre</th>
                  <th className="py-2 pr-3">Formato</th>
                  <th className="py-2 pr-3">Features</th>
                  <th className="py-2 pr-3">Importadas</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {layers.map((l) => (
                  <tr
                    key={l.id}
                    className="border-b border-gray-100 dark:border-gray-700/60"
                  >
                    <td className="py-2 pr-3 font-medium text-gray-900 dark:text-gray-100">
                      {l.name}
                    </td>
                    <td className="py-2 pr-3 uppercase">{l.format}</td>
                    <td className="py-2 pr-3">{l.feature_count.toLocaleString()}</td>
                    <td className="py-2 pr-3">{l.imported_count.toLocaleString()}</td>
                    <td className="py-2 pr-3">
                      <span className={l.status === 'imported' ? 'badge-success' : 'badge-info'}>
                        {l.status === 'imported' ? 'Importada' : 'Lista'}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-gray-500">
                      {new Date(l.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        className="text-red-500 hover:text-red-700 p-1"
                        onClick={() => void handleDelete(l)}
                        disabled={busyDelete === l.id}
                        title="Eliminar capa"
                        data-testid="layer-delete-btn"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
