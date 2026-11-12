import { create } from "zustand";
import {
  applyPartOperation,
  choosePartOption,
  completeDroneCheck,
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
  getHarnessBlockReason,
  getHarnessRoute,
  getHarnessTieBlockReason,
  getPowerLeadBlockReason,
  getWrongMountDropReason,
  insulateCapacitor,
  insulateXt60,
  isDroneWireOwnerInstalled,
  isMotorPartId,
  isPropellerPartId,
  resolvePropellerDrop,
  resolveDronePartDrop,
  isStackInstalled,
  isStackSecured,
  HARNESS_LABELS,
  setDronePartInstalled,
  setDronePartLocked,
  setHarnessRoute,
  setHarnessTied,
  solderDroneWire,
  solderXt60Lead,
  toggleDroneFlightCheck,
  toggleDronePower,
  type DronePartId,
  type DroneSafetyCheck,
  type FlightCheckId,
  type FreeAssemblyState,
  type HarnessId,
  type MotorPartId,
  type PartOperationContext,
  type PartOperationKind,
  type Polarity,
} from "../../../features/free-assembly/free-assembly.js";
import {
  droneTargetsEqual,
  getDroneTargetLabel,
  getDroneWireDefinitions,
  type DroneConnectionTarget,
} from "../config/drone-wiring";
import { getFlightStack, type Point3 } from "../config/flight-stacks";
import {
  createDefaultEquipment,
  getEquipmentOption,
  type EquipmentCategoryId,
  type EquipmentSelection,
} from "../config/drone-equipment";
import { useLessonStore } from "./lesson-store";

export type StackLayer = "upper" | "lower";
export interface StackLayerOffsets {
  upper: Point3;
  lower: Point3;
}
export const PANEL_SECTIONS = ["parts", "wiring", "harness", "launch"] as const;
export type PanelSection = (typeof PANEL_SECTIONS)[number];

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

interface FreeAssemblyStore {
  assembly: FreeAssemblyState;
  stackLayers: StackLayerOffsets;
  equipment: EquipmentSelection;
  configuring: boolean;
  selectedWireId: string | null;
  pendingTarget: DroneConnectionTarget | null;
  wiringFeedback: WiringFeedback | null;
  assemblyFeedback: WiringFeedback | null;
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
  fitXt60Heatshrink: () => void;
  solderXt60Lead: (lead: Polarity, contact: Polarity) => void;
  insulateXt60: () => void;
  desolderXt60: () => void;
  insulateCapacitor: () => void;
  completeCheck: (check: DroneSafetyCheck) => void;
  toggleFlightCheck: (check: FlightCheckId) => void;
  togglePower: () => void;
  setStackLayerPosition: (layer: StackLayer, value: Point3) => void;
  separateStackLayers: () => void;
  dockStackLayers: () => void;
  reset: () => void;
  resetWiring: () => void;
  resetElectricalState: () => void;
}

