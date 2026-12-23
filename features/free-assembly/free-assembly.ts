import { blockReason, type BlockReason } from "./mistakes.ts";

export const FRAME_ARM_IDS = ["frame.arm.0", "frame.arm.1", "frame.arm.2", "frame.arm.3"] as const;
export const MOTOR_PART_IDS = ["motor.0", "motor.1", "motor.2", "motor.3"] as const;
export const FRAME_PART_IDS = ["frame.bottom", ...FRAME_ARM_IDS, "frame.standoffs", "frame.sides", "frame.top"] as const;
export const STACK_PART_IDS = ["stack.hardware", "stack.esc", "stack.fc"] as const;
export const PROPELLER_PART_IDS = ["propeller.0", "propeller.1", "propeller.2", "propeller.3"] as const;
export const DRONE_PART_IDS = [
  ...FRAME_PART_IDS,
  ...MOTOR_PART_IDS,
  ...STACK_PART_IDS,
  "camera",
  "vtx",
  "receiver",
  "capacitor",
  "battery",
  ...PROPELLER_PART_IDS,
] as const;

export type DronePartId = (typeof DRONE_PART_IDS)[number];
export type FrameArmId = (typeof FRAME_ARM_IDS)[number];
export type MotorPartId = (typeof MOTOR_PART_IDS)[number];
export type PropellerPartId = (typeof PROPELLER_PART_IDS)[number];
/** Rotation seen from above: clockwise or counter-clockwise. */
export type SpinDirection = "cw" | "ccw";

/** Neighbouring motors spin in opposite directions, diagonal ones in the same. */
export const MOTOR_SPIN: Record<MotorPartId, SpinDirection> = { "motor.0": "cw", "motor.1": "ccw", "motor.2": "ccw", "motor.3": "cw" };
export const PROPELLER_SPIN: Record<PropellerPartId, SpinDirection> = { "propeller.0": "cw", "propeller.1": "ccw", "propeller.2": "ccw", "propeller.3": "cw" };
export const SPIN_LABELS: Record<SpinDirection, string> = { cw: "CW · по часовой", ccw: "CCW · против часовой" };
export type DronePartGroup = "frame" | "motors";
export type DroneSafetyCheck = "polarity" | "continuity";
export type AssemblyPoint3 = [number, number, number];

export const DRONE_PART_LABELS: Record<DronePartId, string> = {
  "frame.bottom": "Нижняя пластина",
  "frame.arm.0": "Луч 1",
  "frame.arm.1": "Луч 2",
  "frame.arm.2": "Луч 3",
  "frame.arm.3": "Луч 4",
  "frame.standoffs": "Стойки рамы",
  "frame.sides": "Боковины и крепление камеры",
  "frame.top": "Верхняя пластина",
  "motor.0": "Мотор 1",
  "motor.1": "Мотор 2",
  "motor.2": "Мотор 3",
  "motor.3": "Мотор 4",
  "stack.hardware": "Демпферы и изолирующие стойки",
  "stack.esc": "Плата ESC",
  "stack.fc": "Полётный контроллер",
  camera: "FPV-камера",
  vtx: "Видеопередатчик",
  receiver: "Приёмник",
  capacitor: "Конденсатор",
  battery: "Аккумулятор",
  "propeller.0": "Пропеллер 1",
  "propeller.1": "Пропеллер 2",
  "propeller.2": "Пропеллер 3",
  "propeller.3": "Пропеллер 4",
};

export interface DronePartLayout {
  target: AssemblyPoint3;
  table: AssemblyPoint3;
  tableScale: number;
  snapRadius: number;
  ghostCenter: AssemblyPoint3;
  ghostSize: AssemblyPoint3;
  ghostRotationY?: number;
}

const MOTOR_MOUNT_OFFSET = 3.1;
const motorMount = (index: number): [number, number] => [
  index < 2 ? MOTOR_MOUNT_OFFSET : -MOTOR_MOUNT_OFFSET,
  index % 2 === 0 ? MOTOR_MOUNT_OFFSET : -MOTOR_MOUNT_OFFSET,
];

const armLayout = (index: number, table: AssemblyPoint3): DronePartLayout => {
  const [x, z] = motorMount(index);
  return {
    target: [x / 2, 0, z / 2],
    table,
    tableScale: 0.55,
    snapRadius: 1.25,
    ghostCenter: [x / 2, 0.5, z / 2],
    ghostSize: [1.05, 0.7, 4.65],
    ghostRotationY: Math.atan2(x, z),
  };
};

const motorLayout = (index: number, table: AssemblyPoint3): DronePartLayout => {
  const [x, z] = motorMount(index);
  return {
    target: [x, 0.74, z],
    table,
    tableScale: 0.72,
    snapRadius: 1.15,
    ghostCenter: [x, 1.16, z],
    ghostSize: [1.05, 1.15, 1.05],
  };
};

/** Height of the propeller hub above the motor mount point. */
const PROPELLER_HUB_HEIGHT = 0.98;

const propellerLayout = (index: number, table: AssemblyPoint3): DronePartLayout => {
  const [x, z] = motorMount(index);
  return {
    target: [x, 0.74 + PROPELLER_HUB_HEIGHT, z],
    table,
    tableScale: 0.3,
    snapRadius: 1.15,
    ghostCenter: [x, 0.79 + PROPELLER_HUB_HEIGHT, z],
    ghostSize: [2.9, 0.3, 2.9],
  };
};

/**
 * Shared world-space layout for real drag-and-drop assembly and browser verification.
 * Table heights put the lowest point of each scaled model just above the table top (y = -0.03).
 */
export const DRONE_PART_LAYOUT: Record<DronePartId, DronePartLayout> = {
  "frame.bottom": { target: [0, 0, 0], table: [-4.65, -0.22, 0], tableScale: 0.58, snapRadius: 1.9, ghostCenter: [0, 0.42, 0], ghostSize: [3.95, 0.5, 2.9] },
  "frame.arm.0": armLayout(0, [-5.55, -0.2, -3.6]),
  "frame.arm.1": armLayout(1, [-3.55, -0.2, -3.75]),
  "frame.arm.2": armLayout(2, [-5.55, -0.2, 3.45]),
  "frame.arm.3": armLayout(3, [-3.55, -0.2, 3.65]),
  "frame.standoffs": { target: [0, 0, 0], table: [-1.45, -0.17, -4.55], tableScale: 0.38, snapRadius: 1.55, ghostCenter: [0, 1.15, 0], ghostSize: [3.05, 1.75, 2.2] },
  "frame.sides": { target: [0, 0, 0], table: [2.75, -0.36, -4.3], tableScale: 0.5, snapRadius: 1.45, ghostCenter: [0, 1.05, -0.92], ghostSize: [3.3, 0.9, 0.9] },
  "frame.top": { target: [0, 0, 0], table: [0.45, -1.03, -4.6], tableScale: 0.55, snapRadius: 1.55, ghostCenter: [0, 1.88, 0], ghostSize: [3.25, 0.45, 2.55] },
  "motor.0": motorLayout(0, [6.05, 0.04, -3.65]),
  "motor.1": motorLayout(1, [4.4, 0.04, -4.25]),
  "motor.2": motorLayout(2, [6.05, 0.04, 3.65]),
  "motor.3": motorLayout(3, [4.4, 0.04, 4.25]),
  "stack.hardware": { target: [0, 0, 0], table: [6.4, -0.28, 2.35], tableScale: 0.5, snapRadius: 1.5, ghostCenter: [0, 0.85, 0], ghostSize: [2.7, 0.95, 2.7] },
  "stack.esc": { target: [0, 0, 0], table: [4.35, -0.36, -1.15], tableScale: 0.55, snapRadius: 1.8, ghostCenter: [0, 0.78, 0], ghostSize: [3.35, 0.7, 3.35] },
  "stack.fc": { target: [0, 0, 0], table: [6.35, -0.63, -1.6], tableScale: 0.55, snapRadius: 1.8, ghostCenter: [0, 1.32, 0], ghostSize: [3.2, 0.8, 3.2] },
  camera: { target: [0, 1.28, -1.7], table: [4.45, 0.48, 2.25], tableScale: 1, snapRadius: 1.35, ghostCenter: [0, 1.28, -1.7], ghostSize: [1.25, 1, 1.15] },
  vtx: { target: [0.82, 1.08, 1.25], table: [1.85, 0.12, 4.35], tableScale: 1, snapRadius: 1.35, ghostCenter: [0.82, 1.45, 1.25], ghostSize: [1.15, 1.6, 1.05] },
  receiver: { target: [-0.88, 1, 1.25], table: [-0.35, 0.16, 4.5], tableScale: 1, snapRadius: 1.35, ghostCenter: [-0.88, 1.25, 1.25], ghostSize: [0.9, 1.1, 0.85] },
  capacitor: { target: [-1.2, 0.82, 1.65], table: [0.65, 0.08, 5.25], tableScale: 1, snapRadius: 1.25, ghostCenter: [-1.2, 0.82, 1.65], ghostSize: [0.6, 0.85, 0.6] },
  battery: { target: [0, 2.35, 0.25], table: [6.1, 0.35, 0.65], tableScale: 0.62, snapRadius: 1.55, ghostCenter: [0, 2.35, 0.25], ghostSize: [2.65, 1.05, 1.8] },
  "propeller.0": propellerLayout(0, [-6.3, -0.02, 5.1]),
  "propeller.1": propellerLayout(1, [-5.2, -0.02, 5.25]),
  "propeller.2": propellerLayout(2, [-2.6, -0.02, 5.2]),
  "propeller.3": propellerLayout(3, [-1.5, -0.02, 5.3]),
};

/** Half-extents of the workbench area that dragged parts and boards may not leave. */
export const ASSEMBLY_TABLE_BOUNDS = { x: 7.2, z: 5.8 } as const;

export function clampToAssemblyTable(point: { x: number; z: number }, scale = 1): { x: number; z: number } {
  const limitX = ASSEMBLY_TABLE_BOUNDS.x / scale;
  const limitZ = ASSEMBLY_TABLE_BOUNDS.z / scale;
  return {
    x: Math.min(limitX, Math.max(-limitX, point.x)),
    z: Math.min(limitZ, Math.max(-limitZ, point.z)),
  };
}

export function resolveDronePartDrop(id: DronePartId, point: { x: number; z: number }): boolean {
  const { target, snapRadius } = DRONE_PART_LAYOUT[id];
  return Math.hypot(point.x - target[0], point.z - target[2]) <= snapRadius;
}

export const DRONE_WIRE_IDS = [
  ...Array.from({ length: 4 }, (_, motor) => Array.from({ length: 3 }, (_, phase) => `motor:${motor}:${phase}`)).flat(),
  ...Array.from({ length: 3 }, (_, index) => `camera:${index}`),
  ...Array.from({ length: 4 }, (_, index) => `vtx:${index}`),
  ...Array.from({ length: 4 }, (_, index) => `receiver:${index}`),
  "capacitor:positive",
  "capacitor:negative",
  "xt60:positive",
  "xt60:negative",
] as const;

export const FLIGHT_CHECK_IDS = ["propellers", "battery", "control", "area"] as const;
export type FlightCheckId = (typeof FLIGHT_CHECK_IDS)[number];

export interface PartAssemblyState {
  installed: boolean;
  /** Protects an installed part from accidental removal; set on installation. */
  locked: boolean;
  /** Rotation about the vertical axis in degrees; only 0 fits the mount. */
  orientation?: number;
  fastenersInstalled?: boolean;
  /** Screw set picked for a motor; null until the user chooses one. */
  screwLength?: MotorScrewLength | null;
  threadlockerApplied?: boolean;
  /** Battery balance lead tucked under the strap, away from the propellers. */
  balanceLeadTucked?: boolean;
  /** VTX antenna screwed on; the transmitter must never be powered without it. */
  antennaInstalled?: boolean;
  /** Motor an installed propeller sits on; any motor with the same spin direction fits. */
  mountId?: MotorPartId | null;
}

export const MOTOR_SCREW_LENGTHS = ["m3x8", "m3x10"] as const;
export type MotorScrewLength = (typeof MOTOR_SCREW_LENGTHS)[number];
export const MOTOR_SCREW_LABELS: Record<MotorScrewLength, string> = { m3x8: "M3×8 мм", m3x10: "M3×10 мм" };
/** Arm thickness plus the thread depth of the motor base: anything longer reaches the winding. */
const MOTOR_SCREW_FIT: MotorScrewLength = "m3x8";

/** Parts that lie on the workbench turned the wrong way round at the start. */
const INITIAL_ORIENTATION: Record<FrameArmId | MotorPartId | "stack.fc", number> = {
  "stack.fc": 180,
  "frame.arm.0": 0,
  "frame.arm.1": 180,
  "frame.arm.2": 180,
  "frame.arm.3": 0,
  "motor.0": 180,
  "motor.1": 0,
  "motor.2": 0,
  "motor.3": 180,
};

export function isFrameArmId(id: DronePartId): id is FrameArmId {
  return (FRAME_ARM_IDS as readonly DronePartId[]).includes(id);
}

export function isPropellerPartId(id: DronePartId): id is PropellerPartId {
  return (PROPELLER_PART_IDS as readonly DronePartId[]).includes(id);
}

export function isMotorPartId(id: DronePartId): id is MotorPartId {
  return (MOTOR_PART_IDS as readonly DronePartId[]).includes(id);
}

