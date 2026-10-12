import axios, { InternalAxiosRequestConfig } from 'axios';

// En desarrollo usa el proxy de Vite ('/api/v1').
// En producción (Render) se define VITE_API_URL=https://<gateway>/api/v1 en build time.
const API_BASE = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// Instancia sin Content-Type por defecto: obligatoria para FormData (si no,
// axios serializaría el multipart a JSON por el header application/json).
const multipartApi = axios.create({ baseURL: API_BASE });

const attachToken = (config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
};
api.interceptors.request.use(attachToken);
multipartApi.interceptors.request.use(attachToken);

multipartApi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.startsWith('/login')) window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const onLoginPage = window.location.pathname.startsWith('/login');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!onLoginPage) window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email: string, password: string) => api.post('/auth/login', { email, password }),
  register: (data: any) => api.post('/auth/register', data),
  googleLogin: (credential: string) => api.post('/auth/google', { credential }),
  googleComplete: (data: { setup_token: string; password: string; phone: string }) =>
    api.post('/auth/google/complete', data),
  getProfile: () => api.get('/auth/profile'),
  changePassword: (data: { current_password: string; new_password: string }) =>
    api.post('/auth/change-password', data),
  deleteAccount: (password?: string) => api.delete('/auth/account', { data: { password } }),
  updatePlan: (plan: 'free' | 'pro' | 'business') => api.patch('/auth/plan', { plan }),
  updateProfile: (data: { full_name?: string; phone?: string }) => api.patch('/auth/profile', data),
  exportData: () => api.get('/auth/export'),
  // Verificación de correo y restablecimiento de contraseña (flujos públicos)
  verifyEmail: (token: string) => api.post('/auth/verify-email', { token }),
  resendVerification: (email: string) => api.post('/auth/resend-verification', { email }),
  forgotPassword: (email: string) => api.post('/auth/forgot-password', { email }),
  resetPassword: (token: string, new_password: string) =>
    api.post('/auth/reset-password', { token, new_password }),
};

// Testimonios de la landing (GET público; POST/DELETE requieren sesión)
export const testimonialsAPI = {
  list: () => api.get('/public/testimonials'),
  create: (data: { content: string; rating: number; is_anonymous: boolean; author_name?: string }) =>
    api.post('/testimonials', data),
  remove: (id: string) => api.delete(`/testimonials/${id}`),
};

// Payment methods API (modo demo: sólo marca + últimos 4 dígitos se guardan)
export const paymentAPI = {
  list: () => api.get('/payment-methods'),
  create: (data: { card_number: string; expiry: string; cvv: string; holder: string }) =>
    api.post('/payment-methods', data),
  remove: (id: string) => api.delete(`/payment-methods/${id}`),
};

// Pagos cripto (USDT/BSC → cuenta Binance): intents de compra de plan
export const paymentsAPI = {
  createIntent: (plan: 'pro' | 'business') => api.post('/payments/intent', { plan }),
  getIntent: (id: string) => api.get(`/payments/intent/${id}`),
  simulate: (id: string) => api.post(`/payments/intent/${id}/simulate`),
  history: () => api.get('/payments/history'),
};

// Capas GIS (Fase G): subir .gpkg/GeoJSON/shapefile → preview → importar parcelas.
// Requiere plan business (PlanGuard en el gateway).
export interface LayerSubMeta {
  name: string;
  geometry_type: string;
  features: number;
  crs: string | null;
  bbox: number[] | null;
}

export interface LayerItem {
  id: string;
  name: string;
  source_file: string | null;
  format: string;
  source_layer: string | null;
  crs_origin: string | null;
  feature_count: number;
  imported_count: number;
  bbox: number[] | null;
  status: string;
  warnings: string[] | null;
  created_at: string;
  // G7: sub-capas del archivo, atributos, ocultamiento y error de import
  available_layers?: LayerSubMeta[] | null;
  attribute_fields?: string[] | null;
  hidden?: boolean;
  error?: string | null;
}

