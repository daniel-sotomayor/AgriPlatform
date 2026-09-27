import axios from 'axios';

export interface ServiceStatus {
  name: string;
  url: string;
  port: number;
  status: 'online' | 'offline' | 'checking';
  lastChecked: Date | null;
}

const SERVICES: (Omit<ServiceStatus, 'status' | 'lastChecked'> & { healthPath: string })[] = [
  { name: 'API Gateway', url: (import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1').replace(/\/api\/v1\/?$/, ''), port: 3000, healthPath: '/api/v1/health' },
  { name: 'Climate Service', url: import.meta.env.VITE_CLIMATE_URL || 'http://localhost:8001', port: 8001, healthPath: '/health' },
  { name: 'ET Service (FAO-56)', url: import.meta.env.VITE_ET_URL || 'http://localhost:8011', port: 8011, healthPath: '/health' },
  { name: 'Hydrology Service', url: import.meta.env.VITE_HYDRO_URL || 'http://localhost:8004', port: 8004, healthPath: '/health' },
  { name: 'Soil Service', url: import.meta.env.VITE_SOIL_URL || 'http://localhost:8003', port: 8003, healthPath: '/health' },
  { name: 'Knowledge Service', url: import.meta.env.VITE_KNOWLEDGE_URL || 'http://localhost:3014', port: 3014, healthPath: '/health' },
  { name: 'Crop Health Service', url: import.meta.env.VITE_CROP_HEALTH_URL || 'http://localhost:8014', port: 8014, healthPath: '/health' },
  { name: 'Planning Service', url: import.meta.env.VITE_PLANNING_URL || 'http://localhost:8015', port: 8015, healthPath: '/health' },
  { name: 'Forecast Service', url: import.meta.env.VITE_FORECAST_URL || 'http://localhost:8013', port: 8013, healthPath: '/health' },
  { name: 'Erosion Service', url: import.meta.env.VITE_EROSION_URL || 'http://localhost:8012', port: 8012, healthPath: '/health' },
  { name: 'Stats Service', url: import.meta.env.VITE_STATS_URL || 'http://localhost:8005', port: 8005, healthPath: '/health' },
  { name: 'Advisory Service', url: import.meta.env.VITE_ADVISORY_URL || 'http://localhost:3012', port: 3012, healthPath: '/api' },
];

let cachedStatuses: ServiceStatus[] = SERVICES.map((s) => ({
  ...s,
  status: 'checking' as const,
  lastChecked: null,
}));

export async function checkAllServices(): Promise<ServiceStatus[]> {
  const results = await Promise.allSettled(
    SERVICES.map(async (svc) => {
      try {
        await axios.get(`${svc.url}${svc.healthPath}`, { timeout: 3000 });
        return { ...svc, status: 'online' as const, lastChecked: new Date() };
      } catch {
        return { ...svc, status: 'offline' as const, lastChecked: new Date() };
      }
    })
  );

  cachedStatuses = results.map((r, i) =>
    r.status === 'fulfilled' ? r.value : { ...SERVICES[i], status: 'offline' as const, lastChecked: new Date() }
  );
  return cachedStatuses;
}

export function getCachedStatuses(): ServiceStatus[] {
  return cachedStatuses;
}

export async function checkService(name: string): Promise<boolean> {
  const svc = SERVICES.find((s) => s.name === name);
  if (!svc) return false;
  try {
    await axios.get(`${svc.url}${svc.healthPath}`, { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}
