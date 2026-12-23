import { create } from "zustand";
import {
  applyPartOperation,
  applyProbe,
  choosePartOption,
  createMotorDirectionChecks,
  getCurrentLimiterBlockReason,
  getPowerOnOutcome,
  getMultimeterBlockReason,
  describeProbeReading,
  describeVoltageReading,
  describeResistanceReading,
  describeCurrentReading,
  readProbe,
  readProbeContinuity,
  readProbeVoltage,
  readProbeResistance,
  readProbeCurrent,
  setCurrentLimiter,
  stopMotorTest,
  createFlightChecks,
  createFreeAssemblyState,
  createWiringState,
  desolderXt60,
  fitXt60Heatshrink,
  DRONE_PART_LABELS,
  getDronePartBlockReason,
  getCapacitorInsulationBlockReason,
  getDronePartRemovalBlockReason,
  getDefaultPropellerMount,
  getPartOperation,
  getRecommendedAction,
  getHarnessRoute,
  getHarnessRouteBlockReason,
  getHarnessTieBlockReason,
  getPowerLeadBlockReason,
  getStackLayerMoveBlockReason,
  getWireSolderBlockReason,
  getWrongMountDropReason,
  getXt60LeadBlockReason,
  insulateCapacitor,
  insulateXt60,
  isDroneFlightReady,
  isDroneWireOwnerInstalled,
  isMotorPartId,
  isPropellerPartId,
  resolvePropellerDrop,
  resolveDronePartDrop,
  isStackInstalled,
  HARNESS_LABELS,
  XT60_CONTACT_LABELS,
  XT60_LEAD_LABELS,
  setDronePartInstalled,
  setDronePartLocked,
  setHarnessRoute,
  setHarnessTied,
  solderDroneWire,
  solderXt60Lead,
  toggleDroneFlightCheck,
  toggleDronePower,
  type DronePartId,
  type FlightCheckId,
  type FreeAssemblyState,
  type HarnessId,
  type MotorPartId,
  type PartOperationContext,
  type PartOperationKind,
  type Polarity,
  type ProbeMode,
  type ProbePoint,
  type SpinDirection,
} from "../../../features/free-assembly/free-assembly.js";
import {
  droneTargetsEqual,
  getDroneTargetLabel,
  getDroneWireDefinitions,
  type DroneConnectionTarget,
  type SolderablePartId,
} from "../config/drone-wiring";
import { getFlightStack, type Point3 } from "../config/flight-stacks";
import {
  createDefaultEquipment,
  getEquipmentCompatibilityReason,
  getEquipmentOption,
  getPowerSpecs,
  type EquipmentCategoryId,
  type EquipmentSelection,
} from "../config/drone-equipment";
import { popHistory, pushHistory } from "../../../features/free-assembly/history.js";
import {
  createAssemblyAttempt,
  createAssemblyTimer,
  describeBlockReason,
  finishAssemblyTimer,
  pauseAssemblyTimer,
  readAssemblyTimer,
  recordMistake,
  resumeAssemblyTimer,
  startAssemblyTimer,
  type AssemblyMode,
  type AssemblyAttempt,
  type AssemblyTimer,
  type BlockReason,
  type MistakeEntry,
} from "../../../features/free-assembly/mistakes.js";
import { createMotorActions } from "./free-assembly-motor-actions";
import { subscribeFreeAssemblyPersistence } from "./free-assembly-persistence";
import { useStackStore } from "./stack-store";
import {
  loadSession,
  type PanelSection,
  type StackLayer,
  type StackLayerOffsets,
} from "./free-assembly-session";

export { PANEL_SECTIONS, type PanelSection, type StackLayer, type StackLayerOffsets } from "./free-assembly-session";

/** What one undo step puts back: the drone and where the stack boards stand. */
export interface AssemblySnapshot {
  assembly: FreeAssemblyState;
  stackLayers: StackLayerOffsets;
}

/** Reason a part was refused, kept for its card after the transient message is gone. */
export interface PartRejection {
  partId: DronePartId;
  text: string;
  /** Assembly the part was refused in; once it changes the reason is out of date. */
  assembly: FreeAssemblyState;
}

export interface WiringFeedback {
  type: "error" | "success";
  text: string;
}

const DOCKED_LAYERS: StackLayerOffsets = { upper: [0, 0, 0], lower: [0, 0, 0] };
export const areStackLayersDocked = (layers: StackLayerOffsets) => [...layers.upper, ...layers.lower].every((value) => value === 0);

/** The clean soldering view is on only while a fastened stack is being wired. */
export function selectSolderViewClear(state: { solderFocus: boolean; activeSection: PanelSection; assembly: FreeAssemblyState; stackLayers: StackLayerOffsets }): boolean {
  return state.solderFocus && state.activeSection === "wiring" && isStackInstalled(state.assembly) && areStackLayersDocked(state.stackLayers);
}
export const getOperationContext = (layers: StackLayerOffsets): PartOperationContext => ({ stackDocked: areStackLayersDocked(layers) });

