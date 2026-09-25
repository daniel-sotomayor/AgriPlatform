import { create } from 'zustand';
import { Alert } from '@/types';
import { weatherAPI } from '@/services/weather';
import { advisoryAPI } from '@/services/api';
import { generateAlerts } from '@/lib/generateAlerts';
import { getLocationFromParcels } from '@/lib/parcelLocation';
import { useParcelStore } from './parcelStore';
import { useAuthStore } from './authStore';

const family = (t: string) =>
  ['heat', 'frost', 'wind', 'rain', 'humidity', 'soil', 'water'].find((k) => t.includes(k)) || t;

interface AlertState {
  alerts: Alert[];
  unreadCount: number;
  isRefreshing: boolean;
  locationLabel: string;
  lastUpdated: Date | null;
  addAlert: (alert: Alert) => void;
  setAlerts: (alerts: Alert[]) => void;
  dismissAlert: (id: string) => void;
  markAsRead: (id: string) => void;
  clearAll: () => void;
  refreshAlerts: () => Promise<void>;
}

export const useAlertStore = create<AlertState>((set, get) => ({
  alerts: [],
  unreadCount: 0,
  isRefreshing: false,
  locationLabel: '',
  lastUpdated: null,

  addAlert: (alert) => {
    const existing = get().alerts.find((a) => a.id === alert.id);
    if (!existing) {
      set({
        alerts: [alert, ...get().alerts],
        unreadCount: get().unreadCount + 1,
      });
    }
  },

  setAlerts: (alerts) => {
    set({ alerts, unreadCount: alerts.length });
  },

  dismissAlert: (id) => {
    set({
      alerts: get().alerts.filter((a) => a.id !== id),
      unreadCount: Math.max(0, get().unreadCount - 1),
    });
    // Persistir descarte en ms-advisory (silencioso si está caído o es alerta local)
    advisoryAPI.dismissAlert(id).catch(() => undefined);
  },

  markAsRead: (id) => {
    set({
      alerts: get().alerts.map((a) => (a.id === id ? { ...a, read: true } : a)),
      unreadCount: Math.max(0, get().unreadCount - 1),
    });
  },

  clearAll: () => {
    set({ alerts: [], unreadCount: 0 });
  },

  refreshAlerts: async () => {
    if (get().isRefreshing) return;
    set({ isRefreshing: true });
    try {
      const parcelStore = useParcelStore.getState();
      if (parcelStore.parcels.length === 0) {
        await parcelStore.fetchParcels();
      }
      const parcels = useParcelStore.getState().parcels;
      const { lat, lon, label: locName } = getLocationFromParcels(parcels);

      const [weather, forecast] = await Promise.all([
        weatherAPI.getCurrent(lat, lon),
        weatherAPI.getForecast(lat, lon, 7),
      ]);

      // 1) Reglas locales (instantáneas, funcionan sin advisory)
      const localAlerts = generateAlerts(weather, forecast, parcels);

      // 2) Persistir en ms-advisory (PostgreSQL) y traer las guardadas
      let serverAlerts: Alert[] = [];
      try {
        const user = useAuthStore.getState().user;
        if (user?.id) {
          await advisoryAPI.checkAlerts({
            parcelId: parcels[0]?.id || 'location',
            userId: user.id,
            temperature: weather.temperature,
            humidity: weather.humidity,
            precipitation: weather.precipitation,
            windSpeed: Number((weather.windSpeed / 3.6).toFixed(1)),
            rainfallForecast: forecast[1]?.precipitation ?? forecast[0]?.precipitation ?? 0,
          });
          const res = await advisoryAPI.getUserAlerts(user.id);
          serverAlerts = res.data.map((a: any): Alert => ({
            id: a.id,
            type: a.type,
            severity: a.severity,
            title: a.title,
            message: a.message,
            parcel_id: a.parcelId || undefined,
            timestamp: a.timestamp,
            action_required: a.actionRequired,
            recommendation: a.recommendation,
          }));
        }
      } catch {
        // Advisory caído → solo alertas locales
      }

      // 3) Merge: servidor primero; local solo si no cubre la misma familia+parcela
      const merged: Alert[] = [...serverAlerts];
      for (const la of localAlerts) {
        const dup = merged.some(
          (s) => family(s.type) === family(la.type) && s.parcel_id === la.parcel_id,
        );
        if (!dup) merged.push(la);
      }
      merged.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );

      set({
        alerts: merged,
        unreadCount: merged.length,
        lastUpdated: new Date(),
        locationLabel: locName,
        isRefreshing: false,
      });
    } catch (e) {
      console.error('Error refreshing alerts:', e);
      set({ isRefreshing: false });
    }
  },
}));
