import { create } from "zustand";
import { DEFAULT_STACK_ID, getFlightStack, type BoardConnectionTarget, type StackId } from "../config/flight-stacks";
import type { LessonMachineEvent, LessonMode } from "../../../features/lesson-b02-04/lesson.events.js";
import { createLessonState, transitionLesson, type LessonState } from "../../../features/lesson-b02-04/lesson.machine.js";
import { scoreLesson, type LessonScore } from "../../../features/lesson-b02-04/lesson.scoring.js";
import {
  clampToWorkbench,
  getBoardPositionAccuracy,
  getWirePositionAccuracy,
} from "../../../features/lesson-b02-04/geometry/interaction.zones.js";
import {
  advanceDriver,
  createFixedStepDriver,
  type FixedStepDriver,
} from "../../../features/lesson-b02-04/simulation/simulation.driver.js";
import { DEVELOPMENT_PROFILE } from "../../../features/lesson-b02-04/simulation/simulation.profile.js";
import {
  createDefaultInput,
  createInitialSimulationState,
  type SimulationInput,
  type SimulationState,
} from "../../../features/lesson-b02-04/simulation/simulation.types.js";
import {
  transitionStackAssembly,
  type StackAssemblyEvent,
  type StackAssemblyState,
} from "../../../features/stack-assembly/stack-assembly.machine.js";

export type CameraPreset = "ISO" | "TOP" | "CLOSE" | "SIDE";
export type Position3 = [number, number, number];
export type DraggablePart = "board" | "wire";

export const INITIAL_BOARD_POSITION: Position3 = [0.9, 1.22, 1.15];
export const BOARD_MOUNT_POSITION: Position3 = [0, 0.95, 0];
export const INITIAL_WIRE_POSITION: Position3 = [-2.4, 1.08, 1.1];
export const JOINT_WIRE_POSITION: Position3 = [
  getFlightStack(DEFAULT_STACK_ID).videoPad.x,
  1.08,
  getFlightStack(DEFAULT_STACK_ID).videoPad.z,
];

interface LessonStore {
  selectedStackId: StackId;
  lesson: LessonState;
  simulation: SimulationState;
  driver: FixedStepDriver;
  score: LessonScore | null;
  camera: CameraPreset;
  boardPosition: Position3;
  wirePosition: Position3;
  draggingPart: DraggablePart | null;
  solderingStarted: boolean;
  wirePlaced: boolean;
  wireMovement: number;
  wirePadFeedback: string | null;
  hintVisible: boolean;
  stackAssembly: StackAssemblyState;
  dispatch: (event: LessonMachineEvent) => void;
  dispatchStackAssembly: (event: StackAssemblyEvent) => void;
  tick: (frameDeltaSeconds: number) => void;
  setCamera: (camera: CameraPreset) => void;
  moveBoard: (position: Position3) => void;
  moveWire: (position: Position3) => void;
  setDraggingPart: (part: DraggablePart | null) => void;
  fixBoard: () => void;
  placeWire: () => void;
  attemptWirePad: (target: BoardConnectionTarget) => void;
  solderJoint: () => void;
  restart: () => void;
  setMode: (mode: LessonMode) => void;
  selectStack: (id: StackId) => void;
  toggleHint: () => void;
}

const SIMULATION_STEPS = new Set(["S04", "S06", "S07", "S08", "S09", "S10"]);

function freshDriver() {
  return createFixedStepDriver(createInitialSimulationState());
}

function inputFromState(state: LessonStore): SimulationInput {
  const heatApplied = state.solderingStarted && ["S06", "S07", "S08"].includes(state.lesson.step);
  const solderFeeding = state.solderingStarted && state.lesson.step === "S07";

  return {
    ...createDefaultInput(),
    ironContact: heatApplied ? "joint" : "none",
    solderContact: solderFeeding ? "joint" : "none",
    feedActive: solderFeeding,
    boardFixed: state.lesson.boardFixed,
    padTinned: state.lesson.padTinned,
    wirePositionAccuracy: getWirePositionAccuracy(state.wirePosition, getFlightStack(state.selectedStackId).videoPad),
    wireMovement: state.wireMovement,
    additionalFluxApplied: true,
  };
}

function calculateResult(
  lesson: LessonState,
  simulation: SimulationState,
  wirePositionValid: boolean,
): LessonScore {
  const preparationDefects = lesson.defects.filter((code) =>
    ["BOARD-NOT-FIXED", "PAD-NOT-TINNED", "WIRE-OFFSET", "STRAY-STRAND"].includes(code),
  ).length;
  const processDefects = Math.max(0, lesson.defects.length - preparationDefects);
  return scoreLesson({
    simulation,
    lesson,
    profile: DEVELOPMENT_PROFILE,
    preparationScore: Math.max(0, 100 - preparationDefects * 15),
    processScore: Math.max(0, 100 - processDefects * 12),
    inspectionScore: lesson.inspectionCompleted ? 100 : 0,
    safetyPassed: lesson.safetyConfirmed,
    wirePositionValid,
  });
}

