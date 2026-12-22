import { create } from "zustand";
import type { BoardComponentId } from "../config/board-components";

interface ComponentStore {
  selectedComponentId: BoardComponentId | null;
  hiddenComponentIds: BoardComponentId[];
  selectComponent: (id: BoardComponentId | null) => void;
  inspectComponent: (id: BoardComponentId) => void;
  toggleComponentVisibility: (id: BoardComponentId) => void;
  showComponent: (id: BoardComponentId) => void;
}

export const useComponentStore = create<ComponentStore>()((set) => ({
  selectedComponentId: null,
  hiddenComponentIds: [],
  selectComponent: (id) => set({ selectedComponentId: id }),
  inspectComponent: (id) => set((state) => ({
    selectedComponentId: id,
    hiddenComponentIds: state.hiddenComponentIds.filter((componentId) => componentId !== id),
  })),
  toggleComponentVisibility: (id) => set((state) => ({
    hiddenComponentIds: state.hiddenComponentIds.includes(id)
      ? state.hiddenComponentIds.filter((componentId) => componentId !== id)
      : [...state.hiddenComponentIds, id],
  })),
  showComponent: (id) => set((state) => ({
    selectedComponentId: state.selectedComponentId === id ? null : state.selectedComponentId,
    hiddenComponentIds: state.hiddenComponentIds.filter((componentId) => componentId !== id),
  })),
}));
