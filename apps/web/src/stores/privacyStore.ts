import { create } from 'zustand';

interface PrivacyState {
  open: boolean;
  openPrivacy: () => void;
  closePrivacy: () => void;
}

export const usePrivacyStore = create<PrivacyState>((set) => ({
  open: false,
  openPrivacy: () => set({ open: true }),
  closePrivacy: () => set({ open: false }),
}));
