import { create } from 'zustand';
import { Alert } from '@/types';
import { weatherAPI } from '@/services/weather';
import { generateAlerts } from '@/lib/generateAlerts';
import { getLocationFromParcels } from '@/lib/parcelLocation';
import { useParcelStore } from './parcelStore';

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

      const newAlerts = generateAlerts(weather, forecast, parcels);
      set({
        alerts: newAlerts,
        unreadCount: newAlerts.length,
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