function createPartState(id: DronePartId): PartAssemblyState {
  if (isFrameArmId(id)) return { installed: false, locked: false, orientation: INITIAL_ORIENTATION[id], fastenersInstalled: false };
  if (id === "frame.top") return { installed: false, locked: false, fastenersInstalled: false };
  if (id === "battery") return { installed: false, locked: false, fastenersInstalled: false, balanceLeadTucked: false };
  if (id === "vtx") return { installed: false, locked: false, antennaInstalled: false };
  if (isPropellerPartId(id)) return { installed: false, locked: false, fastenersInstalled: false, mountId: null };
  if (isMotorPartId(id)) return { installed: false, locked: false, orientation: INITIAL_ORIENTATION[id], fastenersInstalled: false, screwLength: null, threadlockerApplied: false };
  if (id === "stack.fc") return { installed: false, locked: false, orientation: INITIAL_ORIENTATION[id], fastenersInstalled: false };
  return { installed: false, locked: false };
}

/** Wire bundles that are laid along a route and tied down as one. */
export const HARNESS_IDS = [...MOTOR_PART_IDS, "camera", "vtx", "receiver", "power"] as const;
export type HarnessId = (typeof HARNESS_IDS)[number];

export const HARNESS_LABELS: Record<HarnessId, string> = {
  "motor.0": "Жгут мотора 1",
  "motor.1": "Жгут мотора 2",
  "motor.2": "Жгут мотора 3",
  "motor.3": "Жгут мотора 4",
  camera: "Жгут камеры",
  vtx: "Жгут видеопередатчика",
  receiver: "Жгут приёмника",
  power: "Силовой ввод",
};

export interface HarnessState {
  /** Route the bundle is laid along; null while it hangs loose. */
  routeId: string | null;
  tied: boolean;
}

export interface HarnessRoute {
  id: string;
  label: string;
  /** What is wrong with this route; null for the one that passes inspection. */
  defect: BlockReason | null;
  /** Point the bundle passes through and where its tie goes. */
  anchor: AssemblyPoint3;
}

const motorHarnessRoutes = (index: number): HarnessRoute[] => {
  const [x, z] = motorMount(index);
  const length = Math.hypot(x, z);
  const [sideX, sideZ] = [-z / length, x / length];
  return [
    {
      id: "taut",
      label: "Напрямую над лучом, внатяг",
      defect: routeDefect("Провод натянут.", "Вибрация или удар оторвут площадку.", "Оставьте небольшой запас длины и уложите провод по центру луча."),
      anchor: [0.45 * x + 0.85 * sideX, 0.95, 0.45 * z + 0.85 * sideZ],
    },
    { id: "arm", label: "По центру луча, с небольшим запасом", defect: null, anchor: [0.55 * x, 0.56, 0.55 * z] },
    {
      id: "loop",
      label: "Петлёй сбоку от луча",
      defect: routeDefect("Петля выступает за луч в зону пропеллера.", "Винт перерубит провод.", "Уложите провод по центру луча."),
      anchor: [0.7 * x - 0.95 * sideX, 0.62, 0.7 * z - 0.95 * sideZ],
    },
  ];
};

function routeDefect(problem: string, consequence: string, fix: string): BlockReason {
  return blockReason("harness-route", problem, consequence, fix);
}

/** Candidate routes of every harness; exactly one of each passes inspection. */
export const HARNESS_ROUTES: Record<HarnessId, HarnessRoute[]> = {
  "motor.0": motorHarnessRoutes(0),
  "motor.1": motorHarnessRoutes(1),
  "motor.2": motorHarnessRoutes(2),
  "motor.3": motorHarnessRoutes(3),
  camera: [
    {
      id: "over",
      label: "Поверх стойки, под верхнюю пластину",
      defect: routeDefect("Кабель попадает под верхнюю пластину.", "Её крепёж передавит провода.", "Проведите кабель коротко от камеры к площадкам FC."),
      anchor: [0.7, 1.86, -1.0],
    },
    { id: "short", label: "Коротко от камеры к площадкам FC", defect: null, anchor: [0, 1.33, -1.3] },
    {
      id: "loose",
      label: "Свободной петлёй перед рамой",
      defect: routeDefect("Провод болтается перед рамой.", "Он зацепится при аварии и оторвётся от площадок.", "Проведите кабель коротко от камеры к площадкам FC."),
      anchor: [-0.8, 1.05, -1.75],
    },
  ],
  vtx: [
    { id: "short", label: "Коротко к площадкам FC, вдоль задней стойки", defect: null, anchor: [0.45, 1.22, 1.05] },
    {
      id: "usb",
      label: "Через разъём USB полётного контроллера",
      defect: routeDefect("Жгут перекрывает USB.", "Плату не подключить к компьютеру для настройки.", "Проведите жгут вдоль задней стойки."),
      anchor: [1.35, 1.3, 0.35],
    },
    {
      id: "edge",
      label: "Внатяг через край платы",
      defect: routeDefect("Провод натянут и трётся об острый край платы.", "Изоляция перетрётся, и провод замкнёт на плату.", "Проведите жгут вдоль задней стойки."),
      anchor: [-0.1, 1.45, 1.75],
    },
  ],
  receiver: [
    {
      id: "side",
      label: "Петлёй сбоку от стека",
      defect: routeDefect("Провод болтается и закрывает боковой разъём платы.", "Петля зацепится, а к разъёму будет не подобраться.", "Уложите жгут коротко к площадкам FC."),
      anchor: [-1.4, 1.1, 0.4],
    },
    {
      id: "free",
      label: "Жгут уложен, антенны оставлены свободными",
      defect: routeDefect("Антенны не закреплены.", "Они попадут в пропеллеры, и связь ухудшится.", "Закрепите антенны на задней стойке."),
      anchor: [-1.45, 1.25, 1.9],
    },
    { id: "short", label: "Коротко к площадкам FC, антенны на задней стойке", defect: null, anchor: [-0.55, 1.2, 1.0] },
  ],
  power: [
    {
      id: "edge",
      label: "По кромке нижней пластины",
      defect: routeDefect("Оголённый участок у площадок касается карбона.", "Карбон проводит ток: возможно короткое замыкание.", "Уложите силовой провод коротко к площадкам питания."),
      anchor: [-0.75, 0.56, 2.2],
    },
    {
      id: "loop",
      label: "Свободной петлёй за рамой",
      defect: routeDefect("Силовой провод болтается за рамой.", "Он выступает в зону пропеллеров.", "Уложите силовой провод коротко к площадкам питания."),
      anchor: [0.9, 0.7, 2.5],
    },
    { id: "short", label: "Коротко к площадкам питания, вплотную к раме", defect: null, anchor: [0, 0.72, 1.9] },
  ],
};

/** Height at which route markers and the drag point float above the drone, clear of every part. */
export const HARNESS_MARKER_HEIGHT = 3.05;
export const HARNESS_SNAP_RADIUS = 0.38;
/** How far outside its markers, away from the frame centre, an unrouted drag point waits. */
const HARNESS_HOME_OFFSET = 1.4;

/** Where the drag point of a harness rests before any route is chosen. */
export function getHarnessHandleHome(id: HarnessId): AssemblyPoint3 {
  const anchors = HARNESS_ROUTES[id].map((route) => route.anchor);
  const centre = (axis: 0 | 2) => anchors.reduce((sum, anchor) => sum + anchor[axis], 0) / anchors.length;
  const [x, z] = [centre(0), centre(2)];
  const outward = 1 + HARNESS_HOME_OFFSET / Math.hypot(x, z);
  return [x * outward, HARNESS_MARKER_HEIGHT, z * outward];
}

/** Route whose marker lies under a dropped drag point, if any. */
export function resolveHarnessDrop(id: HarnessId, point: { x: number; z: number }): string | null {
  const hit = HARNESS_ROUTES[id].find((route) => Math.hypot(point.x - route.anchor[0], point.z - route.anchor[2]) <= HARNESS_SNAP_RADIUS);
  return hit ? hit.id : null;
}

export function createHarnessStates(): Record<HarnessId, HarnessState> {
  return Object.fromEntries(HARNESS_IDS.map((id) => [id, { routeId: null, tied: false }])) as Record<HarnessId, HarnessState>;
}

export type Polarity = "positive" | "negative";
export const POLARITIES: readonly Polarity[] = ["positive", "negative"];
export const XT60_LEAD_LABELS: Record<Polarity, string> = { positive: "Красный", negative: "Чёрный" };
export const XT60_CONTACT_LABELS: Record<Polarity, string> = { positive: "+", negative: "−" };

/** The battery lead: two wires soldered into the XT60 connector and closed with heat-shrink. */
export interface PowerLeadState {
  heatshrinkFitted: boolean;
  /** Which battery wires are soldered into the connector. */
  connector: Record<Polarity, boolean>;
  /** The wires sit in each other's contacts. Nothing refuses it: the probe or the current limiter finds it. */
  reversed: boolean;
  insulated: boolean;
}

export function createPowerLeadState(): PowerLeadState {
  return { heatshrinkFitted: false, connector: { positive: false, negative: false }, reversed: false, insulated: false };
}

export interface FreeAssemblyState {
  parts: Record<DronePartId, PartAssemblyState>;
  motorDirections: Record<MotorPartId, SpinDirection>;
  motorDirectionChecks: Record<MotorPartId, boolean>;
  testingMotorId: MotorPartId | null;
  solderedWires: Record<string, boolean>;
  harnesses: Record<HarnessId, HarnessState>;
  xt60: PowerLeadState;
  capacitorInsulated: boolean;
  flightChecks: Record<FlightCheckId, boolean>;
  polarityChecked: boolean;
  continuityChecked: boolean;
  /** A current limiter sits between the battery and the drone for the first power-up. */
  limiterFitted: boolean;
  powerTested: boolean;
  poweredOn: boolean;
}

export function createSolderedWires(): Record<string, boolean> {
  return Object.fromEntries(DRONE_WIRE_IDS.map((id) => [id, false]));
}

/** Initial ESC setting that the individual motor test is designed to uncover. */
export function createMotorDirections(): Record<MotorPartId, SpinDirection> {
  return { ...MOTOR_SPIN, "motor.2": "cw" };
}

export function createMotorDirectionChecks(): Record<MotorPartId, boolean> {
  return Object.fromEntries(MOTOR_PART_IDS.map((id) => [id, false])) as Record<MotorPartId, boolean>;
}

export function getMotorSpin(state: FreeAssemblyState, id: MotorPartId): SpinDirection {
  return state.motorDirections[id];
}

/** Everything that soldering produces; replaced as a whole when the wiring is started over. */
export function createWiringState(): Pick<FreeAssemblyState, "motorDirections" | "solderedWires" | "harnesses" | "xt60" | "capacitorInsulated"> {
  return {
    motorDirections: createMotorDirections(),
    solderedWires: createSolderedWires(),
    harnesses: createHarnessStates(),
    xt60: createPowerLeadState(),
    capacitorInsulated: false,
  };
}

export function createFlightChecks(): Record<FlightCheckId, boolean> {
  return Object.fromEntries(FLIGHT_CHECK_IDS.map((id) => [id, false])) as Record<FlightCheckId, boolean>;
}

export function createFreeAssemblyState(): FreeAssemblyState {
  return {
    parts: Object.fromEntries(DRONE_PART_IDS.map((id) => [id, createPartState(id)])) as Record<DronePartId, PartAssemblyState>,
    ...createWiringState(),
    motorDirectionChecks: createMotorDirectionChecks(),
    testingMotorId: null,
    flightChecks: createFlightChecks(),
    polarityChecked: false,
    continuityChecked: false,
    limiterFitted: false,
    powerTested: false,
    poweredOn: false,
  };
}

/** True once anything is on the drone, so starting over would throw work away. */
export function hasAssemblyProgress(state: FreeAssemblyState): boolean {
  return DRONE_PART_IDS.some((id) => state.parts[id].installed);
}

export function isDronePartInstalled(state: FreeAssemblyState, id: DronePartId | DronePartGroup): boolean {
  if (id === "frame") return FRAME_PART_IDS.every((partId) => state.parts[partId].installed);
  if (id === "motors") return MOTOR_PART_IDS.every((partId) => state.parts[partId].installed);
  return state.parts[id].installed;
}

export function getWireOwnerPart(wireId: string): DronePartId | "xt60" {
  if (wireId.startsWith("motor:")) return `motor.${wireId.split(":")[1]}` as DronePartId;
  return wireId.split(":")[0] as DronePartId | "xt60";
}

/** The stack board a wire is soldered to: power and motor wires go to the ESC, signal wires to the FC. */
export function getWireBoard(wireId: string): "stack.esc" | "stack.fc" {
  const group = wireId.split(":")[0];
  return group === "motor" || group === "capacitor" || group === "xt60" ? "stack.esc" : "stack.fc";
}

const CAPACITOR_WIRE_IDS = ["capacitor:positive", "capacitor:negative"] as const;

export function getWireHarness(wireId: string): HarnessId {
  const [group, index] = wireId.split(":");
  if (group === "motor") return `motor.${index}` as HarnessId;
  return group === "capacitor" || group === "xt60" ? "power" : (group as HarnessId);
}

export function getHarnessWireIds(id: HarnessId): string[] {
  return DRONE_WIRE_IDS.filter((wireId) => getWireHarness(wireId) === id);
}

export function isWireRouted(state: FreeAssemblyState, wireId: string): boolean {
  return state.harnesses[getWireHarness(wireId)].tied;
}

export function getHarnessRoute(state: FreeAssemblyState, id: HarnessId): HarnessRoute | null {
  return HARNESS_ROUTES[id].find((route) => route.id === state.harnesses[id].routeId) ?? null;
}