function describePartOperation(kind: PartOperationKind, id: DronePartId, aligned: boolean): string {
  const label = DRONE_PART_LABELS[id];
  const motor = isMotorPartId(id);
  if (isPropellerPartId(id)) {
    return kind === "fasten" ? `${label}: гайка затянута, винт не сорвётся с вала.` : `${label}: гайка откручена, пропеллер можно снять.`;
  }
  if (id === "battery") {
    if (kind === "tuck") return "Балансировочный разъём заправлен под ремень и не попадёт в пропеллеры.";
    return kind === "fasten" ? "Ремень затянут: аккумулятор не сдвигается. Заправьте балансировочный разъём." : "Ремень расстёгнут: аккумулятор можно снять.";
  }
  if (id === "vtx") {
    return kind === "attach" ? "Антенна прикручена к видеопередатчику: его можно включать." : "Антенна снята. Не подавайте питание на передатчик без антенны.";
  }
  if (id === "frame.top") {
    return kind === "fasten" ? "Верхняя пластина закреплена: рама закрыта, можно ставить аккумулятор." : "Крепёж верхней пластины снят.";
  }
  if (id === "stack.fc") {
    if (kind === "fasten") return "Стек закреплён: платы не касаются друг друга, стрелка FC вперёд, USB доступен.";
    if (kind === "unfasten") return "Крепёж стека снят. Припаянные провода и их укладка сохранены.";
    return aligned ? `${label}: стрелка смотрит вперёд, плату можно ставить на стек.` : `${label} развёрнут стрелкой назад.`;
  }
  if (kind === "threadlock") return `Фиксатор резьбы нанесён на винты: ${label}.`;
  if (kind === "fasten") return motor ? `${label} закреплён четырьмя винтами на фиксаторе резьбы.` : `${label} закреплён на нижней пластине комплектом винтов.`;
  if (kind === "unfasten") return `Крепёж снят: ${label} можно демонтировать.`;
  if (motor) return aligned ? `${label}: провода направлены к центру рамы, мотор можно ставить на луч.` : `${label} развёрнут проводами наружу.`;
  return aligned
    ? `${label}: площадка мотора смотрит наружу, луч можно ставить на раму.`
    : `${label} развёрнут площадкой мотора к центру рамы.`;
}

export interface FreeAssemblyStore {
  assembly: FreeAssemblyState;
  stackLayers: StackLayerOffsets;
  equipment: EquipmentSelection;
  configuring: boolean;
  selectedWireId: string | null;
  /** Node chosen in the wiring panel. Its installed part stays visible in the clean soldering view. */
  wiringPartId: SolderablePartId;
  setWiringPartId: (id: SolderablePartId) => void;
  pendingTarget: DroneConnectionTarget | null;
  wiringFeedback: WiringFeedback | null;
  assemblyFeedback: WiringFeedback | null;
  /** Last multimeter reading with the assembly it was taken on; a reading of another assembly is out of date. */
  probeFeedback: (WiringFeedback & { assembly: FreeAssemblyState }) | null;
  /** Part whose context card is open in the scene. */
  activePartId: DronePartId | null;
  selectPart: (id: DronePartId | null) => void;
  partRejection: PartRejection | null;
  dismissAssemblyFeedback: () => void;
  /** Section of the side panel that is shown; the others stay mounted but hidden. */
  activeSection: PanelSection;
  setActiveSection: (section: PanelSection) => void;
  /** Part under the pointer or keyboard focus, in the scene or in the parts list. */
  hoveredPartId: DronePartId | null;
  hoverPart: (id: DronePartId | null) => void;
  /** Leads to the recommended step: selects its part or opens the panel section it happens in. */
  showRecommendedStep: () => void;
  runPartOperation: (id: DronePartId) => void;
  choosePartOption: (id: DronePartId, optionId: string) => void;
  /** Ends a drag: installs on the part's own mount, otherwise returns it to the table. */
  dropPart: (id: DronePartId, point: { x: number; z: number }) => void;
  setEquipment: (category: EquipmentCategoryId, id: string) => void;
  startAssembly: () => void;
  togglePart: (id: DronePartId) => void;
  setPartInstalled: (id: DronePartId, installed: boolean, mountId?: MotorPartId) => void;
  togglePartLock: (id: DronePartId) => void;
  selectWire: (id: string | null) => void;
  selectWiringTarget: (target: DroneConnectionTarget) => void;
  solderSelectedWire: () => void;
  /** Harness whose routes are shown in the scene. */
  activeHarnessId: HarnessId | null;
  harnessFeedback: WiringFeedback | null;
  selectHarness: (id: HarnessId | null) => void;
  setHarnessRoute: (id: HarnessId, routeId: string | null) => void;
  toggleHarnessTie: (id: HarnessId) => void;
  /** The installed top plate is hidden for inspection; it stays mounted. */
  topPlateHidden: boolean;
  toggleTopPlateHidden: () => void;
  /** Preference for the clean soldering view. Applied only while the wiring section has a docked stack. */
  solderFocus: boolean;
  toggleSolderFocus: () => void;
  /** Labels every soldered pad in the scene with its signal. */
  schemeVisible: boolean;
  toggleScheme: () => void;
  /** Shows spin arrows over the motors in training. */
  motorDirectionsVisible: boolean;
  toggleMotorDirections: () => void;
  fitXt60Heatshrink: () => void;
  solderXt60Lead: (lead: Polarity, contact: Polarity) => void;
  insulateXt60: () => void;
  desolderXt60: () => void;
  insulateCapacitor: () => void;
  /** Puts the multimeter probes on two points of the power rail. */
  probe: (a: ProbePoint, b: ProbePoint, mode?: ProbeMode) => void;
  clearProbeFeedback: () => void;
  toggleCurrentLimiter: () => void;
  toggleFlightCheck: (check: FlightCheckId) => void;
  togglePower: () => void;
  startMotorTest: (id: MotorPartId) => void;
  stopMotorTest: () => void;
  confirmMotorDirection: (id: MotorPartId, observed: SpinDirection) => void;
  reverseMotorDirectionInEsc: (id: MotorPartId) => void;
  swapMotorPhaseWires: (id: MotorPartId) => void;
  setStackLayerPosition: (layer: StackLayer, value: Point3) => void;
  separateStackLayers: () => void;
  dockStackLayers: () => void;
  reset: () => void;
  resetWiring: () => void;
  resetElectricalState: () => void;
  /** Steps that undo can return to, oldest first. */
  history: AssemblySnapshot[];
  /** State before a continuous gesture began; the gesture becomes one undo step when it ends. */
  historyGroup: AssemblySnapshot | null;
  beginHistoryGroup: () => void;
  endHistoryGroup: () => void;
  undo: () => void;
  /** The stack model changed: its pads differ, so the wiring starts over. */
  changeStack: () => void;
  /** Training or exam; chosen with the equipment and fixed for the whole build. */
  mode: AssemblyMode;
  setMode: (mode: AssemblyMode) => void;
  /** Refused actions of this build; undo leaves them in place. */
  mistakes: MistakeEntry[];
  /** Last refusal, so pressing the same blocked button again is not counted twice. */
  lastRefusal: { key: string; assembly: FreeAssemblyState } | null;
  timer: AssemblyTimer;
  pauseTimer: () => void;
  resumeTimer: () => void;
  summaryDismissed: boolean;
  lastAttempt: AssemblyAttempt | null;
  dismissSummary: () => void;
  reopenSummary: () => void;
  /** Visible warning when the browser cannot save or restore the build. */
  persistenceNotice: string | null;
  dismissPersistenceNotice: () => void;
}