export const layersAPI = {
  upload: (file: File, onProgress?: (percent: number) => void) => {
    const fd = new FormData();
    fd.append('file', file, file.name);
    return multipartApi.post('/planning/layers/upload', fd, {
      timeout: 600000,
      onUploadProgress: (e) => {
        if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total));
      },
    });
  },
  list: () => api.get<{ items: LayerItem[] }>('/planning/layers'),
  confirm: (
    id: string,
    opts?: { limit?: number; name_prefix?: string; layer?: string },
  ) =>
    api.post<{ status: string; imported: number; skipped: number; total_in_file: number; capped: boolean }>(
      `/planning/layers/${id}/confirm`,
      opts ?? {},
      { timeout: 600000 },
    ),
  // G7a: preview de una sub-capa concreta del archivo (sin importar)
  preview: (id: string, layer?: string) =>
    api.get<{
      available_layers: LayerSubMeta[];
      source_layer: string | null;
      preview: { type: 'FeatureCollection'; features: any[] };
    }>(`/planning/layers/${id}/preview`, { params: layer ? { layer } : {} }),
  // G7d: renombrar / ocultar del mapa
  update: (id: string, dto: { name?: string; hidden?: boolean }) =>
    api.patch<LayerItem>(`/planning/layers/${id}`, dto),
  // G7d: GeoJSON de las parcelas de la capa (descarga)
  exportGeoJSON: (id: string) =>
    api.get<Blob>(`/planning/layers/${id}/export`, { responseType: 'blob', timeout: 120000 }),
  remove: (id: string) => api.delete(`/planning/layers/${id}`),
};

// Parcels API
export const parcelsAPI = {
  getAll: () => api.get('/parcels', { timeout: 20000 }),
  getById: (id: string) => api.get(`/parcels/${id}`),
  create: (data: any) => api.post('/parcels', data),
  update: (id: string, data: any) => api.put(`/parcels/${id}`, data),
  delete: (id: string) => api.delete(`/parcels/${id}`),
};

// Orchestrator API
export const orchestratorAPI = {
  process: (query: string) => api.post('/orchestrator/process', { query }),
  getStatus: (id: string) => api.get(`/orchestrator/status/${id}`),
  getAgents: () => api.get('/orchestrator/agents'),
};

// Direct service calls.
// En local usan localhost; en la nube (Render) se definen en build time vía VITE_*_URL.
const climateService = axios.create({ baseURL: import.meta.env.VITE_CLIMATE_URL || 'http://localhost:8001' });
const etService = axios.create({ baseURL: import.meta.env.VITE_ET_URL || 'http://localhost:8011' });
const hydrologyService = axios.create({ baseURL: import.meta.env.VITE_HYDRO_URL || 'http://localhost:8004' });
const advisoryService = axios.create({ baseURL: import.meta.env.VITE_ADVISORY_URL || 'http://localhost:3012' });
const soilService = axios.create({ baseURL: import.meta.env.VITE_SOIL_URL || 'http://localhost:8003' });
const knowledgeService = axios.create({ baseURL: import.meta.env.VITE_KNOWLEDGE_URL || 'http://localhost:3014' });
const cropHealthService = axios.create({ baseURL: import.meta.env.VITE_CROP_HEALTH_URL || 'http://localhost:8014' });
const planningService = axios.create({ baseURL: import.meta.env.VITE_PLANNING_URL || 'http://localhost:8015' });
const forecastService = axios.create({ baseURL: import.meta.env.VITE_FORECAST_URL || 'http://localhost:8013' });
const erosionService = axios.create({ baseURL: import.meta.env.VITE_EROSION_URL || 'http://localhost:8012' });
const statsService = axios.create({ baseURL: import.meta.env.VITE_STATS_URL || 'http://localhost:8005' });

// Climate API
export const climateAPI = {
  getCurrent: (lat: number, lon: number) =>
    climateService.get(`/api/v1/weather/current?lat=${lat}&lon=${lon}`),
  getForecast: (lat: number, lon: number, days = 7) =>
    climateService.get(`/api/v1/weather/forecast?lat=${lat}&lon=${lon}&days=${days}`),
  getHistorical: (lat: number, lon: number, start: string, end: string) =>
    climateService.get(`/api/v1/weather/historical?lat=${lat}&lon=${lon}&start_date=${start}&end_date=${end}`),
  getET0: (lat: number, lon: number) =>
    climateService.get(`/api/v1/weather/et0?lat=${lat}&lon=${lon}`),
  getSoilMoisture: (lat: number, lon: number, days = 7) =>
    climateService.get(`/api/v1/weather/soil-moisture?lat=${lat}&lon=${lon}&days=${days}`),
};

