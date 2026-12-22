import type { StoreApi } from "zustand";
import { saveSession } from "./free-assembly-session";
import { useStackStore } from "./stack-store";
import type { FreeAssemblyStore } from "./free-assembly-store";

export function subscribeFreeAssemblyPersistence(store: StoreApi<FreeAssemblyStore>): void {
  const persistSession = () => {
    const state = store.getState();
    const saved = saveSession({
      assembly: state.assembly,
      stackLayers: state.stackLayers,
      equipment: state.equipment,
      stackId: useStackStore.getState().selectedStackId,
      activeSection: state.activeSection,
      configuring: state.configuring,
      mode: state.mode,
      mistakes: state.mistakes,
      timer: state.timer,
      summaryDismissed: state.summaryDismissed,
      lastAttempt: state.lastAttempt,
    });
    if (!saved && !state.persistenceNotice) {
      store.setState({ persistenceNotice: "Браузер не даёт сохранить сборку: хранилище недоступно или переполнено. Не закрывайте страницу, пока не закончите, или скопируйте итог вручную." });
    }
  };

  store.subscribe((state, previous) => {
    if (state.historyGroup) return;
    if (
      previous.historyGroup
      || state.assembly !== previous.assembly
      || state.stackLayers !== previous.stackLayers
      || state.equipment !== previous.equipment
      || state.activeSection !== previous.activeSection
      || state.configuring !== previous.configuring
      || state.mode !== previous.mode
      || state.mistakes !== previous.mistakes
      || state.timer !== previous.timer
      || state.summaryDismissed !== previous.summaryDismissed
      || state.lastAttempt !== previous.lastAttempt
    ) persistSession();
  });
  useStackStore.subscribe(persistSession);

  const persistOnExit = () => {
    const state = store.getState();
    if (state.historyGroup) state.endHistoryGroup();
    persistSession();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", persistOnExit);
  }
  if (typeof document !== "undefined") {
    let resumeOnReturn = false;
    document.addEventListener("visibilitychange", () => {
      const state = store.getState();
      if (document.visibilityState === "hidden") {
        resumeOnReturn = state.timer.runningSince !== null;
        state.stopMotorTest();
        state.pauseTimer();
        persistOnExit();
      } else if (resumeOnReturn) {
        state.resumeTimer();
      }
    });
  }
}