const { session: savedSession, discarded } = loadSession();
if (savedSession) useStackStore.setState({ selectedStackId: savedSession.stackId });

function takeSnapshot(state: Pick<FreeAssemblyStore, "assembly" | "stackLayers">): AssemblySnapshot {
  return { assembly: state.assembly, stackLayers: state.stackLayers };
}

/** The clock starts with the first change to the drone and stops once it is ready to fly. */
function advanceTimer(timer: AssemblyTimer, assembly: FreeAssemblyState, now: number): AssemblyTimer {
  if (isDroneFlightReady(assembly)) return finishAssemblyTimer(timer, now);
  if (timer.finished) return resumeAssemblyTimer({ ...timer, finished: false }, now);
  return startAssemblyTimer(timer, now);
}

const NEW_BUILD_JOURNAL = { mistakes: [], lastRefusal: null, timer: createAssemblyTimer(), summaryDismissed: false } satisfies Partial<FreeAssemblyStore>;

function previousAttempt(state: Pick<FreeAssemblyStore, "timer" | "mode" | "mistakes" | "lastAttempt">): AssemblyAttempt | null {
  return state.timer.finished ? createAssemblyAttempt(state) : state.lastAttempt;
}

export const useFreeAssemblyStore = create<FreeAssemblyStore>()((rawSet, get) => {
  /** Records the previous drone as an undo step whenever an action changes it, and keeps the build clock going. */
  const set = (partial: Partial<FreeAssemblyStore>) => {
    const previous = get();
    rawSet(partial);
    const next = get();
    if (next.assembly === previous.assembly && next.stackLayers === previous.stackLayers) return;
    if (!("timer" in partial)) {
      const timer = advanceTimer(next.timer, next.assembly, Date.now());
      if (timer !== next.timer) rawSet({ timer });
    }
    if ("history" in partial || previous.historyGroup) return;
    rawSet({ history: pushHistory(previous.history, takeSnapshot(previous)) });
  };

  /** Text of a refusal for the current mode, plus the journal with the mistake logged once. */
  const refuse = (reason: BlockReason, subject: string): { text: string; journal: Pick<FreeAssemblyStore, "mistakes" | "lastRefusal"> } => {
    const state = get();
    const key = `${reason.type}|${subject}|${reason.problem}`;
    const repeated = state.lastRefusal?.key === key && state.lastRefusal.assembly === state.assembly;
    const mistakes = repeated ? state.mistakes : recordMistake(state.mistakes, reason, subject, readAssemblyTimer(state.timer, Date.now()));
    return { text: describeBlockReason(reason, state.mode), journal: { mistakes, lastRefusal: { key, assembly: state.assembly } } };
  };

  const refuseWiring = (reason: BlockReason | null, subject: string, fallback: string) => {
    if (!reason) {
      set({ wiringFeedback: { type: "error", text: fallback } });
      return;
    }
    const { text, journal } = refuse(reason, subject);
    set({ ...journal, wiringFeedback: { type: "error", text } });
  };

  /** Refuses to slide the boards of a secured stack; true when refused. */
  const refuseStackMove = (): boolean => {
    const reason = getStackLayerMoveBlockReason(get().assembly);
    if (!reason) return false;
    const { text, journal } = refuse(reason, DRONE_PART_LABELS["stack.fc"]);
    set({ ...journal, assemblyFeedback: { type: "error", text } });
    return true;
  };

  return {
    assembly: savedSession?.assembly ?? createFreeAssemblyState(),
    stackLayers: savedSession?.stackLayers ?? DOCKED_LAYERS,
    equipment: savedSession?.equipment ?? createDefaultEquipment(),
    configuring: savedSession?.configuring ?? true,
    mode: savedSession?.mode ?? "training",
    mistakes: savedSession?.mistakes ?? [],
    lastRefusal: null,
    timer: savedSession?.timer ?? createAssemblyTimer(),
    summaryDismissed: savedSession?.summaryDismissed ?? false,
    lastAttempt: savedSession?.lastAttempt ?? null,
    persistenceNotice: discarded
      ? "Сохранённая сборка не подошла к текущей версии тренажёра и была сброшена. Новая сборка сохраняется автоматически."
      : null,
    dismissPersistenceNotice: () => set({ persistenceNotice: null }),
    setMode: (mode) => {
      const state = get();
      if (state.configuring && state.mode !== mode) set({ mode });
    },
    pauseTimer: () => {
      const timer = pauseAssemblyTimer(get().timer, Date.now());
      if (timer !== get().timer) rawSet({ timer });
    },
    resumeTimer: () => {
      const timer = resumeAssemblyTimer(get().timer, Date.now());
      if (timer !== get().timer) rawSet({ timer });
    },
    dismissSummary: () => set({ summaryDismissed: true }),
    reopenSummary: () => set({ summaryDismissed: false }),
    history: [],
    historyGroup: null,
    selectedWireId: null,
    wiringPartId: "camera",
    pendingTarget: null,
    wiringFeedback: null,
    assemblyFeedback: null,
    probeFeedback: null,
    activePartId: null,
    activeHarnessId: null,
    harnessFeedback: null,
    topPlateHidden: false,
    solderFocus: false,
    schemeVisible: false,
    toggleScheme: () => set({ schemeVisible: !get().schemeVisible }),
    motorDirectionsVisible: false,
    toggleMotorDirections: () => set({ motorDirectionsVisible: !get().motorDirectionsVisible }),
    selectPart: (id) => set({ activePartId: id, partRejection: null }),
    partRejection: null,
    dismissAssemblyFeedback: () => { if (get().assemblyFeedback) set({ assemblyFeedback: null }); },
    activeSection: savedSession?.activeSection ?? "parts",
    setActiveSection: (section) => set({ activeSection: section, assembly: stopMotorTest(get().assembly) }),
    hoveredPartId: null,
    hoverPart: (id) => { if (get().hoveredPartId !== id) set({ hoveredPartId: id }); },
    showRecommendedStep: () => {
      const state = get();
      const { target } = getRecommendedAction(state.assembly, getOperationContext(state.stackLayers));
      if (!target) return;
      if (target.kind === "part") set({ activeSection: "parts", activePartId: target.partId, partRejection: null });
      else if (target.kind === "harness") set({ activeSection: "harness", activeHarnessId: target.harnessId, harnessFeedback: null });
      else set({ activeSection: target.kind });
    },
    runPartOperation: (id) => {
      const state = get();
      const context = getOperationContext(state.stackLayers);
      const operation = getPartOperation(state.assembly, id, context);
      if (!operation.action) return;
      const assembly = applyPartOperation(state.assembly, id, operation.action.kind, context);
      if (assembly === state.assembly) {
        if (!operation.blockReason) {
          set({ assemblyFeedback: { type: "error", text: "Операция сейчас недоступна." } });
          return;
        }
        const { text, journal } = refuse(operation.blockReason, DRONE_PART_LABELS[id]);
        set({ ...journal, assemblyFeedback: { type: "error", text } });
        return;
      }
      const next = getPartOperation(assembly, id, context);
      const wrongFastening = operation.action.kind === "fasten" && next.pending ? next.blockReason : null;
      if (wrongFastening) {
        // The screws went in, but they are the wrong ones: the action is done and is still a mistake.
        const { text, journal } = refuse(wrongFastening, DRONE_PART_LABELS[id]);
        set({ ...journal, assembly, partRejection: null, activePartId: id, assemblyFeedback: { type: "error", text } });
        return;
      }
      const text = state.mode === "exam" && operation.action.kind === "rotate"
        ? `${DRONE_PART_LABELS[id]} повёрнут.`
        : describePartOperation(operation.action.kind, id, assembly.parts[id].orientation === 0);
      set({ assembly, partRejection: null, activePartId: next.pending ? id : null, assemblyFeedback: { type: "success", text } });
    },
    choosePartOption: (id, optionId) => {
      const state = get();
      const assembly = choosePartOption(state.assembly, id, optionId);
      if (assembly !== state.assembly) set({ assembly, assemblyFeedback: null });
    },
    dropPart: (id, point) => {
      const state = get();
      if (isPropellerPartId(id)) {
        const motorId = resolvePropellerDrop(point);
        state.setPartInstalled(id, motorId !== null, motorId ?? undefined);
        return;
      }
      if (resolveDronePartDrop(id, point)) {
        state.setPartInstalled(id, true);
        return;
      }
      const wrongMount = getWrongMountDropReason(state.assembly, id, point);
      if (!wrongMount) {
        state.setPartInstalled(id, false);
        return;
      }
      const { text, journal } = refuse(wrongMount, DRONE_PART_LABELS[id]);
      set({ ...journal, assemblyFeedback: { type: "error", text } });
    },
    setEquipment: (category, id) => {
      const option = getEquipmentOption(category, id);
      set({ equipment: { ...get().equipment, [category]: option.id } });
    },
    startAssembly: () => set({
      ...NEW_BUILD_JOURNAL,
      lastAttempt: previousAttempt(get()),
      assembly: createFreeAssemblyState(),
      stackLayers: DOCKED_LAYERS,
      history: [],
      historyGroup: null,
      configuring: false,
      selectedWireId: null,
      wiringPartId: "camera",
      pendingTarget: null,
      wiringFeedback: null,
      assemblyFeedback: null,
      activePartId: null,
      partRejection: null,
      activeSection: "parts",
      hoveredPartId: null,
      activeHarnessId: null,
      harnessFeedback: null,
      topPlateHidden: false,
      solderFocus: false,
      motorDirectionsVisible: false,
    }),
    togglePart: (id) => get().setPartInstalled(id, !get().assembly.parts[id].installed),
    setPartInstalled: (id, installed, mountId) => {
      const state = get();
      const mount = isPropellerPartId(id) ? mountId ?? getDefaultPropellerMount(id) : undefined;
      const blockReason = installed
        ? getDronePartBlockReason(state.assembly, id, mount)
        : getDronePartRemovalBlockReason(state.assembly, id);
      if (blockReason) {
        // A rejected part must not take the card away from a part that still waits for its own operation.
        const cardBusy = state.activePartId !== null && getPartOperation(state.assembly, state.activePartId).pending;
        const { text, journal } = refuse(blockReason, DRONE_PART_LABELS[id]);
        // Otherwise the refused part gets the card, so the reason stays readable after the message fades.
        set({
          ...journal,
          assemblyFeedback: { type: "error", text },
          activePartId: cardBusy ? state.activePartId : id,
          partRejection: { partId: id, text, assembly: state.assembly },
        });
        return;
      }
      const assembly = setDronePartInstalled(state.assembly, id, installed, mount);
      const selectedWireId = state.selectedWireId && isStackInstalled(assembly) && isDroneWireOwnerInstalled(assembly, state.selectedWireId)
        ? state.selectedWireId
        : null;
      const selectionCleared = selectedWireId !== state.selectedWireId;
      set({
        assembly,
        activePartId: getPartOperation(assembly, id).pending ? id : state.activePartId,
        partRejection: assembly === state.assembly ? state.partRejection : null,
        selectedWireId,
        pendingTarget: selectionCleared ? null : state.pendingTarget,
        stackLayers: installed ? state.stackLayers : {
          upper: assembly.parts["stack.fc"].installed ? state.stackLayers.upper : DOCKED_LAYERS.upper,
          lower: assembly.parts["stack.esc"].installed ? state.stackLayers.lower : DOCKED_LAYERS.lower,
        },
        wiringFeedback: selectionCleared ? null : state.wiringFeedback,
        topPlateHidden: state.topPlateHidden && assembly.parts["frame.top"].installed,
        assemblyFeedback: assembly === state.assembly ? null : {
          type: "success",
          text: installed ? `Установка: ${DRONE_PART_LABELS[id]}. Защитный замок включён.` : `Демонтаж: ${DRONE_PART_LABELS[id]}. Зависимые детали и соединения также сброшены.`,
        },
      });
    },
    togglePartLock: (id) => {
      const state = get();
      const part = state.assembly.parts[id];
      if (!part.installed) return;
      set({ assembly: setDronePartLocked(state.assembly, id, !part.locked), assemblyFeedback: null });
    },
    selectWire: (id) => {
      if (!id) {
        set({ selectedWireId: null, pendingTarget: null, wiringFeedback: null });
        return;
      }
      const state = get();
      const config = getFlightStack(useStackStore.getState().selectedStackId);
      const wire = getDroneWireDefinitions(config).find((item) => item.id === id);
      if (!wire || !isStackInstalled(state.assembly) || !isDroneWireOwnerInstalled(state.assembly, id)) return;
      set({ selectedWireId: id, wiringPartId: wire.partId, pendingTarget: null, wiringFeedback: null });
    },
    setWiringPartId: (id) => {
      const state = get();
      if (state.wiringPartId === id) return;
      set({ wiringPartId: id, selectedWireId: null, pendingTarget: null, wiringFeedback: null });
    },
    selectWiringTarget: (target) => {
      if (!get().selectedWireId) return;
      set({ pendingTarget: target, wiringFeedback: null });
    },
    solderSelectedWire: () => {
      const state = get();
      if (!areStackLayersDocked(state.stackLayers) || !state.selectedWireId) return;
      const config = getFlightStack(useStackStore.getState().selectedStackId);
      const wire = getDroneWireDefinitions(config).find((item) => item.id === state.selectedWireId);
      if (!wire) return;
      const reason = getWireSolderBlockReason(state.assembly, {
        signal: wire.signal,
        purpose: wire.purpose,
        targetLabel: getDroneTargetLabel(wire.target),
        chosenLabel: state.pendingTarget ? getDroneTargetLabel(state.pendingTarget) : null,
        matches: state.pendingTarget !== null && droneTargetsEqual(state.pendingTarget, wire.target),
      });
      if (reason) {
        const { text, journal } = refuse(reason, wire.signal);
        set({ ...journal, wiringFeedback: { type: "error", text } });
        return;
      }
      set({
        assembly: solderDroneWire(state.assembly, wire.id),
        pendingTarget: null,
        wiringFeedback: { type: "success", text: `${wire.signal} припаян к ${getDroneTargetLabel(wire.target)}. Соединение можно осмотреть в 3D.` },
      });
    },
    fitXt60Heatshrink: () => {
      const state = get();
      const assembly = fitXt60Heatshrink(state.assembly);
      if (assembly !== state.assembly) {
        set({ assembly, wiringFeedback: { type: "success", text: "Термоусадка надета на оба силовых провода и сдвинута от места пайки." } });
        return;
      }
      refuseWiring(getPowerLeadBlockReason(state.assembly, "heatshrink"), "Разъём XT60", "Термоусадка уже надета.");
    },
    solderXt60Lead: (lead, contact) => {
      const state = get();
      const assembly = solderXt60Lead(state.assembly, lead, contact);
      if (assembly === state.assembly) {
        refuseWiring(getXt60LeadBlockReason(state.assembly, lead, contact), "Разъём XT60", "Этот провод уже припаян к разъёму.");
        return;
      }
      set({ assembly, wiringFeedback: { type: "success", text: `${XT60_LEAD_LABELS[lead]} провод припаян к контакту «${XT60_CONTACT_LABELS[contact]}» разъёма XT60.` } });
    },
    insulateXt60: () => {
      const state = get();
      const assembly = insulateXt60(state.assembly);
      if (assembly !== state.assembly) {
        set({ assembly, wiringFeedback: { type: "success", text: "Термоусадка усажена на контакты XT60: плюс и минус изолированы друг от друга." } });
        return;
      }
      refuseWiring(getPowerLeadBlockReason(state.assembly, "insulate"), "Разъём XT60", "Контакты уже закрыты термоусадкой.");
    },
    desolderXt60: () => {
      const state = get();
      const assembly = desolderXt60(state.assembly);
      if (assembly !== state.assembly) {
        set({ assembly, wiringFeedback: { type: "success", text: "Провода отпаяны от разъёма XT60. Наденьте термоусадку и припаяйте их заново." } });
        return;
      }
      refuseWiring(getPowerLeadBlockReason(state.assembly, "desolder"), "Разъём XT60", "Провода не припаяны к разъёму.");
    },
    insulateCapacitor: () => {
      const state = get();
      const assembly = insulateCapacitor(state.assembly);
      if (assembly !== state.assembly) {
        set({ assembly, wiringFeedback: { type: "success", text: "Выводы конденсатора изолированы: плюс и минус не замкнутся на раму." } });
        return;
      }
      refuseWiring(getCapacitorInsulationBlockReason(state.assembly), DRONE_PART_LABELS.capacitor, "Выводы уже изолированы.");
    },
    selectHarness: (id) => set({ activeHarnessId: id, harnessFeedback: null }),
    setHarnessRoute: (id, routeId) => {
      const state = get();
      const assembly = setHarnessRoute(state.assembly, id, routeId);
      if (assembly === state.assembly) {
        const reason = getHarnessRouteBlockReason(state.assembly, id);
        if (!reason) return;
        const { text, journal } = refuse(reason, HARNESS_LABELS[id]);
        set({ ...journal, activeHarnessId: id, harnessFeedback: { type: "error", text } });
        return;
      }
      const route = getHarnessRoute(assembly, id);
      if (route?.defect) {
        const { text, journal } = refuse(route.defect, HARNESS_LABELS[id]);
        set({ ...journal, assembly, activeHarnessId: id, harnessFeedback: { type: "error", text } });
        return;
      }
      const laidText = state.mode === "exam"
        ? `${HARNESS_LABELS[id]} уложен по выбранной трассе.`
        : `${HARNESS_LABELS[id]} уложен без натяжения и не мешает другим узлам. Закрепите его стяжкой.`;
      set({ assembly, activeHarnessId: id, harnessFeedback: route ? { type: "success", text: laidText } : null });
    },
    toggleHarnessTie: (id) => {
      const state = get();
      const tied = !state.assembly.harnesses[id].tied;
      const assembly = setHarnessTied(state.assembly, id, tied);
      if (assembly !== state.assembly) {
        set({ assembly, harnessFeedback: { type: "success", text: tied ? `${HARNESS_LABELS[id]} закреплён стяжкой.` : `Стяжка срезана: ${HARNESS_LABELS[id].toLowerCase()} можно уложить заново.` } });
        return;
      }
      const reason = getHarnessTieBlockReason(state.assembly, id, tied);
      if (!reason) {
        set({ harnessFeedback: { type: "error", text: "Операция сейчас недоступна." } });
        return;
      }
      const { text, journal } = refuse(reason, HARNESS_LABELS[id]);
      set({ ...journal, harnessFeedback: { type: "error", text } });
    },
    toggleTopPlateHidden: () => {
      const state = get();
      if (!state.assembly.parts["frame.top"].installed) return;
      set({ topPlateHidden: !state.topPlateHidden });
    },
    toggleSolderFocus: () => {
      const state = get();
      const solderFocus = !state.solderFocus;
      set({
        solderFocus,
        activePartId: solderFocus ? null : state.activePartId,
        partRejection: solderFocus ? null : state.partRejection,
        hoveredPartId: solderFocus ? null : state.hoveredPartId,
      });
    },
    clearProbeFeedback: () => {
      if (get().probeFeedback) set({ probeFeedback: null });
    },
    probe: (a, b, mode = "continuity") => {
      const state = get();
      if (!areStackLayersDocked(state.stackLayers)) return;
      const blocked = getMultimeterBlockReason(state.assembly, mode, [a, b]);
      if (blocked) {
        if (!blocked.type) {
          set({ probeFeedback: { type: "error", text: describeBlockReason(blocked, state.mode), assembly: state.assembly } });
          return;
        }
        const { text, journal } = refuse(blocked, "Мультиметр");
        set({ ...journal, probeFeedback: { type: "error", text, assembly: state.assembly } });
        return;
      }
      if (mode === "voltage") {
        const cells = getPowerSpecs(state.equipment).batteryCells;
        const volts = readProbeVoltage(state.assembly, a, b, cells);
        if (volts === null) {
          set({ probeFeedback: { type: "error", text: "Поставьте щупы на две разные точки.", assembly: state.assembly } });
          return;
        }
        const heard = describeVoltageReading(a, b, volts);
        const fcPoint = a.startsWith("fc.") || b.startsWith("fc.");
        const meaning = state.mode === "exam"
          ? ""
          : state.assembly.poweredOn
            ? volts > 0
              ? fcPoint
                ? " Аккумулятор подключён: на площадках FC есть напряжение."
                : " Аккумулятор подключён: это напряжение силовой шины."
              : " Между выбранными точками нет разности потенциалов."
            : " Аккумулятор отключён: на щупах 0 В.";
        set({ probeFeedback: { type: "success", text: `${heard}${meaning}`, assembly: state.assembly } });
        return;
      }
      if (mode === "resistance") {
        const ohms = readProbeResistance(state.assembly, a, b);
        if (ohms === null) {
          set({ probeFeedback: { type: "error", text: "Поставьте щупы на две разные точки без питания.", assembly: state.assembly } });
          return;
        }
        const heard = describeResistanceReading(a, b, ohms);
        const meaning = state.mode === "exam"
          ? ""
          : !Number.isFinite(ohms)
            ? " Проводимости нет: цепь разомкнута."
            : ohms <= 0.5
              ? " Щупы на одной цепи: сопротивление близко к нулю."
              : " Сопротивление цепи в норме для этой проверки.";
        set({ probeFeedback: { type: "success", text: `${heard}${meaning}`, assembly: state.assembly } });
        return;
      }
      if (mode === "current") {
        const amps = readProbeCurrent(state.assembly, a, b);
        if (amps === null) {
          set({ probeFeedback: { type: "error", text: "Для измерения тока поставьте щупы в разрыв между XT60 и ESC на одном проводе.", assembly: state.assembly } });
          return;
        }
        const heard = describeCurrentReading(a, b, amps);
        const meaning = state.mode === "exam"
          ? ""
          : !state.assembly.poweredOn
            ? " Аккумулятор отключён: тока в цепи нет."
            : state.assembly.testingMotorId
              ? " Мотор вращается: это ток нагрузки."
              : " Питание подано, моторы стоят: это ток холостого хода.";
        set({ probeFeedback: { type: "success", text: `${heard}${meaning}`, assembly: state.assembly } });
        return;
      }
      const beep = readProbeContinuity(state.assembly, a, b);
      if (beep === null) {
        set({ probeFeedback: { type: "error", text: "Поставьте щупы на две разные точки.", assembly: state.assembly } });
        return;
      }
      const reading = readProbe(state.assembly, a, b);
      if (reading?.fault) {
        const { text, journal } = refuse(reading.fault, "Силовая цепь");
        set({ ...journal, probeFeedback: { type: "error", text, assembly: state.assembly } });
        return;
      }
      const assembly = reading?.passed && reading.check ? applyProbe(state.assembly, a, b) : state.assembly;
      const heard = describeProbeReading(a, b, beep);
      // An exam reports only what the meter does; reading it is the skill being tested.
      const meaning = state.mode === "exam"
        ? ""
        : reading?.check === "polarity" && reading.passed
          ? " Плюс разъёма приходит на плюс платы: полярность верная."
          : reading?.check === "continuity" && reading.passed
            ? " Между плюсом и минусом питания замыкания нет."
            : reading
              ? " Так и должно быть, но эта пара точек не закрывает ни одну из двух проверок."
              : beep
                ? " Между щупами есть проводимость."
                : " Между щупами проводимости нет.";
      set({ assembly, probeFeedback: { type: "success", text: `${heard}${meaning}`, assembly } });
    },
    toggleCurrentLimiter: () => {
      const state = get();
      const assembly = setCurrentLimiter(state.assembly, !state.assembly.limiterFitted);
      if (assembly !== state.assembly) {
        set({ assembly });
        return;
      }
      const reason = getCurrentLimiterBlockReason(state.assembly);
      if (!reason) return;
      const { text, journal } = refuse(reason, "Ограничитель тока");
      set({ ...journal, assemblyFeedback: { type: "error", text } });
    },
    toggleFlightCheck: (check) => {
      if (!areStackLayersDocked(get().stackLayers)) return;
      set({ assembly: toggleDroneFlightCheck(get().assembly, check) });
    },
    togglePower: () => {
      const state = get();
      if (!areStackLayersDocked(state.stackLayers)) return;
      const stack = getFlightStack(useStackStore.getState().selectedStackId);
      const compatibilityReason = state.assembly.poweredOn ? null : getEquipmentCompatibilityReason(state.equipment, stack.model, stack.vtxProtocol);
      if (compatibilityReason) {
        const { text, journal } = refuse(compatibilityReason, DRONE_PART_LABELS.battery);
        set({ ...journal, assemblyFeedback: { type: "error", text } });
        return;
      }
      if (state.assembly.poweredOn) {
        set({ assembly: toggleDronePower(state.assembly) });
        return;
      }
      const outcome = getPowerOnOutcome(state.assembly);
      if (outcome.kind === "on") {
        set({ assembly: toggleDronePower(state.assembly) });
        return;
      }
      if (!outcome.reason) return;
      const { text, journal } = refuse(outcome.reason, DRONE_PART_LABELS.battery);
      set({ ...journal, assemblyFeedback: { type: "error", text } });
    },
    ...createMotorActions({ get, set, refuse }),
    setStackLayerPosition: (layer, value) => {
      const state = get();
      if (refuseStackMove()) return;
      const current = state.stackLayers[layer];
      if (current.every((coordinate, index) => coordinate === value[index])) return;
      set({
        stackLayers: { ...state.stackLayers, [layer]: value },
        assembly: { ...state.assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, motorDirectionChecks: createMotorDirectionChecks(), testingMotorId: null, poweredOn: false },
      });
    },
    separateStackLayers: () => {
      const state = get();
      if (refuseStackMove()) return;
      set({
        stackLayers: { upper: [0, 1.6, 0], lower: [0, 0, 0] },
        assembly: { ...state.assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, motorDirectionChecks: createMotorDirectionChecks(), testingMotorId: null, poweredOn: false },
      });
    },
    dockStackLayers: () => {
      if (areStackLayersDocked(get().stackLayers)) return;
      set({
        stackLayers: DOCKED_LAYERS,
        assembly: { ...get().assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, motorDirectionChecks: createMotorDirectionChecks(), testingMotorId: null, poweredOn: false },
      });
    },
    reset: () => set({
      ...NEW_BUILD_JOURNAL,
      lastAttempt: previousAttempt(get()),
      assembly: createFreeAssemblyState(),
      stackLayers: DOCKED_LAYERS,
      history: [],
      historyGroup: null,
      configuring: true,
      selectedWireId: null,
      wiringPartId: "camera",
      pendingTarget: null,
      wiringFeedback: null,
      assemblyFeedback: null,
      activePartId: null,
      partRejection: null,
      activeSection: "parts",
      hoveredPartId: null,
      activeHarnessId: null,
      harnessFeedback: null,
      topPlateHidden: false,
      solderFocus: false,
      motorDirectionsVisible: false,
    }),
    resetWiring: () => set({
      assembly: {
        ...get().assembly,
        ...createWiringState(),
        flightChecks: createFlightChecks(),
        polarityChecked: false,
        continuityChecked: false,
        powerTested: false,
        motorDirectionChecks: createMotorDirectionChecks(),
        testingMotorId: null,
        poweredOn: false,
      },
      selectedWireId: null,
      pendingTarget: null,
      wiringFeedback: null,
    }),
    resetElectricalState: () => set({
      assembly: { ...get().assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, motorDirectionChecks: createMotorDirectionChecks(), testingMotorId: null, poweredOn: false },
    }),
    beginHistoryGroup: () => {
      const state = get();
      if (!state.historyGroup) rawSet({ historyGroup: takeSnapshot(state) });
    },
    endHistoryGroup: () => {
      const state = get();
      const group = state.historyGroup;
      if (!group) return;
      const changed = group.assembly !== state.assembly || group.stackLayers !== state.stackLayers;
      rawSet({ historyGroup: null, history: changed ? pushHistory(state.history, group) : state.history });
    },
    undo: () => {
      const state = get();
      if (state.historyGroup) {
        state.endHistoryGroup();
        return get().undo();
      }
      const popped = popHistory(state.history);
      if (!popped) return;
      const { assembly, stackLayers } = popped.entry;
      set({
        history: popped.history,
        assembly: { ...assembly, poweredOn: false, testingMotorId: null },
        stackLayers,
        selectedWireId: null,
        pendingTarget: null,
        wiringFeedback: null,
        harnessFeedback: null,
        activePartId: null,
        partRejection: null,
        topPlateHidden: state.topPlateHidden && assembly.parts["frame.top"].installed,
        assemblyFeedback: { type: "success", text: "Последнее действие отменено." },
      });
    },
    changeStack: () => {
      const state = get();
      set({
        assembly: {
          ...state.assembly,
          ...createWiringState(),
          flightChecks: createFlightChecks(),
          polarityChecked: false,
          continuityChecked: false,
          powerTested: false,
          motorDirectionChecks: createMotorDirectionChecks(),
          testingMotorId: null,
          poweredOn: false,
        },
        stackLayers: DOCKED_LAYERS,
        history: [],
        historyGroup: null,
        selectedWireId: null,
        pendingTarget: null,
        wiringFeedback: null,
      });
    },
  };
});

useStackStore.subscribe((state, previous) => {
  if (state.selectedStackId !== previous.selectedStackId) useFreeAssemblyStore.getState().changeStack();
});

subscribeFreeAssemblyPersistence(useFreeAssemblyStore);