export function isDroneWireOwnerInstalled(state: FreeAssemblyState, wireId: string): boolean {
  const owner = getWireOwnerPart(wireId);
  return owner === "xt60" ? state.parts["stack.esc"].installed : state.parts[owner].installed;
}

const DIRECT_PREREQUISITES: Partial<Record<DronePartId, DronePartId[]>> = {
  "frame.arm.0": ["frame.bottom"],
  "frame.arm.1": ["frame.bottom"],
  "frame.arm.2": ["frame.bottom"],
  "frame.arm.3": ["frame.bottom"],
  "frame.standoffs": ["frame.bottom"],
  "frame.sides": ["frame.standoffs"],
  "frame.top": ["frame.bottom"],
  "motor.0": ["frame.arm.0"],
  "motor.1": ["frame.arm.1"],
  "motor.2": ["frame.arm.2"],
  "motor.3": ["frame.arm.3"],
  "stack.hardware": ["frame.bottom"],
  "stack.esc": ["stack.hardware"],
  "stack.fc": ["stack.esc"],
  camera: ["frame.sides"],
  vtx: ["frame.bottom"],
  receiver: ["frame.bottom"],
  capacitor: ["frame.bottom"],
  battery: ["frame.top"],
};

/** Both boards sit on the frame; wiring and inspection need them, fastened or not. */
export function isStackInstalled(state: FreeAssemblyState): boolean {
  return state.parts["stack.esc"].installed && state.parts["stack.fc"].installed;
}

export function isStackSecured(state: FreeAssemblyState): boolean {
  return isStackInstalled(state) && Boolean(state.parts["stack.fc"].fastenersInstalled);
}

export function getMissingDroneWires(state: FreeAssemblyState): string[] {
  return DRONE_WIRE_IDS.filter((id) => !state.solderedWires[id]);
}

export function getMissingRoutedWires(state: FreeAssemblyState): string[] {
  return DRONE_WIRE_IDS.filter((id) => !isWireRouted(state, id));
}

export function isDroneRoutingComplete(state: FreeAssemblyState): boolean {
  return getMissingRoutedWires(state).length === 0;
}

export function getMissingDroneParts(state: FreeAssemblyState): DronePartId[] {
  return DRONE_PART_IDS.filter((id) => !state.parts[id].installed);
}

function getMissingPowerTestParts(state: FreeAssemblyState): DronePartId[] {
  return getMissingDroneParts(state).filter((id) => !isPropellerPartId(id));
}

export function anyPropellerInstalled(state: FreeAssemblyState): boolean {
  return PROPELLER_PART_IDS.some((id) => state.parts[id].installed);
}

/** All four propellers are on their motors with the nuts tightened. */
export function arePropellersSecured(state: FreeAssemblyState): boolean {
  return PROPELLER_PART_IDS.every((id) => state.parts[id].installed && state.parts[id].fastenersInstalled);
}

export function getPropellerOnMotor(state: FreeAssemblyState, motorId: MotorPartId): PropellerPartId | null {
  return PROPELLER_PART_IDS.find((id) => state.parts[id].installed && state.parts[id].mountId === motorId) ?? null;
}

/** Motor a propeller lands on when no mount is named: the one with its own number. */
export function getDefaultPropellerMount(id: PropellerPartId): MotorPartId {
  return MOTOR_PART_IDS[PROPELLER_PART_IDS.indexOf(id)]!;
}

/** Motor whose shaft lies under a dropped propeller, whatever its spin direction. */
export function resolvePropellerDrop(point: { x: number; z: number }): MotorPartId | null {
  const index = PROPELLER_PART_IDS.findIndex((id) => resolveDronePartDrop(id, point));
  return index < 0 ? null : MOTOR_PART_IDS[index]!;
}

/** Point an installed part sits at; a propeller follows the motor it was put on. */
export function getInstalledTarget(part: PartAssemblyState, id: DronePartId): AssemblyPoint3 {
  if (!part.mountId) return DRONE_PART_LAYOUT[id].target;
  return DRONE_PART_LAYOUT[PROPELLER_PART_IDS[MOTOR_PART_IDS.indexOf(part.mountId)]!].target;
}

const partList = (ids: readonly DronePartId[]) => ids.map((partId) => DRONE_PART_LABELS[partId]).join(", ");

/** Nothing comes apart while the battery is plugged in. */
function poweredRemovalReason(): BlockReason {
  return blockReason("power-safety", "Аккумулятор подключён.", "Разбирать дрон под питанием опасно: инструмент или провод замкнут контакты.", "Перед демонтажем отключите аккумулятор.");
}

export function getDronePartBlockReason(state: FreeAssemblyState, id: DronePartId, mountId?: MotorPartId): BlockReason | null {
  if (state.parts[id].installed) return null;
  const label = DRONE_PART_LABELS[id];
  const missingPrerequisites = (DIRECT_PREREQUISITES[id] ?? []).filter((partId) => !state.parts[partId].installed);
  if (missingPrerequisites.length > 0) {
    return blockReason("order", `«${label}» пока не на что установить.`, "Без опорной детали её нечем закрепить на раме.", `Сначала установите: ${partList(missingPrerequisites)}.`);
  }
  if (isFrameArmId(id) && state.parts[id].orientation !== 0) {
    return blockReason("orientation", `«${label}» развёрнут: площадка мотора смотрит к центру рамы.`, "Мотор окажется над электроникой, и винт заденет раму.", "Разверните луч в карточке детали: площадка мотора должна смотреть наружу.");
  }
  const looseArms = (DIRECT_PREREQUISITES[id] ?? []).filter((partId) => isFrameArmId(partId) && !state.parts[partId].fastenersInstalled);
  if (looseArms.length > 0) {
    return blockReason("fasteners", `Луч под «${label}» не закреплён.`, "Незакреплённый луч провернётся под тягой мотора.", `Сначала закрепите на нижней пластине: ${partList(looseArms)}.`);
  }
  if (isMotorPartId(id) && state.parts[id].orientation !== 0) {
    return blockReason("orientation", `«${label}» развёрнут проводами наружу.`, "Провода не дотянутся до площадок ESC и попадут под винт.", "Разверните мотор в карточке детали: провода должны идти вдоль луча к центру рамы.");
  }
  if (id === "stack.fc" && state.parts[id].orientation !== 0) {
    return blockReason("orientation", `«${label}» развёрнут: стрелка на плате смотрит назад.`, "Контроллер перепутает направления полёта, а USB и кнопки окажутся закрыты.", "Разверните плату в карточке детали: стрелка должна смотреть вперёд, к камере.");
  }
  if (id === "frame.top") {
    const internalParts = getMissingDroneParts(state).filter((partId) => partId !== "frame.top" && partId !== "battery" && !isPropellerPartId(partId));
    if (internalParts.length > 0) {
      return blockReason("order", "Верхняя пластина закроет незавершённый внутренний монтаж.", "Чтобы закончить его, раму придётся снова разбирать.", `Завершите: ${partList(internalParts)}.`);
    }
    const motorMountReason = getMotorMountBlockReason(state);
    if (motorMountReason) return motorMountReason;
    if (!isStackSecured(state)) {
      return blockReason("fasteners", "Платы стека не закреплены.", "Под закрытой рамой стек будет болтаться и рвать провода.", "Перед закрытием рамы установите крепёж стека.");
    }
    const missingWires = getMissingDroneWires(state).length;
    if (missingWires > 0) {
      return blockReason("order", `Не все провода припаяны — осталось: ${missingWires}.`, "Верхняя пластина закроет стек, и к площадкам будет не подобраться.", "Сначала припаяйте все провода.");
    }
    const looseHarnesses = HARNESS_IDS.filter((harnessId) => !state.harnesses[harnessId].tied);
    if (looseHarnesses.length > 0) {
      return blockReason("order", "Не все жгуты уложены и закреплены.", "Свободные провода зажмёт верхней пластиной или затянет в пропеллеры.", `Перед закрытием рамы уложите и закрепите стяжкой: ${looseHarnesses.map((harnessId) => HARNESS_LABELS[harnessId]).join(", ")}.`);
    }
  }
  if (id === "battery" && !state.parts["frame.top"].fastenersInstalled) {
    return blockReason("fasteners", "Верхняя пластина не закреплена.", "Аккумулятор держится на ней и сорвётся вместе с пластиной.", "Сначала установите крепёж верхней пластины.");
  }
  if (isPropellerPartId(id)) {
    const missingParts = getMissingPowerTestParts(state);
    if (missingParts.length > 0) {
      return blockReason("power-safety", "Сборка не завершена, а пропеллер уже ставится.", "Любая проверка с винтами на моторах может закончиться травмой.", `Перед установкой пропеллеров завершите сборку: ${partList(missingParts)}.`);
    }
    if (!state.powerTested) {
      return blockReason(
        "power-safety",
        "Пробное включение ещё не выполнено: направление вращения моторов не сверено.",
        "Если мотор стартует сам или крутится не в ту сторону, винт ударит по рукам, а дрон перевернётся на взлёте.",
        "Сначала подключите аккумулятор без пропеллеров, сверьте направление вращения моторов и отключите аккумулятор.",
      );
    }
    if (state.poweredOn) {
      return blockReason("power-safety", "Аккумулятор подключён.", "Случайный старт мотора с винтом опасен для рук.", "Перед установкой пропеллеров отключите аккумулятор.");
    }
    if (state.limiterFitted) {
      return blockReason("order", "Ограничитель тока ещё включён в цепь питания.", "Он нужен только для безопасного пробного включения, а не для полёта.", "Снимите ограничитель тока в панели «Запуск», затем установите пропеллеры.");
    }
    if (mountId) {
      if (PROPELLER_SPIN[id] !== getMotorSpin(state, mountId)) {
        return blockReason(
          "propeller-spin",
          `«${label}» (${SPIN_LABELS[PROPELLER_SPIN[id]]}) не подходит: «${DRONE_PART_LABELS[mountId]}» вращается ${getMotorSpin(state, mountId) === "cw" ? "по часовой" : "против часовой"}.`,
          "С чужим направлением винт толкает воздух вверх, и дрон перевернётся на взлёте.",
          `Поставьте «${label}» на мотор, который вращается ${PROPELLER_SPIN[id] === "cw" ? "по часовой" : "против часовой"}.`,
        );
      }
      const occupant = getPropellerOnMotor(state, mountId);
      if (occupant) return blockReason("order", `На «${DRONE_PART_LABELS[mountId]}» уже стоит «${DRONE_PART_LABELS[occupant]}».`, "Второй винт на тот же вал не встанет.", "Выберите свободный мотор.");
    }
  }
  return null;
}

function getCascadeRemovalIds(state: FreeAssemblyState, id: DronePartId): Set<DronePartId> {
  const removed = new Set<DronePartId>([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const partId of DRONE_PART_IDS) {
      if (!state.parts[partId].installed || removed.has(partId)) continue;
      const mountId = state.parts[partId].mountId;
      if ((DIRECT_PREREQUISITES[partId] ?? []).some((prerequisite) => removed.has(prerequisite)) || (mountId && removed.has(mountId))) {
        removed.add(partId);
        changed = true;
      }
    }
  }
  return removed;
}

export function getDronePartRemovalBlockReason(state: FreeAssemblyState, id: DronePartId): BlockReason | null {
  if (!state.parts[id].installed) return null;
  const label = DRONE_PART_LABELS[id];
  if (state.parts[id].locked) {
    return blockReason("order", `«${label}» защищён замком.`, "Замок не даёт случайно разобрать готовый узел.", `Сначала разблокируйте «${label}» в списке узлов.`);
  }
  if (state.poweredOn) return poweredRemovalReason();
  const removed = getCascadeRemovalIds(state, id);
  const fastened = ([...PROPELLER_PART_IDS, "battery", "frame.top", "stack.fc", ...MOTOR_PART_IDS, ...FRAME_ARM_IDS] as DronePartId[]).filter((partId) => removed.has(partId) && state.parts[partId].fastenersInstalled);
  if (fastened.length > 0) {
    return blockReason("fasteners", `Узел ещё держит крепёж: ${partList(fastened)}.`, "Снять его без откручивания можно только с поломкой.", `Сначала снимите крепёж: ${partList(fastened)}.`);
  }
  return null;
}

/** Installs or removes a part. A propeller may name the motor it is put on; by default it takes the one with its own number. */
export function setDronePartInstalled(state: FreeAssemblyState, id: DronePartId, installed: boolean, mountId?: MotorPartId): FreeAssemblyState {
  const mount = isPropellerPartId(id) ? mountId ?? getDefaultPropellerMount(id) : undefined;
  if (state.parts[id].installed === installed || (installed && getDronePartBlockReason(state, id, mount)) || (!installed && getDronePartRemovalBlockReason(state, id))) return state;
  const removed = installed ? new Set<DronePartId>() : getCascadeRemovalIds(state, id);
  const parts: Record<DronePartId, PartAssemblyState> = { ...state.parts, [id]: { ...state.parts[id], installed, locked: installed, ...(mount ? { mountId: installed ? mount : null } : {}) } };
  const solderedWires = { ...state.solderedWires };
  if (!installed) {
    for (const partId of removed) {
      const part = state.parts[partId];
      parts[partId] = {
        ...part,
        installed: false,
        locked: false,
        ...(part.threadlockerApplied ? { threadlockerApplied: false } : {}),
        ...(part.mountId ? { mountId: null } : {}),
        ...(part.antennaInstalled ? { antennaInstalled: false } : {}),
        ...(part.balanceLeadTucked ? { balanceLeadTucked: false } : {}),
      };
    }
    for (const wireId of DRONE_WIRE_IDS) {
      const owner = getWireOwnerPart(wireId);
      if (removed.has(getWireBoard(wireId)) || (owner !== "xt60" && removed.has(owner))) {
        solderedWires[wireId] = false;
      }
    }
  }
  return withLooseHarnessesReset({
    parts,
    solderedWires,
    harnesses: state.harnesses,
    xt60: !installed && removed.has("stack.esc") ? createPowerLeadState() : state.xt60,
    capacitorInsulated: state.capacitorInsulated && CAPACITOR_WIRE_IDS.every((wireId) => solderedWires[wireId]),
    flightChecks: createFlightChecks(),
    polarityChecked: false,
    continuityChecked: false,
    limiterFitted: isPropellerPartId(id) ? state.limiterFitted : false,
    motorDirections: state.motorDirections,
    powerTested: isPropellerPartId(id) ? state.powerTested : false,
    motorDirectionChecks: isPropellerPartId(id) ? state.motorDirectionChecks : createMotorDirectionChecks(),
    testingMotorId: null,
    poweredOn: false,
  });
}