export const useFreeAssemblyStore = create<FreeAssemblyStore>()((set, get) => ({
  assembly: createFreeAssemblyState(),
  stackLayers: DOCKED_LAYERS,
  equipment: createDefaultEquipment(),
  configuring: true,
  selectedWireId: null,
  pendingTarget: null,
  wiringFeedback: null,
  assemblyFeedback: null,
  activePartId: null,
  activeHarnessId: null,
  harnessFeedback: null,
  topPlateHidden: false,
  selectPart: (id) => set({ activePartId: id, partRejection: null }),
  partRejection: null,
  dismissAssemblyFeedback: () => { if (get().assemblyFeedback) set({ assemblyFeedback: null }); },
  activeSection: "parts",
  setActiveSection: (section) => set({ activeSection: section }),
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
      set({ assemblyFeedback: { type: "error", text: operation.blockReason ?? "Операция сейчас недоступна." } });
      return;
    }
    const next = getPartOperation(assembly, id, context);
    set({
      assembly,
      partRejection: null,
      activePartId: next.pending ? id : null,
      assemblyFeedback: operation.action.kind === "fasten" && next.pending && next.blockReason
        ? { type: "error", text: next.blockReason }
        : { type: "success", text: describePartOperation(operation.action.kind, id, assembly.parts[id].orientation === 0) },
    });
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
    if (wrongMount) set({ assemblyFeedback: { type: "error", text: wrongMount } });
    else state.setPartInstalled(id, false);
  },
  setEquipment: (category, id) => {
    const option = getEquipmentOption(category, id);
    set({ equipment: { ...get().equipment, [category]: option.id } });
  },
  startAssembly: () => set({
    assembly: createFreeAssemblyState(),
    stackLayers: DOCKED_LAYERS,
    configuring: false,
    selectedWireId: null,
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
      // Otherwise the refused part gets the card, so the reason stays readable after the message fades.
      set({
        assemblyFeedback: { type: "error", text: blockReason },
        activePartId: cardBusy ? state.activePartId : id,
        partRejection: { partId: id, text: blockReason, assembly: state.assembly },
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
    const config = getFlightStack(useLessonStore.getState().selectedStackId);
    const wire = getDroneWireDefinitions(config).find((item) => item.id === id);
    if (!wire || !isStackInstalled(state.assembly) || !isDroneWireOwnerInstalled(state.assembly, id)) return;
    set({ selectedWireId: id, pendingTarget: null, wiringFeedback: null });
  },
  selectWiringTarget: (target) => {
    if (!get().selectedWireId) return;
    set({ pendingTarget: target, wiringFeedback: null });
  },
  solderSelectedWire: () => {
    const state = get();
    if (!areStackLayersDocked(state.stackLayers) || !state.selectedWireId) return;
    const config = getFlightStack(useLessonStore.getState().selectedStackId);
    const wire = getDroneWireDefinitions(config).find((item) => item.id === state.selectedWireId);
    if (!wire) return;
    if (!isStackSecured(state.assembly)) {
      set({ wiringFeedback: { type: "error", text: "Сначала установите крепёж стека в карточке полётного контроллера." } });
      return;
    }
    if (!state.pendingTarget) {
      set({ wiringFeedback: { type: "error", text: "Сначала выберите площадку на плате или в списке." } });
      return;
    }
    if (!droneTargetsEqual(state.pendingTarget, wire.target)) {
      set({ wiringFeedback: {
        type: "error",
        text: `${getDroneTargetLabel(state.pendingTarget)} не подходит для «${wire.signal}». ${wire.purpose} Правильная цель: ${getDroneTargetLabel(wire.target)}.`,
      } });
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
    set(assembly === state.assembly
      ? { wiringFeedback: { type: "error", text: getPowerLeadBlockReason(state.assembly, "heatshrink") ?? "Термоусадка уже надета." } }
      : { assembly, wiringFeedback: { type: "success", text: "Термоусадка надета на оба силовых провода и сдвинута от места пайки." } });
  },
  solderXt60Lead: (lead, contact) => {
    const state = get();
    const wireName = lead === "positive" ? "Красный провод — плюс аккумулятора" : "Чёрный провод — минус аккумулятора";
    if (lead !== contact) {
      set({ wiringFeedback: { type: "error", text: `${wireName}: его нельзя паять на контакт «${contact === "positive" ? "+" : "−"}». Переполюсовка сожжёт ESC.` } });
      return;
    }
    const assembly = solderXt60Lead(state.assembly, lead, contact);
    if (assembly === state.assembly) {
      set({ wiringFeedback: { type: "error", text: getPowerLeadBlockReason(state.assembly, "solder") ?? "Этот провод уже припаян к разъёму." } });
      return;
    }
    set({ assembly, wiringFeedback: { type: "success", text: `${wireName} припаян к контакту «${lead === "positive" ? "+" : "−"}» разъёма XT60.` } });
  },
  insulateXt60: () => {
    const state = get();
    const assembly = insulateXt60(state.assembly);
    set(assembly === state.assembly
      ? { wiringFeedback: { type: "error", text: getPowerLeadBlockReason(state.assembly, "insulate") ?? "Контакты уже закрыты термоусадкой." } }
      : { assembly, wiringFeedback: { type: "success", text: "Термоусадка усажена на контакты XT60: плюс и минус изолированы друг от друга." } });
  },
  desolderXt60: () => {
    const state = get();
    const assembly = desolderXt60(state.assembly);
    set(assembly === state.assembly
      ? { wiringFeedback: { type: "error", text: getPowerLeadBlockReason(state.assembly, "desolder") ?? "Провода не припаяны к разъёму." } }
      : { assembly, wiringFeedback: { type: "success", text: "Провода отпаяны от разъёма XT60. Наденьте термоусадку и припаяйте их заново." } });
  },
  insulateCapacitor: () => {
    const state = get();
    const assembly = insulateCapacitor(state.assembly);
    set(assembly === state.assembly
      ? { wiringFeedback: { type: "error", text: getCapacitorInsulationBlockReason(state.assembly) ?? "Выводы уже изолированы." } }
      : { assembly, wiringFeedback: { type: "success", text: "Выводы конденсатора изолированы: плюс и минус не замкнутся на раму." } });
  },
  selectHarness: (id) => set({ activeHarnessId: id, harnessFeedback: null }),
  setHarnessRoute: (id, routeId) => {
    const state = get();
    const assembly = setHarnessRoute(state.assembly, id, routeId);
    if (assembly === state.assembly) {
      const reason = state.assembly.harnesses[id].tied
        ? "Жгут закреплён стяжкой. Сначала срежьте стяжку."
        : getHarnessBlockReason(state.assembly, id);
      if (reason) set({ activeHarnessId: id, harnessFeedback: { type: "error", text: reason } });
      return;
    }
    const route = getHarnessRoute(assembly, id);
    set({
      assembly,
      activeHarnessId: id,
      harnessFeedback: !route
        ? null
        : route.defect
          ? { type: "error", text: route.defect }
          : { type: "success", text: `${HARNESS_LABELS[id]} уложен без натяжения и не мешает другим узлам. Закрепите его стяжкой.` },
    });
  },
  toggleHarnessTie: (id) => {
    const state = get();
    const tied = !state.assembly.harnesses[id].tied;
    const assembly = setHarnessTied(state.assembly, id, tied);
    set(assembly === state.assembly
      ? { harnessFeedback: { type: "error", text: getHarnessTieBlockReason(state.assembly, id, tied) ?? "Операция сейчас недоступна." } }
      : { assembly, harnessFeedback: { type: "success", text: tied ? `${HARNESS_LABELS[id]} закреплён стяжкой.` : `Стяжка срезана: ${HARNESS_LABELS[id].toLowerCase()} можно уложить заново.` } });
  },
  toggleTopPlateHidden: () => {
    const state = get();
    if (!state.assembly.parts["frame.top"].installed) return;
    set({ topPlateHidden: !state.topPlateHidden });
  },
  completeCheck: (check) => {
    if (!areStackLayersDocked(get().stackLayers)) return;
    set({ assembly: completeDroneCheck(get().assembly, check) });
  },
  toggleFlightCheck: (check) => {
    if (!areStackLayersDocked(get().stackLayers)) return;
    set({ assembly: toggleDroneFlightCheck(get().assembly, check) });
  },
  togglePower: () => {
    if (!areStackLayersDocked(get().stackLayers)) return;
    set({ assembly: toggleDronePower(get().assembly) });
  },
  setStackLayerPosition: (layer, value) => {
    const state = get();
    if (isStackSecured(state.assembly)) {
      set({ assemblyFeedback: { type: "error", text: "Стек закреплён. Сначала снимите крепёж стека в карточке полётного контроллера." } });
      return;
    }
    const current = state.stackLayers[layer];
    if (current.every((coordinate, index) => coordinate === value[index])) return;
    set({
      stackLayers: { ...state.stackLayers, [layer]: value },
      assembly: { ...state.assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, poweredOn: false },
    });
  },
  separateStackLayers: () => {
    const state = get();
    if (isStackSecured(state.assembly)) {
      set({ assemblyFeedback: { type: "error", text: "Стек закреплён. Сначала снимите крепёж стека в карточке полётного контроллера." } });
      return;
    }
    set({
      stackLayers: { upper: [0, 1.6, 0], lower: [0, 0, 0] },
      assembly: { ...state.assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, poweredOn: false },
    });
  },
  dockStackLayers: () => {
    if (areStackLayersDocked(get().stackLayers)) return;
    set({
      stackLayers: DOCKED_LAYERS,
      assembly: { ...get().assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, poweredOn: false },
    });
  },
  reset: () => set({
    assembly: createFreeAssemblyState(),
    stackLayers: DOCKED_LAYERS,
    configuring: true,
    selectedWireId: null,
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
  }),
  resetWiring: () => set({
    assembly: {
      ...get().assembly,
      ...createWiringState(),
      flightChecks: createFlightChecks(),
      polarityChecked: false,
      continuityChecked: false,
      powerTested: false,
      poweredOn: false,
    },
    selectedWireId: null,
    pendingTarget: null,
    wiringFeedback: null,
  }),
  resetElectricalState: () => set({
    assembly: { ...get().assembly, flightChecks: createFlightChecks(), polarityChecked: false, continuityChecked: false, powerTested: false, poweredOn: false },
  }),
}));