export const useLessonStore = create<LessonStore>()((set, get) => ({
  selectedStackId: DEFAULT_STACK_ID,
  lesson: createLessonState(),
  simulation: createInitialSimulationState(),
  driver: freshDriver(),
  score: null,
  camera: "ISO",
  boardPosition: INITIAL_BOARD_POSITION,
  wirePosition: INITIAL_WIRE_POSITION,
  draggingPart: null,
  solderingStarted: false,
  wirePlaced: false,
  wireMovement: 0,
  wirePadFeedback: null,
  hintVisible: false,
  stackAssembly: "ASSEMBLED",

  dispatch: (event) => {
    const state = get();
    const previousStep = state.lesson.step;
    const lesson = transitionLesson(state.lesson, event);
    if (lesson === state.lesson) return;

    const shouldResetSimulation =
      event.type === "RESTART" ||
      (event.type === "RETRY_STEP" && SIMULATION_STEPS.has(previousStep));
    const simulation = shouldResetSimulation ? createInitialSimulationState() : state.simulation;
    const driver = shouldResetSimulation ? freshDriver() : state.driver;
    const videoPad = getFlightStack(state.selectedStackId).videoPad;
    const wirePositionValid = getWirePositionAccuracy(state.wirePosition, videoPad) >= 0.8;
    const score = lesson.resultReached && !state.score
      ? calculateResult(lesson, simulation, wirePositionValid)
      : lesson.resultReached
        ? state.score
        : null;

    set({
      lesson,
      simulation,
      driver,
      score,
      solderingStarted: shouldResetSimulation ? false : state.solderingStarted,
      wirePlaced: event.type === "RESTART" ? false : state.wirePlaced,
      wireMovement: event.type === "RESTART" ? 0 : state.wireMovement,
      wirePadFeedback: event.type === "RESTART" ? null : state.wirePadFeedback,
      draggingPart: event.type === "RESTART" ? null : state.draggingPart,
      boardPosition: event.type === "RESTART" ? INITIAL_BOARD_POSITION : state.boardPosition,
      wirePosition: event.type === "RESTART" ? INITIAL_WIRE_POSITION : state.wirePosition,
      stackAssembly: event.type === "RESTART" || event.type === "START" ? "ASSEMBLED" : state.stackAssembly,
    });
  },

  dispatchStackAssembly: (event) => {
    const state = get();
    if (state.lesson.step !== "S00" && state.lesson.step !== "S12") return;
    const stackAssembly = transitionStackAssembly(state.stackAssembly, event);
    if (stackAssembly === state.stackAssembly) return;
    set({
      stackAssembly,
      boardPosition: BOARD_MOUNT_POSITION,
      camera: "ISO",
      draggingPart: null,
    });
  },

  tick: (frameDeltaSeconds) => {
    const state = get();
    if (
      !SIMULATION_STEPS.has(state.lesson.step) ||
      state.lesson.phase === "PAUSED" ||
      !state.solderingStarted
    ) return;

    const driver = advanceDriver(
      state.driver,
      frameDeltaSeconds,
      inputFromState(state),
      DEVELOPMENT_PROFILE,
    );
    const simulation = driver.simulation;
    let lesson = state.lesson;

    for (const defect of simulation.defects) {
      if (!lesson.defects.includes(defect)) {
        lesson = transitionLesson(lesson, { type: "DEFECT_DETECTED", defect });
      }
    }

    if (
      lesson.step === "S06" &&
      simulation.thermalState >= DEVELOPMENT_PROFILE.thermal.wettingThreshold
    ) {
      lesson = transitionLesson(lesson, { type: "JOINT_READY" });
    } else if (
      lesson.step === "S07" &&
      simulation.solderVolume >= DEVELOPMENT_PROFILE.solder.acceptableVolumeRange[0]
    ) {
      lesson = transitionLesson(lesson, { type: "SOLDER_VOLUME_REACHED" });
    } else if (lesson.step === "S08") {
      lesson = transitionLesson(lesson, { type: "STOP_SOLDER_FEED" });
    } else if (lesson.step === "S09") {
      lesson = transitionLesson(lesson, { type: "REMOVE_IRON" });
    } else if (lesson.step === "S10" && simulation.jointSolid) {
      lesson = transitionLesson(lesson, { type: "JOINT_SOLIDIFIED" });
    }

    const videoPad = getFlightStack(state.selectedStackId).videoPad;
    const wirePositionValid = getWirePositionAccuracy(state.wirePosition, videoPad) >= 0.8;
    const score = lesson.resultReached && !state.score
      ? calculateResult(lesson, simulation, wirePositionValid)
      : state.score;
    set({ driver, simulation, lesson, score, wireMovement: 0 });
  },

  setCamera: (camera) => {
    const state = get();
    let lesson = state.lesson;
    if (lesson.step === "S11" && (camera === "TOP" || camera === "SIDE")) {
      lesson = transitionLesson(lesson, { type: "VIEW_INSPECTION", view: camera });
    }
    set({ camera, lesson });
  },
  moveBoard: (position) => {
    const state = get();
    if (state.lesson.step !== "S03") return;
    const boardPosition = clampToWorkbench(position);
    const accuracy = getBoardPositionAccuracy(boardPosition);
    set({ boardPosition });
    if (accuracy >= 0.8) {
      get().dispatch({ type: "FIX_BOARD" });
      get().dispatch({ type: "TIN_PAD" });
      set({ boardPosition: BOARD_MOUNT_POSITION, draggingPart: null });
    }
  },
  moveWire: (position) => {
    const state = get();
    if (state.lesson.step !== "S05" || state.solderingStarted) return;
    const wirePosition = clampToWorkbench(position);
    const previous = state.wirePosition;
    const movement = Math.hypot(wirePosition[0] - previous[0], wirePosition[2] - previous[2]);
    const pad = getFlightStack(state.selectedStackId).videoPad;
    const accuracy = getWirePositionAccuracy(wirePosition, pad);
    set({
      wirePosition,
      wireMovement: Math.max(state.wireMovement, movement),
      wirePlaced: accuracy >= 0.8,
    });
    if (accuracy >= 0.8) {
      get().dispatch({ type: "POSITION_WIRE" });
      set({
        wirePosition: [pad.x, 1.08, pad.z],
        wirePlaced: true,
        wirePadFeedback: null,
        draggingPart: null,
      });
    }
  },
  setDraggingPart: (part) => {
    if (part === null) {
      set({ draggingPart: null });
      return;
    }
    const step = get().lesson.step;
    const allowed = (part === "board" && step === "S03") || (part === "wire" && step === "S05");
    set({ draggingPart: allowed ? part : null });
  },
  fixBoard: () => get().moveBoard(BOARD_MOUNT_POSITION),
  placeWire: () => {
    const pad = getFlightStack(get().selectedStackId).videoPad;
    get().moveWire([pad.x, 1.08, pad.z]);
  },
  attemptWirePad: (target) => {
    const state = get();
    if (state.lesson.step !== "S05" || target.kind !== "pad") return;
    const pad = getFlightStack(state.selectedStackId).videoPad;
    if (target.edge === pad.edge && target.label === pad.label) {
      get().placeWire();
      return;
    }
    set({ wirePadFeedback: `${target.label} — не видеовыход. Для жёлтого провода найдите контакт, который передаёт изображение с OSD на VTX.` });
  },
  solderJoint: () => {
    const state = get();
    if (
      state.lesson.step === "S06" &&
      state.lesson.wirePositioned &&
      getWirePositionAccuracy(state.wirePosition, getFlightStack(state.selectedStackId).videoPad) >= 0.8
    ) {
      set({ solderingStarted: true, draggingPart: null });
    }
  },
  restart: () => get().dispatch({ type: "RESTART" }),
  setMode: (mode) => {
    const driver = freshDriver();
    set({
      lesson: createLessonState(mode),
      simulation: driver.simulation,
      driver,
      score: null,
      camera: "ISO",
      boardPosition: INITIAL_BOARD_POSITION,
      wirePosition: INITIAL_WIRE_POSITION,
      draggingPart: null,
      solderingStarted: false,
      wirePlaced: false,
      wireMovement: 0,
      wirePadFeedback: null,
      hintVisible: false,
      stackAssembly: "ASSEMBLED",
    });
  },
  selectStack: (id) => {
    if (id === get().selectedStackId) return;
    const driver = freshDriver();
    set({
      selectedStackId: id,
      lesson: createLessonState(get().lesson.mode),
      simulation: driver.simulation,
      driver,
      score: null,
      camera: "ISO",
      boardPosition: INITIAL_BOARD_POSITION,
      wirePosition: INITIAL_WIRE_POSITION,
      draggingPart: null,
      solderingStarted: false,
      wirePlaced: false,
      wireMovement: 0,
      wirePadFeedback: null,
      hintVisible: false,
      stackAssembly: "ASSEMBLED",
    });
  },
  toggleHint: () => {
    if (get().lesson.mode !== "Assessment") set({ hintVisible: !get().hintVisible });
  },
}));