export function setDronePartLocked(state: FreeAssemblyState, id: DronePartId, locked: boolean): FreeAssemblyState {
  const part = state.parts[id];
  if (!part.installed || part.locked === locked) return state;
  return { ...state, parts: { ...state.parts, [id]: { ...part, locked } } };
}

/** Turns a part that still lies on the workbench by half a turn. */
export function rotateDronePart(state: FreeAssemblyState, id: DronePartId): FreeAssemblyState {
  const part = state.parts[id];
  if (part.installed || part.orientation === undefined) return state;
  return { ...state, parts: { ...state.parts, [id]: { ...part, orientation: (part.orientation + 180) % 360 } } };
}

function getArmMotorId(id: FrameArmId): DronePartId {
  return MOTOR_PART_IDS[FRAME_ARM_IDS.indexOf(id)]!;
}

export function getArmFastenerBlockReason(state: FreeAssemblyState, id: FrameArmId, fastened: boolean): BlockReason | null {
  if (!state.parts[id].installed) return blockReason(null, "Луч не установлен.", "Крепить пока нечего.", "Сначала установите луч на нижнюю пластину.");
  if (fastened) return null;
  if (state.poweredOn) return poweredRemovalReason();
  const motorId = getArmMotorId(id);
  if (state.parts[motorId].installed) {
    return blockReason("order", `«${DRONE_PART_LABELS[motorId]}» закрывает крепёж луча.`, "До винтов луча не добраться.", `Сначала снимите «${DRONE_PART_LABELS[motorId]}».`);
  }
  return null;
}

/** Installs or removes the whole screw set that holds an arm on the bottom plate. */
export function setArmFasteners(state: FreeAssemblyState, id: FrameArmId, fastened: boolean): FreeAssemblyState {
  const part = state.parts[id];
  if (Boolean(part.fastenersInstalled) === fastened || getArmFastenerBlockReason(state, id, fastened)) return state;
  return {
    ...state,
    parts: { ...state.parts, [id]: { ...part, fastenersInstalled: fastened } },
    flightChecks: createFlightChecks(),
    polarityChecked: false,
    continuityChecked: false,
    powerTested: false,
    motorDirectionChecks: createMotorDirectionChecks(),
    testingMotorId: null,
    poweredOn: false,
  };
}

function getMotorArmId(id: MotorPartId): FrameArmId {
  return FRAME_ARM_IDS[MOTOR_PART_IDS.indexOf(id)]!;
}

function hasLongMotorScrews(part: PartAssemblyState): boolean {
  return Boolean(part.fastenersInstalled) && part.screwLength !== MOTOR_SCREW_FIT;
}

/** True when the installed screw set is long enough to press on the stator winding. */
export function isMotorWindingTouched(state: FreeAssemblyState, id: MotorPartId): boolean {
  return hasLongMotorScrews(state.parts[id]);
}

function describeLongMotorScrews(state: FreeAssemblyState, id: MotorPartId): BlockReason {
  const { screwLength } = state.parts[id];
  return blockReason(
    "screw-length",
    `«${DRONE_PART_LABELS[id]}»: винты ${screwLength ? MOTOR_SCREW_LABELS[screwLength] : ""} упираются в обмотку.`,
    "Винт прорежет изоляцию обмотки, и мотор сгорит.",
    `Снимите крепёж и выберите ${MOTOR_SCREW_LABELS[MOTOR_SCREW_FIT]}.`,
  );
}

/** Why the installed motors are not ready for a closed frame or power: loose mounts or screws that reach the winding. */
export function getMotorMountBlockReason(state: FreeAssemblyState): BlockReason | null {
  const installed = MOTOR_PART_IDS.filter((id) => state.parts[id].installed);
  const loose = installed.filter((id) => !state.parts[id].fastenersInstalled);
  if (loose.length > 0) {
    return blockReason("fasteners", `Моторы не закреплены: ${partList(loose)}.`, "Мотор сорвёт с луча при первом же газе.", "Закрепите моторы комплектом винтов.");
  }
  const touched = installed.find((id) => isMotorWindingTouched(state, id));
  return touched ? describeLongMotorScrews(state, touched) : null;
}

export function areMotorsSecured(state: FreeAssemblyState): boolean {
  return MOTOR_PART_IDS.every((id) => state.parts[id].installed) && getMotorMountBlockReason(state) === null;
}

export function setMotorScrewLength(state: FreeAssemblyState, id: MotorPartId, screwLength: MotorScrewLength): FreeAssemblyState {
  const part = state.parts[id];
  if (!part.installed || part.fastenersInstalled || part.screwLength === screwLength || !MOTOR_SCREW_LENGTHS.includes(screwLength)) return state;
  return { ...state, parts: { ...state.parts, [id]: { ...part, screwLength } } };
}

export function applyMotorThreadlocker(state: FreeAssemblyState, id: MotorPartId): FreeAssemblyState {
  const part = state.parts[id];
  if (!part.installed || part.fastenersInstalled || part.threadlockerApplied || !part.screwLength) return state;
  return { ...state, parts: { ...state.parts, [id]: { ...part, threadlockerApplied: true } } };
}

export function getMotorFastenerBlockReason(state: FreeAssemblyState, id: MotorPartId, fastened: boolean): BlockReason | null {
  const part = state.parts[id];
  if (!part.installed) return blockReason(null, "Мотор не установлен.", "Крепить пока нечего.", `Сначала установите мотор на «${DRONE_PART_LABELS[getMotorArmId(id)]}».`);
  if (fastened) {
    if (!part.screwLength) return blockReason("screw-length", "Длина винтов не выбрана.", "Слишком длинный винт достанет до обмотки мотора.", "Сначала выберите длину винтов.");
    return part.threadlockerApplied
      ? null
      : blockReason("fasteners", "Фиксатор резьбы не нанесён.", "От вибрации винты открутятся прямо в полёте.", "Сначала нанесите фиксатор резьбы на винты.");
  }
  if (state.poweredOn) return poweredRemovalReason();
  const propeller = getPropellerOnMotor(state, id);
  if (propeller) {
    return blockReason("order", `На моторе стоит «${DRONE_PART_LABELS[propeller]}».`, "Пропеллер закрывает винты мотора.", `Сначала снимите «${DRONE_PART_LABELS[propeller]}» с этого мотора.`);
  }
  return null;
}

/** Installs or removes the four motor screws as one set; removal wipes the threadlocker. */
export function setMotorFasteners(state: FreeAssemblyState, id: MotorPartId, fastened: boolean): FreeAssemblyState {
  const part = state.parts[id];
  if (Boolean(part.fastenersInstalled) === fastened || getMotorFastenerBlockReason(state, id, fastened)) return state;
  return {
    ...state,
    parts: { ...state.parts, [id]: { ...part, fastenersInstalled: fastened, threadlockerApplied: fastened } },
    flightChecks: createFlightChecks(),
    polarityChecked: false,
    continuityChecked: false,
    powerTested: false,
    motorDirectionChecks: createMotorDirectionChecks(),
    testingMotorId: null,
    poweredOn: false,
  };
}

/** Another motor's mount under a dropped motor, if the drop landed there instead of on its own arm. */
export function getWrongMountDropReason(state: FreeAssemblyState, id: DronePartId, point: { x: number; z: number }): BlockReason | null {
  if (!isMotorPartId(id) || state.parts[id].installed) return null;
  const other = MOTOR_PART_IDS.find((motorId) => motorId !== id && resolveDronePartDrop(motorId, point));
  if (!other) return null;
  return blockReason(
    "order",
    `«${DRONE_PART_LABELS[id]}» положен на место для «${DRONE_PART_LABELS[other]}».`,
    "Его провода идут к своим площадкам ESC: на чужом луче они не дотянутся, а порядок моторов собьётся.",
    `«${DRONE_PART_LABELS[id]}» ставится на «${DRONE_PART_LABELS[getMotorArmId(id)]}».`,
  );
}

export type PartOperationKind = "rotate" | "threadlock" | "fasten" | "unfasten" | "tuck" | "attach" | "detach";

export interface PartOperationChoice {
  label: string;
  options: Array<{ id: string; label: string }>;
  selected: string | null;
}

export interface PartOperationCheck {
  label: string;
  passed: boolean;
}

/** Facts about the scene that the pure rules cannot see in the assembly state. */
export interface PartOperationContext {
  /** False while the FC or ESC board is slid away from the stack for inspection. */
  stackDocked: boolean;
}

const DEFAULT_OPERATION_CONTEXT: PartOperationContext = { stackDocked: true };

export interface PartOperation {
  status: string;
  action: { kind: PartOperationKind; label: string } | null;
  /** True while the action is needed before the assembly can continue. */
  pending: boolean;
  blockReason: BlockReason | null;
  choice?: PartOperationChoice;
  checks?: PartOperationCheck[];
}

export function getStackFastenerBlockReason(state: FreeAssemblyState, fastened: boolean, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): BlockReason | null {
  if (!isStackInstalled(state)) return blockReason(null, "Стек собран не полностью.", "Крепить пока нечего.", "Сначала установите плату ESC и полётный контроллер.");
  if (fastened) {
    return context.stackDocked
      ? null
      : blockReason("fasteners", "Платы стека раздвинуты.", "Крепёж зажмёт их с перекосом, и платы замкнут друг на друга.", "Состыкуйте платы стека перед установкой крепежа.");
  }
  return state.poweredOn ? poweredRemovalReason() : null;
}

/** Why the stack boards cannot be slid apart for inspection. */
export function getStackLayerMoveBlockReason(state: FreeAssemblyState): BlockReason | null {
  if (!isStackSecured(state)) return null;
  return blockReason("fasteners", "Стек закреплён.", "Закреплённую плату можно сдвинуть, только сорвав крепёж.", "Сначала снимите крепёж стека в карточке полётного контроллера.");
}

/** Installs or removes the nut set that clamps the FC on its dampers; soldered wires stay in place. */
export function setStackFasteners(state: FreeAssemblyState, fastened: boolean, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): FreeAssemblyState {
  const part = state.parts["stack.fc"];
  if (Boolean(part.fastenersInstalled) === fastened || getStackFastenerBlockReason(state, fastened, context)) return state;
  return {
    ...state,
    parts: { ...state.parts, "stack.fc": { ...part, fastenersInstalled: fastened } },
    flightChecks: createFlightChecks(),
    polarityChecked: false,
    continuityChecked: false,
    powerTested: false,
    motorDirectionChecks: createMotorDirectionChecks(),
    testingMotorId: null,
    poweredOn: false,
  };
}

function getFlightControllerOperation(state: FreeAssemblyState, context: PartOperationContext): PartOperation {
  const part = state.parts["stack.fc"];
  const aligned = part.orientation === 0;
  const checks: PartOperationCheck[] = [
    { label: "Демпферы и изолирующие стойки на месте", passed: state.parts["stack.hardware"].installed },
    { label: "Платы состыкованы, FC не касается ESC", passed: part.installed && context.stackDocked },
    { label: "Стрелка FC вперёд, USB и кнопки доступны", passed: aligned },
    { label: "Крепёж верхней платы установлен", passed: Boolean(part.fastenersInstalled) },
  ];
  if (!part.installed) {
    return {
      status: aligned ? "На столе · стрелка смотрит вперёд" : "На столе · стрелка смотрит назад",
      action: { kind: "rotate", label: "Развернуть плату на 180°" },
      pending: !aligned,
      blockReason: getDronePartBlockReason(state, "stack.fc"),
      checks,
    };
  }
  return part.fastenersInstalled
    ? { status: "Установлен · стек закреплён", action: { kind: "unfasten", label: "Снять крепёж стека" }, pending: false, blockReason: getStackFastenerBlockReason(state, false, context), checks }
    : { status: "Установлен · платы не закреплены", action: { kind: "fasten", label: "Установить крепёж стека" }, pending: true, blockReason: getStackFastenerBlockReason(state, true, context), checks };
}

