import { create } from "zustand";
import {
  createDefaultProtectionSetup,
  type ProtectionMask,
  type ProtectionSetup,
} from "../../../features/free-assembly/protection.js";

export interface ProtectionStore {
  setup: ProtectionSetup;
  update: <K extends keyof ProtectionSetup>(key: K, value: ProtectionSetup[K]) => void;
  toggleMask: (mask: ProtectionMask) => void;
  reset: () => void;
}

export const useProtectionStore = create<ProtectionStore>()((set) => ({
  setup: createDefaultProtectionSetup(),
  update: (key, value) => set((state) => ({ setup: { ...state.setup, [key]: value } })),
  toggleMask: (mask) => set((state) => ({
    setup: {
      ...state.setup,
      masks: state.setup.masks.includes(mask)
        ? state.setup.masks.filter((item) => item !== mask)
        : [...state.setup.masks, mask],
    },
  })),
  reset: () => set({ setup: createDefaultProtectionSetup() }),
}));
