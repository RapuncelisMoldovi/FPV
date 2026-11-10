import type {
  InspectionView,
  LessonMachineEvent,
  LessonMode,
} from "./lesson.events.js";
import type { DefectCode } from "./simulation/simulation.types.js";

export type LessonStep =
  | "S00" | "S01" | "S02" | "S03" | "S04" | "S05" | "S06"
  | "S07" | "S08" | "S09" | "S10" | "S11" | "S12";

export type LessonPhase =
  | "INTRO"
  | "SAFETY_CHECK"
  | "PREPARATION_CHECK"
  | "FIX_BOARD"
  | "TIN_PAD"
  | "POSITION_WIRE"
  | "WORK_JOINT"
  | "REMOVE_HEAT"
  | "COOLING"
  | "INSPECTION"
  | "COMPLETE"
  | "REMEDIATION"
  | "PAUSED";

export const STEP_PHASES: Readonly<Record<LessonStep, LessonPhase>> = {
  S00: "INTRO",
  S01: "SAFETY_CHECK",
  S02: "PREPARATION_CHECK",
  S03: "FIX_BOARD",
  S04: "TIN_PAD",
  S05: "POSITION_WIRE",
  S06: "WORK_JOINT",
  S07: "WORK_JOINT",
  S08: "WORK_JOINT",
  S09: "REMOVE_HEAT",
  S10: "COOLING",
  S11: "INSPECTION",
  S12: "COMPLETE",
};

export interface LessonState {
  readonly mode: LessonMode;
  readonly attempt: number;
  readonly step: LessonStep;
  readonly phase: LessonPhase;
  readonly safetyConfirmed: boolean;
  readonly preparationConfirmed: boolean;
  readonly boardFixed: boolean;
  readonly padTinned: boolean;
  readonly wirePositioned: boolean;
  readonly jointReady: boolean;
  readonly solderFeedStopped: boolean;
  readonly ironRemoved: boolean;
  readonly jointSolid: boolean;
  readonly inspectionViews: readonly InspectionView[];
  readonly inspectionCompleted: boolean;
  readonly resultReached: boolean;
  readonly attemptEnded: boolean;
  readonly defects: readonly DefectCode[];
  readonly resumeStep: LessonStep | null;
  readonly resumePhase: LessonPhase | null;
  readonly remediationReturnStep: LessonStep | null;
  readonly remediationReturnPhase: LessonPhase | null;
}

export function createLessonState(mode: LessonMode = "Guided"): LessonState {
  return {
    mode,
    attempt: 1,
    step: "S00",
    phase: "INTRO",
    safetyConfirmed: false,
    preparationConfirmed: false,
    boardFixed: false,
    padTinned: false,
    wirePositioned: false,
    jointReady: false,
    solderFeedStopped: false,
    ironRemoved: false,
    jointSolid: false,
    inspectionViews: [],
    inspectionCompleted: false,
    resultReached: false,
    attemptEnded: false,
    defects: [],
    resumeStep: null,
    resumePhase: null,
    remediationReturnStep: null,
    remediationReturnPhase: null,
  };
}

function moveToStep(state: LessonState, step: LessonStep): LessonState {
  return { ...state, step, phase: STEP_PHASES[step] };
}

function addDefect(state: LessonState, defect: DefectCode): LessonState {
  if (state.defects.includes(defect)) {
    return state;
  }
  return { ...state, defects: [...state.defects, defect] };
}

function retryCurrentStep(state: LessonState): LessonState {
  switch (state.step) {
    case "S03":
      return { ...state, boardFixed: false };
    case "S04":
      return { ...state, padTinned: false };
    case "S05":
      return { ...state, wirePositioned: false };
    case "S06":
    case "S07":
    case "S08":
    case "S09":
    case "S10":
      return {
        ...moveToStep(state, "S06"),
        jointReady: false,
        solderFeedStopped: false,
        ironRemoved: false,
        jointSolid: false,
        inspectionViews: [],
        inspectionCompleted: false,
      };
    case "S11":
      return { ...state, inspectionViews: [], inspectionCompleted: false };
    default:
      return state;
  }
}