function getMotorOperation(state: FreeAssemblyState, id: MotorPartId): PartOperation {
  const part = state.parts[id];
  if (!part.installed) {
    const aligned = part.orientation === 0;
    return {
      status: aligned ? "На столе · провода направлены к центру рамы" : "На столе · провода направлены наружу",
      action: { kind: "rotate", label: "Развернуть мотор на 180°" },
      pending: !aligned,
      blockReason: getDronePartBlockReason(state, id),
    };
  }
  const screws = part.screwLength ? MOTOR_SCREW_LABELS[part.screwLength] : null;
  if (part.fastenersInstalled) {
    const touched = isMotorWindingTouched(state, id);
    return {
      status: touched ? `Закреплён · винты ${screws} касаются обмотки` : `Закреплён · 4 винта ${screws} на фиксаторе резьбы`,
      action: { kind: "unfasten", label: "Снять крепёж мотора" },
      pending: touched,
      blockReason: getMotorFastenerBlockReason(state, id, false) ?? (touched ? describeLongMotorScrews(state, id) : null),
    };
  }
  const choice: PartOperationChoice = {
    label: "Винты крепления · луч 5 мм, резьба мотора 3 мм",
    options: MOTOR_SCREW_LENGTHS.map((length) => ({ id: length, label: MOTOR_SCREW_LABELS[length] })),
    selected: part.screwLength ?? null,
  };
  if (!screws) return { status: "Установлен · выберите длину винтов", action: null, pending: true, blockReason: null, choice };
  return part.threadlockerApplied
    ? { status: `Установлен · фиксатор нанесён на винты ${screws}`, action: { kind: "fasten", label: "Установить крепёж мотора" }, pending: true, blockReason: null, choice }
    : { status: `Установлен · выбраны винты ${screws}`, action: { kind: "threadlock", label: "Нанести фиксатор резьбы" }, pending: true, blockReason: null, choice };
}

/** What the context card offers for a part: its state, one main action and why the next step is blocked. */
export function getPartOperation(state: FreeAssemblyState, id: DronePartId, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): PartOperation {
  const part = state.parts[id];
  if (isFrameArmId(id)) {
    if (!part.installed) {
      const aligned = part.orientation === 0;
      return {
        status: aligned ? "На столе · площадка мотора смотрит наружу" : "На столе · площадка мотора смотрит к центру рамы",
        action: { kind: "rotate", label: "Развернуть луч на 180°" },
        pending: !aligned,
        blockReason: getDronePartBlockReason(state, id),
      };
    }
    return part.fastenersInstalled
      ? { status: "Установлен · крепёж затянут", action: { kind: "unfasten", label: "Снять крепёж луча" }, pending: false, blockReason: getArmFastenerBlockReason(state, id, false) }
      : { status: "Установлен · крепёж не установлен", action: { kind: "fasten", label: "Установить крепёж луча" }, pending: true, blockReason: null };
  }
  if (isMotorPartId(id)) return getMotorOperation(state, id);
  if (id === "stack.fc") return getFlightControllerOperation(state, context);
  if (isPropellerPartId(id)) {
    const spin = SPIN_LABELS[PROPELLER_SPIN[id]];
    if (!part.installed) return { status: `На столе · ${spin}`, action: null, pending: false, blockReason: getDronePartBlockReason(state, id) };
    const where = part.mountId ? DRONE_PART_LABELS[part.mountId] : "";
    return part.fastenersInstalled
      ? { status: `${where} · ${spin} · гайка затянута`, action: { kind: "unfasten", label: "Открутить гайку" }, pending: false, blockReason: null }
      : { status: `${where} · ${spin} · гайка не затянута`, action: { kind: "fasten", label: "Затянуть гайку" }, pending: true, blockReason: null };
  }
  if (id === "battery" && part.installed) {
    const checks: PartOperationCheck[] = [
      { label: "Ремень затянут, аккумулятор не сдвигается", passed: Boolean(part.fastenersInstalled) },
      { label: "Балансировочный разъём заправлен под ремень", passed: Boolean(part.balanceLeadTucked) },
    ];
    if (!part.fastenersInstalled) return { status: "Установлен · ремень не затянут", action: { kind: "fasten", label: "Затянуть ремень" }, pending: true, blockReason: getBatteryStrapBlockReason(state, true), checks };
    if (!part.balanceLeadTucked) return { status: "Закреплён · балансировочный разъём свисает", action: { kind: "tuck", label: "Заправить балансировочный разъём" }, pending: true, blockReason: null, checks };
    return { status: "Закреплён · готов к подключению", action: { kind: "unfasten", label: "Расстегнуть ремень" }, pending: false, blockReason: getBatteryStrapBlockReason(state, false), checks };
  }
  if (id === "vtx" && part.installed) {
    return part.antennaInstalled
      ? { status: "Установлен · антенна прикручена", action: { kind: "detach", label: "Снять антенну" }, pending: false, blockReason: getAntennaBlockReason(state, false) }
      : { status: "Установлен · антенна не прикручена", action: { kind: "attach", label: "Прикрутить антенну" }, pending: true, blockReason: null };
  }
  if (id === "frame.top" && part.installed) {
    return part.fastenersInstalled
      ? { status: "Установлена · рама закрыта", action: { kind: "unfasten", label: "Снять крепёж верхней пластины" }, pending: false, blockReason: getTopPlateFastenerBlockReason(state, false) }
      : { status: "Установлена · крепёж не установлен", action: { kind: "fasten", label: "Установить крепёж верхней пластины" }, pending: true, blockReason: null };
  }
  if (!part.installed) return { status: "На столе · перетащите на подсвеченное место", action: null, pending: false, blockReason: getDronePartBlockReason(state, id) };
  return { status: part.locked ? "Установлено · замок включён" : "Установлено · замок снят, деталь можно снять", action: null, pending: false, blockReason: null };
}

export function applyPartOperation(state: FreeAssemblyState, id: DronePartId, kind: PartOperationKind, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): FreeAssemblyState {
  if (kind === "rotate") return rotateDronePart(state, id);
  if (kind === "tuck") return id === "battery" ? tuckBalanceLead(state) : state;
  if (kind === "attach" || kind === "detach") return id === "vtx" ? setAntennaInstalled(state, kind === "attach") : state;
  if (id === "battery") return kind === "threadlock" ? state : setBatteryStrapped(state, kind === "fasten");
  if (isPropellerPartId(id)) return kind === "threadlock" ? state : setPropellerNut(state, id, kind === "fasten");
  if (id === "stack.fc") return kind === "threadlock" ? state : setStackFasteners(state, kind === "fasten", context);
  if (id === "frame.top") return kind === "threadlock" ? state : setTopPlateFasteners(state, kind === "fasten");
  if (isFrameArmId(id)) return kind === "threadlock" ? state : setArmFasteners(state, id, kind === "fasten");
  if (!isMotorPartId(id)) return state;
  return kind === "threadlock" ? applyMotorThreadlocker(state, id) : setMotorFasteners(state, id, kind === "fasten");
}

/** Applies an option picked in the part card; today only the motor screw set. */
export function choosePartOption(state: FreeAssemblyState, id: DronePartId, optionId: string): FreeAssemblyState {
  return isMotorPartId(id) ? setMotorScrewLength(state, id, optionId as MotorScrewLength) : state;
}

export function toggleDronePart(state: FreeAssemblyState, id: DronePartId): FreeAssemblyState {
  return setDronePartInstalled(state, id, !state.parts[id].installed);
}

export function solderDroneWire(state: FreeAssemblyState, wireId: string): FreeAssemblyState {
  if (!DRONE_WIRE_IDS.includes(wireId as (typeof DRONE_WIRE_IDS)[number]) || state.solderedWires[wireId] || !isDroneWireOwnerInstalled(state, wireId) || !isStackSecured(state)) return state;
  return {
    ...state,
    solderedWires: { ...state.solderedWires, [wireId]: true },
    flightChecks: createFlightChecks(),
    polarityChecked: false,
    continuityChecked: false,
    powerTested: false,
    motorDirectionChecks: createMotorDirectionChecks(),
    testingMotorId: null,
    poweredOn: false,
  };
}

/** One try to solder a wire; pads are defined by the stack model, so the caller says whether the chosen one fits. */
export interface WireSolderAttempt {
  signal: string;
  purpose: string;
  targetLabel: string;
  /** Label of the pad the user picked; null while nothing is picked. */
  chosenLabel: string | null;
  matches: boolean;
}

export function getWireSolderBlockReason(state: FreeAssemblyState, attempt: WireSolderAttempt): BlockReason | null {
  if (!isStackSecured(state)) {
    return blockReason("order", "Стек не закреплён.", "Плата качается под паяльником, и площадку легко сорвать.", "Сначала установите крепёж стека в карточке полётного контроллера.");
  }
  if (!attempt.chosenLabel) return blockReason(null, "Площадка не выбрана.", "Паять некуда.", "Сначала выберите площадку на плате или в списке.");
  if (attempt.matches) return null;
  return blockReason(
    "pad",
    `${attempt.chosenLabel} не подходит для «${attempt.signal}».`,
    `${attempt.purpose} На чужой площадке сигнал не дойдёт или замкнёт другую цепь.`,
    `Правильная цель: ${attempt.targetLabel}.`,
  );
}

const withElectricalReset = (state: FreeAssemblyState): FreeAssemblyState => ({
  ...state,
  flightChecks: createFlightChecks(),
  polarityChecked: false,
  continuityChecked: false,
  powerTested: false,
  motorDirectionChecks: createMotorDirectionChecks(),
  testingMotorId: null,
  poweredOn: false,
});

/** Why a harness cannot be laid yet: it is routed as a whole after its wires are connected. */
function poweredHarnessReason(): BlockReason {
  return blockReason("power-safety", "При подключённом аккумуляторе укладка запрещена.", "Перекладывая провода под питанием, легко замкнуть контакты.", "Сначала отключите аккумулятор.");
}

export function getHarnessBlockReason(state: FreeAssemblyState, id: HarnessId): BlockReason | null {
  if (state.poweredOn) return poweredHarnessReason();
  const missing = getHarnessWireIds(id).filter((wireId) => !state.solderedWires[wireId]).length;
  if (missing > 0) {
    return blockReason("order", `Не все провода жгута припаяны — осталось: ${missing}.`, "Жгут укладывают целиком: недостающий провод потом не подвести.", "Сначала припаяйте все провода жгута.");
  }
  // Bare XT60 contacts are not refused here: they stay a hidden short that the probe or the current limiter finds.
  if (id === "power" && !POLARITIES.every((lead) => state.xt60.connector[lead])) {
    return blockReason("order", "Провода не припаяны к разъёму XT60.", "Длину и трассу силового жгута задаёт разъём: без него жгут не уложить.", "Сначала припаяйте оба провода к разъёму XT60.");
  }
  if (id === "power" && !state.capacitorInsulated) {
    return blockReason("order", "Выводы конденсатора не изолированы.", "Вывод может коснуться карбоновой рамы и замкнуть питание.", "Сначала изолируйте выводы конденсатора.");
  }
  return null;
}

/** Why a harness cannot be moved to another route: a tied one has to be cut free first. */
export function getHarnessRouteBlockReason(state: FreeAssemblyState, id: HarnessId): BlockReason | null {
  if (state.harnesses[id].tied) return blockReason("order", "Жгут закреплён стяжкой.", "Под стяжкой провода не переложить.", "Сначала срежьте стяжку.");
  return getHarnessBlockReason(state, id);
}

/** Drops the route and tie of every harness that can no longer be laid, e.g. after a wire was desoldered. */
function withLooseHarnessesReset(state: FreeAssemblyState): FreeAssemblyState {
  const stale = HARNESS_IDS.filter((id) => (state.harnesses[id].routeId !== null || state.harnesses[id].tied) && getHarnessBlockReason({ ...state, poweredOn: false }, id));
  if (stale.length === 0) return state;
  const harnesses = { ...state.harnesses };
  for (const id of stale) harnesses[id] = { routeId: null, tied: false };
  return { ...state, harnesses };
}

/** Lays a harness along one of its routes, or lifts it off with null. A tied harness has to be untied first. */
export function setHarnessRoute(state: FreeAssemblyState, id: HarnessId, routeId: string | null): FreeAssemblyState {
  const harness = state.harnesses[id];
  if (harness.tied || harness.routeId === routeId || getHarnessBlockReason(state, id)) return state;
  if (routeId !== null && !HARNESS_ROUTES[id].some((route) => route.id === routeId)) return state;
  return { ...state, harnesses: { ...state.harnesses, [id]: { routeId, tied: false } } };
}

export function getHarnessTieBlockReason(state: FreeAssemblyState, id: HarnessId, tied: boolean): BlockReason | null {
  if (state.poweredOn) {
    return tied
      ? poweredHarnessReason()
      : blockReason("power-safety", "Аккумулятор подключён.", "Кусачками рядом с силовыми проводами под питанием легко повредить изоляцию.", "Сначала отключите аккумулятор.");
  }
  if (!tied) return null;
  const harnessReason = getHarnessBlockReason(state, id);
  if (harnessReason) return harnessReason;
  const route = getHarnessRoute(state, id);
  if (!route) return blockReason("order", "Жгут не уложен.", "Стяжка не удержит свободно висящие провода.", "Сначала уложите жгут по одному из маршрутов.");
  return route.defect
    ? blockReason("harness-route", `Стяжка закрепит ошибку. ${route.defect.problem}`, route.defect.consequence, route.defect.fix)
    : null;
}

/** Fixes a correctly laid harness with a tie, or cuts the tie to lay it again. */
export function setHarnessTied(state: FreeAssemblyState, id: HarnessId, tied: boolean): FreeAssemblyState {
  const harness = state.harnesses[id];
  if (harness.tied === tied || getHarnessTieBlockReason(state, id, tied)) return state;
  return withElectricalReset({ ...state, harnesses: { ...state.harnesses, [id]: { ...harness, tied } } });
}

