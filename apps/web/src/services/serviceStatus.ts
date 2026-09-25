import axios from 'axios';

export interface ServiceStatus {
  name: string;
  url: string;
  port: number;
  status: 'online' | 'offline' | 'checking';
  lastChecked: Date | null;
}

const SERVICES: (Omit<ServiceStatus, 'status' | 'lastChecked'> & { healthPath: string })[] = [
  { name: 'API Gateway', url: 'http://localhost:3000', port: 3000, healthPath: '/api/v1/health' },
  { name: 'Climate Service', url: 'http://localhost:8001', port: 8001, healthPath: '/health' },
  { name: 'ET Service (FAO-56)', url: 'http://localhost:8011', port: 8011, healthPath: '/health' },
  { name: 'Hydrology Service', url: 'http://localhost:8004', port: 8004, healthPath: '/health' },
  { name: 'Advisory Service', url: 'http://localhost:3012', port: 3012, healthPath: '/api' },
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
