import { create } from "zustand";
import { createDefaultBatterySetup, type BatterySetup } from "../../../features/battery/battery.js";

export interface BatteryStore {
  setup: BatterySetup;
  update: <K extends keyof BatterySetup>(key: K, value: BatterySetup[K]) => void;
  reset: () => void;
}

export const useBatteryStore = create<BatteryStore>()((set) => ({
  setup: createDefaultBatterySetup(),
  update: (key, value) => set((state) => ({ setup: { ...state.setup, [key]: value } })),
  reset: () => set({ setup: createDefaultBatterySetup() }),
}));
