import { create } from 'zustand';
import toast from 'react-hot-toast';
import { Parcel } from '@/types';
import { parcelsAPI } from '@/services/api';

interface ParcelState {
  parcels: Parcel[];
  selectedParcel: Parcel | null;
  isLoading: boolean;
  fetchParcels: () => Promise<void>;
  selectParcel: (parcel: Parcel | null) => void;
  createParcel: (data: any) => Promise<Parcel>;
  updateParcel: (id: string, data: any) => Promise<void>;
  deleteParcel: (id: string) => Promise<void>;
}

export const useParcelStore = create<ParcelState>((set, get) => ({
  parcels: [],
  selectedParcel: null,
  isLoading: false,

  fetchParcels: async () => {
    set({ isLoading: true });
    try {
      const response = await parcelsAPI.getAll();
      set({ parcels: response.data, isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      console.error('Error fetching parcels:', error);
    }
  },

  selectParcel: (parcel) => {
    set({ selectedParcel: parcel });
  },

  createParcel: async (data) => {
    const response = await parcelsAPI.create(data);
    const newParcel = response.data;
    set({ parcels: [...get().parcels, newParcel] });
    return newParcel;
  },

  updateParcel: async (id, data) => {
    const response = await parcelsAPI.update(id, data);
    const updated = response.data;
    set({
      parcels: get().parcels.map((p) => (p.id === id ? updated : p)),
      selectedParcel: get().selectedParcel?.id === id ? updated : get().selectedParcel,
    });
  },

  deleteParcel: async (id) => {
    const prevParcels = get().parcels;
    const prevSelected = get().selectedParcel;
    // Optimistic delete: la UI responde al instante
    set({
      parcels: prevParcels.filter((p) => p.id !== id),
      selectedParcel: prevSelected?.id === id ? null : prevSelected,
    });
    try {
      await parcelsAPI.delete(id);
    } catch (error) {
      // Rollback si el servidor rechaza
      set({ parcels: prevParcels, selectedParcel: prevSelected });
      toast.error('No se pudo eliminar la parcela');
      throw error;
    }
  },
}));