export function getTopPlateFastenerBlockReason(state: FreeAssemblyState, fastened: boolean): BlockReason | null {
  if (!state.parts["frame.top"].installed) return blockReason(null, "Верхняя пластина не установлена.", "Крепить пока нечего.", "Сначала установите верхнюю пластину.");
  if (fastened) return null;
  if (state.poweredOn) return poweredRemovalReason();
  return state.parts.battery.installed
    ? blockReason("order", "Аккумулятор закрывает крепёж пластины.", "До винтов не добраться.", "Сначала снимите аккумулятор.")
    : null;
}

export function setTopPlateFasteners(state: FreeAssemblyState, fastened: boolean): FreeAssemblyState {
  const part = state.parts["frame.top"];
  if (Boolean(part.fastenersInstalled) === fastened || getTopPlateFastenerBlockReason(state, fastened)) return state;
  return withElectricalReset({ ...state, parts: { ...state.parts, "frame.top": { ...part, fastenersInstalled: fastened } } });
}

/** Tightens or removes a propeller nut. Only the pre-flight confirmations are invalidated: the bench power test stays valid. */
export function setPropellerNut(state: FreeAssemblyState, id: PropellerPartId, tightened: boolean): FreeAssemblyState {
  const part = state.parts[id];
  if (!part.installed || Boolean(part.fastenersInstalled) === tightened) return state;
  return { ...state, parts: { ...state.parts, [id]: { ...part, fastenersInstalled: tightened } }, flightChecks: createFlightChecks() };
}

export function getBatteryStrapBlockReason(state: FreeAssemblyState, strapped: boolean): BlockReason | null {
  if (!state.parts.battery.installed) return blockReason(null, "Аккумулятор не установлен.", "Затягивать ремень не на чем.", "Сначала установите аккумулятор на верхнюю пластину.");
  if (state.poweredOn) {
    return blockReason("power-safety", "Аккумулятор подключён.", "Возясь с ремнём, можно выдернуть или повредить силовой провод.", "Сначала отключите аккумулятор.");
  }
  return !strapped && anyPropellerInstalled(state)
    ? blockReason("power-safety", "На моторах стоят пропеллеры.", "Снимать аккумулятор рядом с винтами опасно.", "Сначала снимите пропеллеры.")
    : null;
}

/** Tightens or opens the battery strap; an open strap also frees the balance lead. */
export function setBatteryStrapped(state: FreeAssemblyState, strapped: boolean): FreeAssemblyState {
  const part = state.parts.battery;
  if (Boolean(part.fastenersInstalled) === strapped || getBatteryStrapBlockReason(state, strapped)) return state;
  return withElectricalReset({ ...state, parts: { ...state.parts, battery: { ...part, fastenersInstalled: strapped, balanceLeadTucked: false } } });
}

export function tuckBalanceLead(state: FreeAssemblyState): FreeAssemblyState {
  const part = state.parts.battery;
  if (!part.installed || !part.fastenersInstalled || part.balanceLeadTucked || state.poweredOn) return state;
  return withElectricalReset({ ...state, parts: { ...state.parts, battery: { ...part, balanceLeadTucked: true } } });
}

export function getAntennaBlockReason(state: FreeAssemblyState, installed: boolean): BlockReason | null {
  if (!state.parts.vtx.installed) return blockReason(null, "Видеопередатчик не установлен.", "Антенну не к чему прикрутить.", "Сначала установите видеопередатчик.");
  return !installed && state.poweredOn
    ? blockReason("power-safety", "Нельзя снимать антенну под питанием.", "Передатчик без нагрузки перегреется и выйдет из строя.", "Сначала отключите аккумулятор.")
    : null;
}

export function setAntennaInstalled(state: FreeAssemblyState, installed: boolean): FreeAssemblyState {
  const part = state.parts.vtx;
  if (Boolean(part.antennaInstalled) === installed || getAntennaBlockReason(state, installed)) return state;
  return withElectricalReset({ ...state, parts: { ...state.parts, vtx: { ...part, antennaInstalled: installed } } });
}

/** What still makes connecting the battery unsafe once the drone is assembled; null when it may be plugged in. */
export function getPowerSafetyBlockReason(state: FreeAssemblyState): BlockReason | null {
  if (!state.parts.vtx.antennaInstalled) {
    return blockReason("power-safety", "Антенна видеопередатчика не прикручена.", "Без неё передатчик сгорит при включении.", "Прикрутите антенну видеопередатчика.");
  }
  if (!state.parts.battery.installed) return null;
  if (!state.parts.battery.fastenersInstalled) {
    return blockReason("power-safety", "Ремень аккумулятора не затянут.", "Незакреплённый аккумулятор сместится и вырвет силовой провод.", "Затяните ремень аккумулятора.");
  }
  if (!state.parts.battery.balanceLeadTucked) {
    return blockReason("power-safety", "Балансировочный разъём свисает.", "Свисающий провод попадёт в пропеллеры.", "Заправьте балансировочный разъём под ремень.");
  }
  return null;
}

export function isFrameClosed(state: FreeAssemblyState): boolean {
  return state.parts["frame.top"].installed && Boolean(state.parts["frame.top"].fastenersInstalled);
}

export type PowerLeadOperation = "heatshrink" | "solder" | "insulate" | "desolder";

function poweredSolderingReason(): BlockReason {
  return blockReason("power-safety", "Аккумулятор подключён.", "Паять под питанием нельзя: жало замкнёт контакты.", "Сначала отключите аккумулятор.");
}

export function getPowerLeadBlockReason(state: FreeAssemblyState, operation: PowerLeadOperation): BlockReason | null {
  if (!state.parts["stack.esc"].installed) {
    return blockReason("order", "Плата ESC не установлена.", "Силовой жгут идёт к её площадкам: без неё разъём не к чему подключить.", "Сначала установите плату ESC.");
  }
  if (state.poweredOn) return poweredSolderingReason();
  const joints = POLARITIES.map((polarity) => state.xt60.connector[polarity]);
  const anySoldered = joints.some(Boolean);
  if (operation === "heatshrink") {
    return anySoldered
      ? blockReason("xt60", "Провода уже припаяны к разъёму.", "Термоусадку на них уже не надеть.", "Отпаяйте провода от XT60.")
      : null;
  }
  if (operation === "solder") return state.xt60.insulated ? blockReason(null, "Контакты уже закрыты термоусадкой.", "Паять больше нечего.", "Чтобы перепаять, отпаяйте провода от разъёма.") : null;
  if (operation === "desolder") return anySoldered ? null : blockReason(null, "Провода ещё не припаяны к разъёму.", "Отпаивать нечего.", "Припаяйте провода к контактам XT60.");
  if (!joints.every(Boolean)) return blockReason("order", "Припаян не каждый провод.", "Термоусадка закроет контакт, к которому потом не подпаяться.", "Сначала припаяйте оба провода к разъёму XT60.");
  if (!state.xt60.heatshrinkFitted) {
    return blockReason(
      "xt60",
      "Термоусадка не надета: закрыть контакты нечем.",
      "Оголённые контакты разъёма замкнут на раму или друг на друга.",
      "Отпаяйте провода от разъёма, наденьте термоусадку и припаяйте заново.",
    );
  }
  return null;
}

const oppositePolarity = (polarity: Polarity): Polarity => (polarity === "positive" ? "negative" : "positive");

/** Contact a soldered battery wire sits in; null while the wire is loose. */
export function getXt60LeadContact(state: FreeAssemblyState, lead: Polarity): Polarity | null {
  if (!state.xt60.connector[lead]) return null;
  return state.xt60.reversed ? oppositePolarity(lead) : lead;
}

/**
 * Why a battery wire cannot go into the chosen XT60 contact.
 * A wire in the other polarity's contact is accepted: like on a real bench, the mistake shows up only at the checks.
 */
export function getXt60LeadBlockReason(state: FreeAssemblyState, lead: Polarity, contact: Polarity): BlockReason | null {
  const powerLeadReason = getPowerLeadBlockReason(state, "solder");
  if (powerLeadReason) return powerLeadReason;
  if (state.xt60.connector[lead]) return blockReason(null, `${XT60_LEAD_LABELS[lead]} провод уже припаян.`, "Повторная пайка не нужна.", "Перейдите к следующему проводу.");
  if (getXt60LeadContact(state, oppositePolarity(lead)) === contact) {
    return blockReason(null, `Контакт «${XT60_CONTACT_LABELS[contact]}» уже занят.`, "В один контакт разъёма входит один провод.", "Выберите свободный контакт.");
  }
  return null;
}

export function fitXt60Heatshrink(state: FreeAssemblyState): FreeAssemblyState {
  if (state.xt60.heatshrinkFitted || getPowerLeadBlockReason(state, "heatshrink")) return state;
  return { ...state, xt60: { ...state.xt60, heatshrinkFitted: true } };
}

/** Solders one battery wire into an XT60 contact; the first wire decides whether the connector ends up reversed. */
export function solderXt60Lead(state: FreeAssemblyState, lead: Polarity, contact: Polarity): FreeAssemblyState {
  if (getXt60LeadBlockReason(state, lead, contact)) return state;
  const reversed = state.xt60.connector[oppositePolarity(lead)] ? state.xt60.reversed : lead !== contact;
  return withElectricalReset({ ...state, xt60: { ...state.xt60, connector: { ...state.xt60.connector, [lead]: true }, reversed } });
}

export function insulateXt60(state: FreeAssemblyState): FreeAssemblyState {
  if (state.xt60.insulated || getPowerLeadBlockReason(state, "insulate")) return state;
  return withElectricalReset({ ...state, xt60: { ...state.xt60, insulated: true } });
}

/** Frees both wires from the connector; shrunk heat-shrink is cut off and has to be fitted again. */
export function desolderXt60(state: FreeAssemblyState): FreeAssemblyState {
  if (getPowerLeadBlockReason(state, "desolder")) return state;
  return withLooseHarnessesReset(withElectricalReset({
    ...state,
    xt60: { heatshrinkFitted: state.xt60.heatshrinkFitted && !state.xt60.insulated, connector: { positive: false, negative: false }, reversed: false, insulated: false },
  }));
}

export function getCapacitorInsulationBlockReason(state: FreeAssemblyState): BlockReason | null {
  if (state.poweredOn) return poweredSolderingReason();
  return CAPACITOR_WIRE_IDS.every((wireId) => state.solderedWires[wireId])
    ? null
    : blockReason("order", "Выводы конденсатора не припаяны.", "Термоусадка закроет вывод, который потом не подпаять.", "Сначала припаяйте оба вывода конденсатора.");
}

export function insulateCapacitor(state: FreeAssemblyState): FreeAssemblyState {
  if (state.capacitorInsulated || getCapacitorInsulationBlockReason(state)) return state;
  return withElectricalReset({ ...state, capacitorInsulated: true });
}

export function isDroneWiringComplete(state: FreeAssemblyState): boolean {
  return getMissingDroneWires(state).length === 0;
}

/** The drone is assembled, closed and free of propellers: it can be probed and powered on the bench. */
export function isReadyForBenchPower(state: FreeAssemblyState): boolean {
  return getMissingPowerTestParts(state).length === 0 && isDroneWiringComplete(state) && isDroneRoutingComplete(state) && isStackSecured(state) && areMotorsSecured(state) && isFrameClosed(state) && getPowerSafetyBlockReason(state) === null && !anyPropellerInstalled(state);
}

/** A wiring mistake that nothing refused while soldering and that only shows up on the power rail. */
export type PowerFault = "short" | "reversed";

/** Bare XT60 contacts touch under the strap and short the rail; swapped wires feed the board backwards. */
export function getPowerFault(state: FreeAssemblyState): PowerFault | null {
  if (!POLARITIES.every((lead) => state.xt60.connector[lead])) return null;
  if (!state.xt60.insulated) return "short";
  return state.xt60.reversed ? "reversed" : null;
}

export const PROBE_POINTS = [
  "xt60.positive",
  "xt60.negative",
  "esc.positive",
  "esc.negative",
  "fc.5v",
  "fc.9v",
  "fc.gnd",
] as const;
export type ProbePoint = (typeof PROBE_POINTS)[number];
export const PROBE_MODES = ["continuity", "resistance", "voltage", "current"] as const;
export type ProbeMode = (typeof PROBE_MODES)[number];
export const PROBE_MODE_LABELS: Record<ProbeMode, string> = {
  continuity: "Прозвонка",
  resistance: "Сопротивление",
  voltage: "Напряжение",
  current: "Ток",
};
export const PROBE_POINT_LABELS: Record<ProbePoint, string> = {
  "xt60.positive": "Разъём XT60: контакт «+»",
  "xt60.negative": "Разъём XT60: контакт «−»",
  "esc.positive": "Плата ESC: силовая площадка «+»",
  "esc.negative": "Плата ESC: силовая площадка «−»",
  "fc.5v": "Плата FC: площадка 5 В",
  "fc.9v": "Плата FC: площадка 9 В",
  "fc.gnd": "Плата FC: площадка GND",
};

const PROBE_POINT_PHRASES: Record<ProbePoint, string> = {
  "xt60.positive": "контактом «+» разъёма XT60",
  "xt60.negative": "контактом «−» разъёма XT60",
  "esc.positive": "силовой площадкой «+» платы ESC",
  "esc.negative": "силовой площадкой «−» платы ESC",
  "fc.5v": "площадкой 5 В платы FC",
  "fc.9v": "площадкой 9 В платы FC",
  "fc.gnd": "площадкой GND платы FC",
};

const isFcPoint = (point: ProbePoint) => point.startsWith("fc.");
const isPowerRailPoint = (point: ProbePoint) => point.startsWith("xt60.") || point.startsWith("esc.");
const usesFcPoint = (a: ProbePoint, b: ProbePoint) => isFcPoint(a) || isFcPoint(b);