/** Недопустимое событие не меняет состояние и возвращает исходный объект. */
export function transitionLesson(
  state: LessonState,
  event: LessonMachineEvent,
): LessonState {
  if (event.type === "RESTART") {
    return { ...createLessonState(state.mode), attempt: state.attempt + 1 };
  }
  if (event.type === "PAUSE") {
    if (state.phase === "PAUSED" || state.phase === "COMPLETE") {
      return state;
    }
    return {
      ...state,
      phase: "PAUSED",
      resumeStep: state.step,
      resumePhase: state.phase,
    };
  }
  if (event.type === "RESUME") {
    if (state.phase !== "PAUSED" || state.resumeStep === null || state.resumePhase === null) {
      return state;
    }
    return {
      ...state,
      step: state.resumeStep,
      phase: state.resumePhase,
      resumeStep: null,
      resumePhase: null,
    };
  }
  if (state.phase === "PAUSED") {
    return state;
  }
  if (event.type === "RETRY_STEP") {
    if (state.mode === "Assessment" || state.phase === "COMPLETE" || state.phase === "REMEDIATION") {
      return state;
    }
    return retryCurrentStep(state);
  }
  if (event.type === "RETURN_FROM_REMEDIATION") {
    if (
      state.phase !== "REMEDIATION" ||
      state.remediationReturnStep === null ||
      state.remediationReturnPhase === null
    ) {
      return state;
    }
    return {
      ...state,
      step: state.remediationReturnStep,
      phase: state.remediationReturnPhase,
      remediationReturnStep: null,
      remediationReturnPhase: null,
    };
  }
  if (event.type === "DEFECT_DETECTED") {
    if (state.step === "S00" || state.step === "S12") {
      return state;
    }
    const withDefect = addDefect(state, event.defect);
    if (event.defect === "PAD-LIFT") {
      return {
        ...moveToStep(withDefect, "S12"),
        resultReached: true,
        attemptEnded: true,
      };
    }
    if (event.defect === "JOINT-BRIDGE" && state.phase !== "REMEDIATION") {
      return {
        ...withDefect,
        phase: "REMEDIATION",
        remediationReturnStep: state.step,
        remediationReturnPhase: state.phase,
      };
    }
    return withDefect;
  }

  switch (event.type) {
    case "START":
      return state.step === "S00" ? moveToStep(state, "S01") : state;
    case "CONFIRM_SAFETY":
      return state.step === "S01"
        ? { ...moveToStep(state, "S02"), safetyConfirmed: true }
        : state;
    case "CONFIRM_PREPARATION":
      return state.step === "S02"
        ? { ...moveToStep(state, "S03"), preparationConfirmed: true }
        : state;
    case "FIX_BOARD":
      return state.step === "S03"
        ? { ...moveToStep(state, "S04"), boardFixed: true }
        : state;
    case "TIN_PAD":
      return state.step === "S04"
        ? { ...moveToStep(state, "S05"), padTinned: true }
        : state;
    case "POSITION_WIRE":
      return state.step === "S05"
        ? { ...moveToStep(state, "S06"), wirePositioned: true }
        : state;
    case "JOINT_READY":
      return state.step === "S06"
        ? { ...moveToStep(state, "S07"), jointReady: true }
        : state;
    case "SOLDER_VOLUME_REACHED":
      return state.step === "S07" ? moveToStep(state, "S08") : state;
    case "STOP_SOLDER_FEED":
      return state.step === "S08"
        ? { ...moveToStep(state, "S09"), solderFeedStopped: true }
        : state;
    case "REMOVE_IRON":
      return state.step === "S09"
        ? { ...moveToStep(state, "S10"), ironRemoved: true }
        : state;
    case "JOINT_SOLIDIFIED":
      return state.step === "S10"
        ? { ...moveToStep(state, "S11"), jointSolid: true }
        : state;
    case "VIEW_INSPECTION": {
      if (state.step !== "S11" || state.inspectionViews.includes(event.view)) {
        return state;
      }
      return { ...state, inspectionViews: [...state.inspectionViews, event.view] };
    }
    case "COMPLETE_INSPECTION": {
      if (state.step !== "S11") {
        return state;
      }
      const requiredViewsSeen =
        state.inspectionViews.includes("TOP") && state.inspectionViews.includes("SIDE");
      if (state.mode === "Guided" && !requiredViewsSeen) {
        return state;
      }
      return {
        ...moveToStep(state, "S12"),
        inspectionCompleted: true,
        resultReached: true,
      };
    }
    default:
      return state;
  }
}
