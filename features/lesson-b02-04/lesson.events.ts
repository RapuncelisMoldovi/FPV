import type { DefectCode } from "./simulation/simulation.types.js";

export type LessonMode = "Guided" | "Practice" | "Assessment";
export type InspectionView = "TOP" | "SIDE";

/** Событие журнала попытки; используется для аналитики и воспроизведения. */
export interface LessonEvent {
  readonly tick: number;
  readonly type: string;
  readonly objectId?: string;
  readonly targetId?: string;
  readonly payload?: Record<string, number | string | boolean>;
}

export type LessonMachineEvent =
  | { readonly type: "START" }
  | { readonly type: "CONFIRM_SAFETY" }
  | { readonly type: "CONFIRM_PREPARATION" }
  | { readonly type: "FIX_BOARD" }
  | { readonly type: "TIN_PAD" }
  | { readonly type: "POSITION_WIRE" }
  | { readonly type: "JOINT_READY" }
  | { readonly type: "SOLDER_VOLUME_REACHED" }
  | { readonly type: "STOP_SOLDER_FEED" }
  | { readonly type: "REMOVE_IRON" }
  | { readonly type: "JOINT_SOLIDIFIED" }
  | { readonly type: "VIEW_INSPECTION"; readonly view: InspectionView }
  | { readonly type: "COMPLETE_INSPECTION" }
  | { readonly type: "DEFECT_DETECTED"; readonly defect: DefectCode }
  | { readonly type: "RETURN_FROM_REMEDIATION" }
  | { readonly type: "RETRY_STEP" }
  | { readonly type: "PAUSE" }
  | { readonly type: "RESUME" }
  | { readonly type: "RESTART" };