// Evapotranspiration API
export const etAPI = {
  calculateET0: (data: any) => etService.post('/api/v1/et0', data),
  calculateETc: (data: any) => etService.post('/api/v1/etc', data),
  getCrops: () => etService.get('/api/v1/crops'),
  getCropKc: (cropId: string, dayOfCycle?: number) =>
    etService.get(`/api/v1/crops/${cropId}/kc${dayOfCycle ? `?day_of_cycle=${dayOfCycle}` : ''}`),
  getSchedule: (data: any) => etService.post('/api/v1/irrigation/schedule', data),
  getWaterBalance: (data: any) => etService.post('/api/v1/irrigation/water-balance', data),
  getEfficiency: () => etService.get('/api/v1/irrigation/efficiency'),
  getVolume: (girMm: number) => etService.get(`/api/v1/irrigation/volume?gir_mm=${girMm}`),
};

// Hydrology API
export const hydrologyAPI = {
  getSites: (stateCode: string) => hydrologyService.get(`/api/v1/sites/${stateCode}`),
  getSiteInfo: (siteId: string) => hydrologyService.get(`/api/v1/sites/${siteId}/info`),
  getRealtimeFlow: (siteId: string) => hydrologyService.get(`/api/v1/sites/${siteId}/realtime`),
  getDailyFlow: (siteId: string, start: string, end: string) =>
    hydrologyService.get(`/api/v1/sites/${siteId}/daily?start_date=${start}&end_date=${end}`),
  getStatistics: (siteId: string) => hydrologyService.get(`/api/v1/sites/${siteId}/statistics`),
  getDuration: (siteId: string) => hydrologyService.get(`/api/v1/sites/${siteId}/duration`),
  getProjections: (siteId: string, data: any) =>
    hydrologyService.post(`/api/v1/sites/${siteId}/projections`, data),
  getIrrigationClassification: (siteId: string) =>
    hydrologyService.get(`/api/v1/sites/${siteId}/irrigation-classification`),
  getRunoff: (lat: number, lon: number, soilType = 'loam', days = 7) =>
    hydrologyService.get(`/api/v1/hydrology/runoff?lat=${lat}&lon=${lon}&soil_type=${soilType}&days=${days}`),
  getReservoirBalance: (lat: number, lon: number) =>
    hydrologyService.get(`/api/v1/hydrology/reservoir/balance?lat=${lat}&lon=${lon}`),
  // Módulo 5: 5.2 riesgo de inundación, 5.4 módulos AMC, 5.6 caudal futuro
  getFloodRisk: (lat: number, lon: number, soilType = 'loam') =>
    hydrologyService.get(`/api/v1/hydrology/flood-risk?lat=${lat}&lon=${lon}&soil_type=${soilType}`, {
      timeout: 90000,
    }),
  getRunoffModules: (lat: number, lon: number, soilType = 'loam') =>
    hydrologyService.get(`/api/v1/hydrology/runoff-modules?lat=${lat}&lon=${lon}&soil_type=${soilType}`, {
      timeout: 90000,
    }),
  getFutureFlow: (lat: number, lon: number, soilType = 'loam') =>
    hydrologyService.get(`/api/v1/hydrology/future-flow?lat=${lat}&lon=${lon}&soil_type=${soilType}`, {
      timeout: 120000,
    }),
};

// Soil API (DINT-003): SoilGrids + Open-Meteo, con fallback pedotransfer
export const soilAPI = {
  getProperties: (lat: number, lon: number, soilType?: string) =>
    soilService.get('/api/v1/soil/properties', { params: { lat, lon, soil_type: soilType } }),
  getMoisture: (lat: number, lon: number) =>
    soilService.get('/api/v1/soil/moisture', { params: { lat, lon } }),
  getBalance: (lat: number, lon: number, soilType?: string, cropId?: string) =>
    soilService.get('/api/v1/soil/balance', {
      params: { lat, lon, soil_type: soilType, crop_id: cropId },
      timeout: 30000,
    }),
  getCropRequirements: (cropId: string) =>
    soilService.get(`/api/v1/soil/crops/${cropId}/requirements`),
};

// Knowledge API (DINT-006): base de conocimiento (artículos y guías)
export const knowledgeAPI = {
  getArticles: (params?: { category?: string; q?: string }) =>
    knowledgeService.get('/api/v1/knowledge/articles', { params }),
  getCategories: () => knowledgeService.get('/api/v1/knowledge/categories'),
};