/** The bare reading, as it is told in both modes. */
export function describeProbeReading(a: ProbePoint, b: ProbePoint, beep: boolean): string {
  return `Мультиметр ${beep ? "пищит" : "молчит"} между ${PROBE_POINT_PHRASES[a]} и ${PROBE_POINT_PHRASES[b]}.`;
}

/** What a multimeter in continuity mode shows between two points, and what it means for the checks. */
export interface ProbeReading {
  beep: boolean;
  /** The check this pair of points answers; null when the pair settles neither. */
  check: DroneSafetyCheck | null;
  passed: boolean;
  /** The wiring mistake the reading gives away. */
  fault: BlockReason | null;
}

/** Why the power rail cannot be probed yet. */
export function getProbeBlockReason(state: FreeAssemblyState): BlockReason | null {
  if (state.poweredOn) return blockReason("power-safety", "Аккумулятор подключён.", "Прозвонка под напряжением ничего не покажет и сожжёт прибор.", "Сначала отключите аккумулятор.");
  if (!isReadyForBenchPower(state)) return blockReason(null, "Дрон ещё не готов к проверке.", "Прозванивать пока нечего.", "Завершите сборку, укладку проводов и снимите пропеллеры.");
  return null;
}

/** The multimeter works before the drone is ready, but only after the power stage exists. */
export function getMultimeterBlockReason(state: FreeAssemblyState, mode: ProbeMode, points?: readonly [ProbePoint, ProbePoint]): BlockReason | null {
  if (!state.parts["stack.esc"].installed) {
    return blockReason("order", "Плата ESC не установлена.", "Силовые площадки и жгут XT60 ещё не смонтированы: измерять нечего.", "Сначала установите плату ESC.");
  }
  if (points && points.some(isFcPoint) && !state.parts["stack.fc"].installed) {
    return blockReason("order", "Плата FC не установлена.", "Площадки 5 В, 9 В и GND ещё не смонтированы: измерять нечего.", "Сначала установите полётный контроллер.");
  }
  if ((mode === "continuity" || mode === "resistance") && state.poweredOn) {
    return blockReason(
      "power-safety",
      "Аккумулятор подключён.",
      mode === "resistance"
        ? "Измерение сопротивления под напряжением искажает показания и может вывести прибор из строя."
        : "Прозвонка под напряжением не имеет смысла, а прибор может выйти из строя.",
      "Отключите аккумулятор или переключите мультиметр в режим напряжения.",
    );
  }
  return null;
}

const probeSide = (point: ProbePoint) => point.split(".")[0];
const probeSign = (point: ProbePoint) => point.split(".")[1] as Polarity;

function shortFault(a: ProbePoint, b: ProbePoint): BlockReason {
  return blockReason(
    "xt60",
    describeProbeReading(a, b, true),
    "Плюс и минус питания замкнуты: аккумулятор отдаст в это замыкание весь свой ток, провода и ESC сгорят.",
    "Оголённые контакты разъёма XT60 касаются друг друга: закройте их термоусадкой.",
  );
}

function reversedFault(a: ProbePoint, b: ProbePoint, beep: boolean): BlockReason {
  return blockReason(
    "xt60",
    describeProbeReading(a, b, beep),
    "Плюс разъёма не приходит на плюс платы: при подключении аккумулятора ESC получит обратную полярность и сгорит.",
    "Провода в разъёме перепутаны: отпаяйте их от XT60 и припаяйте красный к «+», чёрный — к «−».",
  );
}

/** Reading between two different points of the unpowered rail; null when the rail cannot be probed. */
export function readProbe(state: FreeAssemblyState, a: ProbePoint, b: ProbePoint): ProbeReading | null {
  if (a === b || getProbeBlockReason(state) || !isPowerRailPoint(a) || !isPowerRailPoint(b)) return null;
  const short = getPowerFault(state) === "short";
  // An XT60 contact reaches the board through the wire soldered into it.
  const rail = (point: ProbePoint) => (probeSide(point) === "xt60" && state.xt60.reversed ? oppositePolarity(probeSign(point)) : probeSign(point));
  const beep = short || rail(a) === rail(b);
  if (probeSide(a) === probeSide(b)) return { beep, check: "continuity", passed: !beep, fault: beep ? shortFault(a, b) : null };
  if (probeSign(a) === probeSign(b)) return { beep, check: "polarity", passed: beep, fault: beep ? null : reversedFault(a, b, beep) };
  return { beep, check: null, passed: false, fault: beep ? (short ? shortFault(a, b) : reversedFault(a, b, beep)) : null };
}

/**
 * Continuity of the power rail at the current assembly state. The meter works before the drone is ready:
 * points are connected only when the wire is soldered at the ESC pad and its XT60 contact is soldered too.
 */
export function readProbeContinuity(state: FreeAssemblyState, a: ProbePoint, b: ProbePoint): boolean | null {
  if (a === b) return null;
  const parent = new Map<string, string>();
  const find = (id: string): string => {
    const owner = parent.get(id);
    if (!owner) {
      parent.set(id, id);
      return id;
    }
    if (owner === id) return id;
    const root = find(owner);
    parent.set(id, root);
    return root;
  };
  const union = (left: string, right: string) => {
    const aRoot = find(left);
    const bRoot = find(right);
    if (aRoot !== bRoot) parent.set(aRoot, bRoot);
  };
  for (const lead of POLARITIES) {
    const contact = getXt60LeadContact(state, lead);
    if (contact) union(`lead.${lead}`, `xt60.${contact}`);
    if (state.solderedWires[`xt60:${lead}`]) union(`esc.${lead}`, `lead.${lead}`);
  }
  if (getPowerFault(state) === "short") union("xt60.positive", "xt60.negative");
  if (state.parts["stack.fc"].installed) union("fc.gnd", "esc.negative");
  return find(a) === find(b);
}

/** Nominal voltage of the selected battery pack in the multimeter display. */
export function getNominalBatteryVoltage(batteryCells: number): number {
  return Math.round(batteryCells * 3.7 * 10) / 10;
}

/** DC voltage between probe points. The battery is connected only while the bench test says it is. */
export function readProbeVoltage(state: FreeAssemblyState, a: ProbePoint, b: ProbePoint, batteryCells: number): number | null {
  if (a === b) return null;
  if (usesFcPoint(a, b) && !state.parts["stack.fc"].installed) return null;
  if (!state.poweredOn) return 0;
  const pack = getNominalBatteryVoltage(batteryCells);
  const potential = (point: ProbePoint): number => {
    if (point === "fc.5v") return 5;
    if (point === "fc.9v") return 9;
    if (point === "fc.gnd") return 0;
    if (point === "xt60.negative" || point === "esc.negative") return 0;
    return pack;
  };
  return Math.round(Math.abs(potential(a) - potential(b)) * 10) / 10;
}

export function describeVoltageReading(a: ProbePoint, b: ProbePoint, volts: number): string {
  const value = Number.isInteger(volts) ? String(volts) : volts.toFixed(1).replace(".", ",");
  return `Мультиметр показывает ${value} В между ${PROBE_POINT_PHRASES[a]} и ${PROBE_POINT_PHRASES[b]}.`;
}

/** Resistance between probe points; Infinity means an open circuit. Only valid without power. */
export function readProbeResistance(state: FreeAssemblyState, a: ProbePoint, b: ProbePoint): number | null {
  if (a === b || state.poweredOn) return null;
  if (usesFcPoint(a, b) && !state.parts["stack.fc"].installed) return null;
  if (isPowerRailPoint(a) && isPowerRailPoint(b)) {
    const connected = readProbeContinuity(state, a, b);
    if (connected === null) return null;
    if (connected) return getPowerFault(state) === "short" ? 0.2 : 0.1;
    return Infinity;
  }
  if (isFcPoint(a) && isFcPoint(b)) {
    if (a === "fc.gnd" || b === "fc.gnd") {
      if (a === "fc.5v" || b === "fc.5v") return 1200;
      if (a === "fc.9v" || b === "fc.9v") return 900;
    }
    return 5000;
  }
  const groundToNegative = (a === "fc.gnd" && (b === "xt60.negative" || b === "esc.negative"))
    || (b === "fc.gnd" && (a === "xt60.negative" || a === "esc.negative"));
  return groundToNegative ? 0.1 : Infinity;
}

export function describeResistanceReading(a: ProbePoint, b: ProbePoint, ohms: number): string {
  const value = Number.isFinite(ohms)
    ? ohms >= 1000
      ? `${(ohms / 1000).toFixed(1).replace(".", ",")} кОм`
      : `${String(ohms).replace(".", ",")} Ом`
    : "OL (обрыв)";
  return `Мультиметр показывает ${value} между ${PROBE_POINT_PHRASES[a]} и ${PROBE_POINT_PHRASES[b]}.`;
}

/** DC current in a broken power lead. The meter reads only when the battery is connected. */
export function readProbeCurrent(state: FreeAssemblyState, a: ProbePoint, b: ProbePoint): number | null {
  if (a === b) return null;
  if (!state.poweredOn) return 0;
  const positiveBreak = (a === "xt60.positive" && b === "esc.positive") || (a === "esc.positive" && b === "xt60.positive");
  const negativeBreak = (a === "xt60.negative" && b === "esc.negative") || (a === "esc.negative" && b === "xt60.negative");
  if (!positiveBreak && !negativeBreak) return null;
  return state.testingMotorId ? 2.4 : 0.35;
}

export function describeCurrentReading(a: ProbePoint, b: ProbePoint, amps: number): string {
  const value = Number.isInteger(amps) ? String(amps) : amps.toFixed(2).replace(".", ",").replace(/0$/, "");
  return `Мультиметр показывает ${value} А в разрыве между ${PROBE_POINT_PHRASES[a]} и ${PROBE_POINT_PHRASES[b]}.`;
}

/** Probes two points; a reading that settles a check in the drone's favour completes that check. */
export function applyProbe(state: FreeAssemblyState, a: ProbePoint, b: ProbePoint): FreeAssemblyState {
  const reading = readProbe(state, a, b);
  if (!reading?.passed || !reading.check) return state;
  if (reading.check === "polarity") return state.polarityChecked ? state : { ...state, polarityChecked: true };
  return state.continuityChecked ? state : { ...state, continuityChecked: true };
}

const STANDARD_PROBES: Record<DroneSafetyCheck, [ProbePoint, ProbePoint]> = {
  polarity: ["xt60.positive", "esc.positive"],
  continuity: ["xt60.positive", "xt60.negative"],
};

/** Runs the usual probe for a check: plus to plus for polarity, plus to minus for a short. */
export function completeDroneCheck(state: FreeAssemblyState, check: DroneSafetyCheck): FreeAssemblyState {
  return applyProbe(state, ...STANDARD_PROBES[check]);
}

export function getCurrentLimiterBlockReason(state: FreeAssemblyState): BlockReason | null {
  if (state.poweredOn) return blockReason("power-safety", "Аккумулятор подключён.", "Ограничитель включают в разрыв до подачи питания: под напряжением цепь не размыкают.", "Сначала отключите аккумулятор.");
  return !state.limiterFitted && !isReadyForBenchPower(state)
    ? blockReason(null, "Дрон ещё не готов к пробному включению.", "Ограничитель подключают к полностью собранной цепи без пропеллеров.", "Завершите сборку и снимите пропеллеры.")
    : null;
}

/** Puts the current limiter between the battery and the drone, or takes it out. */
export function setCurrentLimiter(state: FreeAssemblyState, fitted: boolean): FreeAssemblyState {
  if (state.limiterFitted === fitted || getCurrentLimiterBlockReason(state)) return state;
  return { ...state, limiterFitted: fitted };
}

/**
 * What connecting the battery leads to.
 * "limited": the limiter's lamp glows and no current reaches the board. "damaged": the fault got the full battery current.
 */
export type PowerOnOutcome =
  | { kind: "on" }
  | { kind: "blocked"; reason: BlockReason | null }
  | { kind: "limited"; reason: BlockReason }
  | { kind: "damaged"; reason: BlockReason };

export function getPowerOnOutcome(state: FreeAssemblyState): PowerOnOutcome {
  if (!isReadyForBenchPower(state)) return { kind: "blocked", reason: null };
  const fault = getPowerFault(state);
  if (fault && state.limiterFitted) {
    return {
      kind: "limited",
      reason: blockReason(
        "xt60",
        "Лампа ограничителя тока горит в полный накал.",
        "В силовой цепи ошибка, но ограничитель не пустил ток в плату, и она цела. Без него ESC сгорел бы.",
        fault === "short"
          ? "Отключите аккумулятор: оголённые контакты XT60 замкнуты, закройте их термоусадкой."
          : "Отключите аккумулятор: провода в разъёме XT60 перепутаны, отпаяйте и припаяйте их заново.",
      ),
    };
  }
  if (fault) {
    return {
      kind: "damaged",
      reason: blockReason(
        "power-safety",
        "Аккумулятор подключён напрямую к цепи с ошибкой: плата ESC сгорела.",
        "На реальном дроне плату регуляторов пришлось бы менять; в тренажёре она заменена.",
        "Найдите ошибку прозвонкой, исправьте её и подавайте первое питание через ограничитель тока.",
      ),
    };
  }
  if (!state.limiterFitted && !(state.polarityChecked && state.continuityChecked)) {
    return {
      kind: "blocked",
      reason: blockReason(
        "power-safety",
        "Питание подаётся вслепую: цепь не прозвонена, ограничителя тока нет.",
        "Если в сборке осталось замыкание или переполюсовка, ESC сгорит в первую же секунду.",
        "Прозвоните полярность и цепь на замыкание или подключите аккумулятор через ограничитель тока.",
      ),
    };
  }
  return { kind: "on" };
}

