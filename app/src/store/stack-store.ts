import { create } from "zustand";
import { DEFAULT_STACK_ID, type StackId } from "../config/flight-stacks";

interface StackStore {
  selectedStackId: StackId;
  selectStack: (id: StackId) => void;
}

export const useStackStore = create<StackStore>()((set, get) => ({
  selectedStackId: DEFAULT_STACK_ID,
  selectStack: (id) => {
    if (id !== get().selectedStackId) set({ selectedStackId: id });
  },
}));
