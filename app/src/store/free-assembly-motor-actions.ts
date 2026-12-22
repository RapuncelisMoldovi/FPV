import {
  DRONE_PART_LABELS,
  confirmMotorDirection,
  getMotorDirectionConfirmationBlockReason,
  getMotorTestBlockReason,
  getWrongMotorDirectionReason,
  reverseMotorDirectionInEsc,
  startMotorTest,
  stopMotorTest,
  swapMotorPhaseWires,
} from "../../../features/free-assembly/free-assembly.js";
import type { BlockReason } from "../../../features/free-assembly/mistakes.js";
import type { FreeAssemblyStore } from "./free-assembly-store";

interface MotorActionsContext {
  get: () => FreeAssemblyStore;
  set: (partial: Partial<FreeAssemblyStore>) => void;
  refuse: (reason: BlockReason, subject: string) => { text: string; journal: Pick<FreeAssemblyStore, "mistakes" | "lastRefusal"> };
}

export function createMotorActions({ get, set, refuse }: MotorActionsContext): Pick<FreeAssemblyStore, "startMotorTest" | "stopMotorTest" | "confirmMotorDirection" | "reverseMotorDirectionInEsc" | "swapMotorPhaseWires"> {
  return {
    startMotorTest: (id) => {
      const state = get();
      const assembly = startMotorTest(state.assembly, id);
      if (assembly !== state.assembly) {
        set({ assembly, assemblyFeedback: null });
        return;
      }
      const reason = getMotorTestBlockReason(state.assembly);
      if (!reason) return;
      const { text, journal } = refuse(reason, DRONE_PART_LABELS[id]);
      set({ ...journal, assemblyFeedback: { type: "error", text } });
    },
    stopMotorTest: () => set({ assembly: stopMotorTest(get().assembly) }),
    confirmMotorDirection: (id, observed) => {
      const state = get();
      const reason = getMotorDirectionConfirmationBlockReason(state.assembly, id, observed);
      if (reason) {
        const { text, journal } = refuse(reason, DRONE_PART_LABELS[id]);
        set({ ...journal, assemblyFeedback: { type: "error", text } });
        return;
      }
      const assembly = confirmMotorDirection(state.assembly, id, observed);
      const wrongDirection = getWrongMotorDirectionReason(assembly, id);
      if (wrongDirection) {
        const { text, journal } = refuse(wrongDirection, DRONE_PART_LABELS[id]);
        set({ ...journal, assembly, assemblyFeedback: { type: "error", text } });
        return;
      }
      set({
        assembly,
        assemblyFeedback: {
          type: "success",
          text: assembly.powerTested ? "Направление всех моторов проверено. Отключите аккумулятор перед следующим шагом." : `${DRONE_PART_LABELS[id]}: направление подтверждено.`,
        },
      });
    },
    reverseMotorDirectionInEsc: (id) => {
      const assembly = reverseMotorDirectionInEsc(get().assembly, id);
      if (assembly === get().assembly) return;
      set({ assembly, assemblyFeedback: { type: "success", text: `${DRONE_PART_LABELS[id]}: направление изменено в настройках ESC. Запустите мотор и проверьте его снова.` } });
    },
    swapMotorPhaseWires: (id) => {
      const assembly = swapMotorPhaseWires(get().assembly, id);
      if (assembly === get().assembly) return;
      set({ assembly, assemblyFeedback: { type: "success", text: `${DRONE_PART_LABELS[id]}: два фазных провода переставлены. Повторите прозвонку и проверку всех моторов.` } });
    },
  };
}