/** True when connecting the battery now powers the drone up. */
export function canPowerDrone(state: FreeAssemblyState): boolean {
  return getPowerOnOutcome(state).kind === "on";
}

/** Connects or disconnects the battery; the bench test counts only once the motor spin has been checked under power. */
export function toggleDronePower(state: FreeAssemblyState): FreeAssemblyState {
  if (state.poweredOn) return { ...state, poweredOn: false, testingMotorId: null };
  return canPowerDrone(state) ? { ...state, poweredOn: true, testingMotorId: null } : state;
}

export function getMotorTestBlockReason(state: FreeAssemblyState): BlockReason | null {
  if (!state.poweredOn) return blockReason(null, "Аккумулятор отключён.", "Мотор не сможет вращаться.", "Подключите аккумулятор без пропеллеров.");
  if (anyPropellerInstalled(state)) return blockReason("power-safety", "На моторах установлены пропеллеры.", "Запуск мотора с винтом на рабочем столе опасен.", "Снимите все пропеллеры.");
  return isReadyForBenchPower(state) ? null : blockReason(null, "Дрон ещё не готов к проверке моторов.", "Запускать незакреплённый или неподключённый мотор нельзя.", "Завершите сборку и подключение проводов.");
}

export function startMotorTest(state: FreeAssemblyState, id: MotorPartId): FreeAssemblyState {
  if (getMotorTestBlockReason(state)) return state;
  return { ...state, testingMotorId: id };
}

export function stopMotorTest(state: FreeAssemblyState): FreeAssemblyState {
  return state.testingMotorId === null ? state : { ...state, testingMotorId: null };
}

export function getMotorDirectionConfirmationBlockReason(state: FreeAssemblyState, id: MotorPartId, observed: SpinDirection): BlockReason | null {
  const testReason = getMotorTestBlockReason(state);
  if (testReason) return testReason;
  if (state.testingMotorId !== id) return blockReason("order", "Сначала запустите мотор, направление которого проверяете.", "Нельзя подтвердить вращение, которого вы не видели.", "Запустите этот мотор и посмотрите на его ротор.");
  return observed === getMotorSpin(state, id)
    ? null
    : blockReason("orientation", "Выбрано не то направление, которое вращается в сцене.", "Если принять ошибочное наблюдение, пропеллер будет поставлен неверно.", "Ещё раз посмотрите на ротор и выберите CW или CCW.");
}

export function getWrongMotorDirectionReason(state: FreeAssemblyState, id: MotorPartId): BlockReason | null {
  const actual = getMotorSpin(state, id);
  const expected = MOTOR_SPIN[id];
  if (actual === expected) return null;
  return blockReason(
    "orientation",
    `«${DRONE_PART_LABELS[id]}» вращается ${SPIN_LABELS[actual].toLowerCase()}, а по схеме должен ${SPIN_LABELS[expected].toLowerCase()}.`,
    "С пропеллером на таком моторе дрон перевернётся при взлёте.",
    "Измените направление в настройках ESC или отключите аккумулятор и поменяйте местами два фазных провода, затем повторите проверку.",
  );
}

function areMotorDirectionsConfirmed(state: FreeAssemblyState): boolean {
  return MOTOR_PART_IDS.every((id) => state.motorDirectionChecks[id] && getMotorSpin(state, id) === MOTOR_SPIN[id]);
}

export function confirmMotorDirection(state: FreeAssemblyState, id: MotorPartId, observed: SpinDirection): FreeAssemblyState {
  if (getMotorDirectionConfirmationBlockReason(state, id, observed)) return state;
  const motorDirectionChecks = { ...state.motorDirectionChecks, [id]: true };
  const next = { ...state, motorDirectionChecks, testingMotorId: null };
  return { ...next, powerTested: areMotorDirectionsConfirmed(next) };
}

export function reverseMotorDirectionInEsc(state: FreeAssemblyState, id: MotorPartId): FreeAssemblyState {
  if (!state.poweredOn || anyPropellerInstalled(state) || !state.motorDirectionChecks[id] || !getWrongMotorDirectionReason(state, id)) return state;
  const motorDirections = { ...state.motorDirections, [id]: MOTOR_SPIN[id] };
  return {
    ...state,
    motorDirections,
    motorDirectionChecks: { ...state.motorDirectionChecks, [id]: false },
    testingMotorId: null,
    powerTested: false,
  };
}

export function swapMotorPhaseWires(state: FreeAssemblyState, id: MotorPartId): FreeAssemblyState {
  const wires = DRONE_WIRE_IDS.filter((wireId) => getWireOwnerPart(wireId) === id);
  if (state.poweredOn || anyPropellerInstalled(state) || !state.motorDirectionChecks[id] || !getWrongMotorDirectionReason(state, id) || wires.some((wireId) => !state.solderedWires[wireId])) return state;
  return withElectricalReset({ ...state, motorDirections: { ...state.motorDirections, [id]: MOTOR_SPIN[id] } });
}

function canUseFlightChecklist(state: FreeAssemblyState): boolean {
  return getMissingDroneParts(state).length === 0 && isDroneWiringComplete(state) && isDroneRoutingComplete(state) && isStackSecured(state) && areMotorsSecured(state) && isFrameClosed(state) && getPowerSafetyBlockReason(state) === null && arePropellersSecured(state) && state.powerTested && !state.poweredOn && !state.limiterFitted;
}

export function toggleDroneFlightCheck(state: FreeAssemblyState, check: FlightCheckId): FreeAssemblyState {
  if (!FLIGHT_CHECK_IDS.includes(check) || !canUseFlightChecklist(state)) return state;
  return { ...state, flightChecks: { ...state.flightChecks, [check]: !state.flightChecks[check] } };
}

export function isDroneFlightReady(state: FreeAssemblyState): boolean {
  return canUseFlightChecklist(state) && FLIGHT_CHECK_IDS.every((id) => state.flightChecks[id]);
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Parts in the order a build usually goes, up to the point where wiring starts. */
const RECOMMENDED_PART_ORDER: DronePartId[] = [
  "frame.bottom",
  ...FRAME_ARM_IDS,
  ...MOTOR_PART_IDS,
  ...STACK_PART_IDS,
  "frame.standoffs",
  "frame.sides",
  "camera",
  "vtx",
  "receiver",
  "capacitor",
];

/** Where the recommended action happens, so the interface can lead the user there. */
export type RecommendedTarget =
  | { kind: "part"; partId: DronePartId }
  | { kind: "wiring" }
  | { kind: "harness"; harnessId: HarnessId }
  | { kind: "launch" }
  | null;

export interface RecommendedAction {
  text: string;
  target: RecommendedTarget;
}

/**
 * One suggested next action for the free build. It only advises: nothing but physical
 * dependencies is enforced, so the user may ignore it and work in another order.
 */
export function getRecommendedAction(state: FreeAssemblyState, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): RecommendedAction {
  const partStep = (id: DronePartId): RecommendedAction | null => {
    const part = state.parts[id];
    const label = DRONE_PART_LABELS[id];
    const operation = getPartOperation(state, id, context);
    const target: RecommendedTarget = { kind: "part", partId: id };
    if (!part.installed) return { text: operation.pending && operation.action ? `${lowerFirst(operation.action.label)} — «${label}»` : `установить «${label}»`, target };
    if (!operation.pending) return null;
    return { text: operation.action ? `${lowerFirst(operation.action.label)} — «${label}»` : `выбрать длину винтов — «${label}»`, target };
  };
  const firstStep = (ids: readonly DronePartId[]) => ids.map(partStep).find((step) => step !== null) ?? null;
  const wiring: RecommendedTarget = { kind: "wiring" };
  const launch: RecommendedTarget = { kind: "launch" };

  if (state.poweredOn && !state.powerTested) return { text: "сверить направление вращения моторов", target: launch };
  if (state.poweredOn) return { text: "отключить аккумулятор после пробного включения", target: launch };
  const buildStep = firstStep(RECOMMENDED_PART_ORDER);
  if (buildStep) return buildStep;
  const missingWires = getMissingDroneWires(state).length;
  if (missingWires > 0) return { text: `припаять провода в панели «Подключение проводов» — осталось ${missingWires}`, target: wiring };
  if (!state.xt60.insulated) return { text: "собрать разъём XT60: термоусадка, пайка, изоляция контактов", target: wiring };
  if (!state.capacitorInsulated) return { text: "изолировать выводы конденсатора", target: wiring };
  const looseHarness = HARNESS_IDS.find((id) => !state.harnesses[id].tied);
  if (looseHarness) return { text: `уложить и закрепить стяжкой — ${lowerFirst(HARNESS_LABELS[looseHarness])}`, target: { kind: "harness", harnessId: looseHarness } };
  const closingStep = firstStep(["frame.top", "battery"]);
  if (closingStep) return closingStep;
  if (!state.powerTested) {
    if (!state.polarityChecked) return { text: "прозвонить полярность питания мультиметром", target: launch };
    if (!state.continuityChecked) return { text: "прозвонить силовую цепь на короткое замыкание", target: launch };
    return { text: "подключить аккумулятор для пробного включения", target: launch };
  }
  if (state.limiterFitted) return { text: "снять ограничитель тока после пробного включения", target: launch };
  const propellerStep = firstStep(PROPELLER_PART_IDS);
  if (propellerStep) return propellerStep;
  const openChecks = FLIGHT_CHECK_IDS.filter((id) => !state.flightChecks[id]).length;
  return openChecks > 0
    ? { text: `подтвердить пункты предполётного чек-листа — осталось ${openChecks}`, target: launch }
    : { text: "сборка завершена: дрон готов к предполётной подготовке", target: null };
}

export function getRecommendedStep(state: FreeAssemblyState, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): string {
  return getRecommendedAction(state, context).text;
}

/** What a row of the parts list says about a part at a glance. */
export type PartStatus = "table" | "action" | "done";

export function getPartStatus(state: FreeAssemblyState, id: DronePartId, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): PartStatus {
  if (!state.parts[id].installed) return "table";
  return getPartOperation(state, id, context).pending ? "action" : "done";
}

export interface PartInstallOption {
  label: string;
  mountId?: MotorPartId;
}

/** Ways to put a part on the drone without dragging it; a propeller offers every free motor, right or wrong. */
export function getPartInstallOptions(state: FreeAssemblyState, id: DronePartId): PartInstallOption[] {
  if (state.parts[id].installed) return [];
  if (!isPropellerPartId(id)) return [{ label: "Установить на дрон" }];
  return MOTOR_PART_IDS.filter((motorId) => !getPropellerOnMotor(state, motorId)).map((motorId) => ({ label: `На «${DRONE_PART_LABELS[motorId]}»`, mountId: motorId }));
}

export const BUILD_STAGE_IDS = ["frame", "motors", "electronics", "wiring", "harness", "closing", "power", "propellers"] as const;
export type BuildStageId = (typeof BUILD_STAGE_IDS)[number];

export interface BuildStage {
  id: BuildStageId;
  label: string;
  done: number;
  total: number;
  complete: boolean;
}

const FRAME_STAGE_IDS: DronePartId[] = ["frame.bottom", ...FRAME_ARM_IDS, "frame.standoffs", "frame.sides"];
const ELECTRONICS_STAGE_IDS: DronePartId[] = [...STACK_PART_IDS, "camera", "vtx", "receiver", "capacitor"];

/** The whole build as eight stages with their own progress, for one overview above the scene. */
export function getBuildStages(state: FreeAssemblyState, context: PartOperationContext = DEFAULT_OPERATION_CONTEXT): BuildStage[] {
  const ready = (id: DronePartId) => getPartStatus(state, id, context) === "done";
  const count = (ids: readonly DronePartId[]) => ids.filter(ready).length;
  const stage = (id: BuildStageId, label: string, done: number, total: number, complete = done === total): BuildStage => ({ id, label, done, total, complete });
  const soldered = DRONE_WIRE_IDS.length - getMissingDroneWires(state).length;
  const battery = state.parts.battery;
  return [
    stage("frame", "Рама", count(FRAME_STAGE_IDS), FRAME_STAGE_IDS.length),
    stage("motors", "Моторы", count(MOTOR_PART_IDS), MOTOR_PART_IDS.length),
    stage("electronics", "Электроника", count(ELECTRONICS_STAGE_IDS), ELECTRONICS_STAGE_IDS.length),
    stage("wiring", "Провода", soldered, DRONE_WIRE_IDS.length, soldered === DRONE_WIRE_IDS.length && state.xt60.insulated && state.capacitorInsulated),
    stage("harness", "Жгуты", HARNESS_IDS.filter((id) => state.harnesses[id].tied).length, HARNESS_IDS.length),
    stage("closing", "Закрытие", Number(state.parts["frame.top"].installed) + Number(isFrameClosed(state)), 2),
    stage("power", "Питание", Number(battery.installed) + Number(Boolean(battery.fastenersInstalled)) + Number(Boolean(battery.balanceLeadTucked)) + Number(state.powerTested), 4),
    stage("propellers", "Пропеллеры", count(PROPELLER_PART_IDS), PROPELLER_PART_IDS.length),
  ];
}

/** First stage that still has work left; null once the drone is assembled. */
export function getCurrentBuildStage(stages: BuildStage[]): BuildStageId | null {
  return stages.find((stage) => !stage.complete)?.id ?? null;
}