// Crop Health API (DINT-007): NDVI/NDWI real de Sentinel-2 (Earth Search)
export const cropHealthAPI = {
  getHistory: (bbox: string, opts?: { days?: number; maxScenes?: number; maxCloud?: number }) =>
    cropHealthService.get('/api/v1/crop-health/history', {
      params: { bbox, days: opts?.days, max_scenes: opts?.maxScenes, max_cloud: opts?.maxCloud },
      timeout: 180000,
    }),
};

// Planning API (SCIP-005): aptitud multi-criterio de parcelas (suelo+clima+pendiente reales)
export const planningAPI = {
  rank: (weights: Record<string, number>, parcels: unknown[]) =>
    planningService.post(
      '/api/v1/planning/rank',
      { weights, parcels },
      { timeout: 60000 },
    ),
  ahp: (matrix: number[][]) =>
    planningService.post('/api/v1/planning/ahp', { matrix }),
};

// Forecast API (SCIP-003): índices climáticos (SPI, GDD) y anomalías CMIP6 ≈2040
export const forecastAPI = {
  getSpi: (lat: number, lon: number, scale = 1, months = 12) =>
    forecastService.get('/api/v1/forecast/spi', {
      params: { lat, lon, scale, months },
      timeout: 60000,
    }),
  getGdd: (lat: number, lon: number, base = 10) =>
    forecastService.get('/api/v1/forecast/gdd', {
      params: { lat, lon, base },
      timeout: 30000,
    }),
  getScenarios: (lat: number, lon: number) =>
    forecastService.get('/api/v1/forecast/scenarios', {
      params: { lat, lon },
      timeout: 120000,
    }),
  // Módulo 5 (5.5): aptitud agroclimática de 10 cultivos
  getNiche: (lat: number, lon: number, limit = 10) =>
    forecastService.get('/api/v1/forecast/niche', {
      params: { lat, lon, limit },
      timeout: 90000,
    }),
  // Pronóstico mensual 12 meses (3.1/3.2): short+medium+long
  getMonthly: (lat: number, lon: number) =>
    forecastService.get('/api/v1/forecast/monthly', {
      params: { lat, lon },
      timeout: 150000,
    }),
};

// Erosion API (SCIP-002): pérdida de suelo RUSLE con datos reales
export const erosionAPI = {
  getRusle: (lat: number, lon: number, cropId?: string, soilType?: string, practice = 'none') =>
    erosionService.get('/api/v1/erosion/rusle', {
      params: { lat, lon, crop_id: cropId, soil_type: soilType, practice },
      timeout: 60000,
    }),
  getCapability: (lat: number, lon: number, cropId?: string, soilType?: string) =>
    erosionService.get('/api/v1/erosion/capability', {
      params: { lat, lon, crop_id: cropId, soil_type: soilType },
      timeout: 60000,
    }),
  // Módulo 5: 5.1 capacidad futura (CMIP6) y 5.3 degradación A/T
  getCapabilityFuture: (lat: number, lon: number, cropId?: string, soilType?: string) =>
    erosionService.get('/api/v1/erosion/capability-future', {
      params: { lat, lon, crop_id: cropId, soil_type: soilType },
      timeout: 120000,
    }),
  getDegradation: (lat: number, lon: number, cropId?: string, soilType?: string) =>
    erosionService.get('/api/v1/erosion/degradation', {
      params: { lat, lon, crop_id: cropId, soil_type: soilType },
      timeout: 60000,
    }),
};

// Stats API (DINT-005): estadísticas agrícolas World Bank (tendencia + anomalías)
export const statsAPI = {
  getYield: (countries = 'CO,VE', start = 2010, end = 2024) =>
    statsService.get('/api/v1/stats/yield', {
      params: { countries, start, end },
      timeout: 30000,
    }),
  getIndicators: (country = 'CO', codes?: string) =>
    statsService.get('/api/v1/stats/indicators', {
      params: { country, codes },
      timeout: 30000,
    }),
};

// Advisory API
export const advisoryAPI = {
  getRecommendation: (data: any) => advisoryService.post('/api/v1/irrigation/recommendation', data),
  checkAlerts: (data: any) => advisoryService.post('/api/v1/alerts/check', data),
  getParcelAlerts: (parcelId: string) => advisoryService.get(`/api/v1/alerts/parcel/${parcelId}`),
  getUserAlerts: (userId: string) => advisoryService.get(`/api/v1/alerts/user/${userId}`),
  dismissAlert: (alertId: string) => advisoryService.post(`/api/v1/alerts/dismiss/${alertId}`),
};

export default api;
