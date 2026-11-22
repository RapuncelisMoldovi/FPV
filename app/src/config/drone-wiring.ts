import type {
  BoardConnectionTarget,
  BoardEdge,
  FlightStackDefinition,
  PeripheralId,
} from "./flight-stacks";

export type SolderablePartId = "motors" | "camera" | "vtx" | "receiver" | "capacitor" | "xt60";
export type FcConnectionTarget = { board: "fc" } & BoardConnectionTarget;
export type EscConnectionTarget =
  | { board: "esc"; kind: "motor"; motorIndex: number; phaseIndex: number }
  | { board: "esc"; kind: "battery"; polarity: "positive" | "negative" };
export type DroneConnectionTarget = FcConnectionTarget | EscConnectionTarget;

export interface DroneWireDefinition {
  id: string;
  partId: SolderablePartId;
  signal: string;
  label: string;
  color: string;
  purpose: string;
  target: DroneConnectionTarget;
  motorIndex?: number;
  phaseIndex?: number;
  connectionIndex?: number;
  polarity?: "positive" | "negative";
}

export const WIRING_PART_LABELS: Record<SolderablePartId, string> = {
  motors: "Моторы",
  camera: "FPV-камера",
  vtx: "Видеопередатчик",
  receiver: "Приёмник",
  capacitor: "Конденсатор",
  xt60: "Разъём XT60",
};

const EDGE_LABELS: Record<BoardEdge, string> = {
  top: "верхний край",
  right: "правый край",
  bottom: "нижний край",
  left: "левый край",
};

const PERIPHERAL_PURPOSES: Record<PeripheralId, string[]> = {
  camera: [
    "Плюс питания камеры. Напряжение должно соответствовать её характеристикам.",
    "Общий минус питания и видеосигнала камеры.",
    "Видеосигнал камеры подаётся на вход CAM/VI полётного контроллера.",
  ],
  vtx: [
    "Плюс питания видеопередатчика. Перед подключением сверьте допустимое напряжение VTX.",
    "Общий минус питания и видеосигнала видеопередатчика.",
    "Видеовыход FC передаёт OSD-изображение на вход видеопередатчика.",
    "TX UART управляет каналом и мощностью VTX через SmartAudio или IRC Tramp.",
  ],
  receiver: [
    "Плюс питания приёмника. Обычно используется стабилизированные 4,5–5 В.",
    "Общий минус питания приёмника и линии UART.",
    "TX приёмника подключается к RX выбранного UART полётного контроллера.",
    "RX приёмника подключается к TX того же UART — линии перекрёстные.",
  ],
};

export function droneTargetKey(target: DroneConnectionTarget): string {
  if (target.board === "fc") {
    return target.kind === "pad"
      ? `fc:${target.edge}:${target.label}:${target.occurrence ?? 0}`
      : `fc:socket:${target.position.join(",")}`;
  }
  return target.kind === "motor"
    ? `esc:motor:${target.motorIndex}:${target.phaseIndex}`
    : `esc:battery:${target.polarity}`;
}

export function droneTargetsEqual(a: DroneConnectionTarget | null, b: DroneConnectionTarget | null): boolean {
  return Boolean(a && b && droneTargetKey(a) === droneTargetKey(b));
}

export function getFcConnectionTargets(config: FlightStackDefinition): FcConnectionTarget[] {
  return (Object.entries(config.padLabels) as Array<[BoardEdge, string[]]>).flatMap(([edge, labels]) => {
    const occurrences = new Map<string, number>();
    return labels.map((label) => {
      const occurrence = occurrences.get(label) ?? 0;
      occurrences.set(label, occurrence + 1);
      return { board: "fc", kind: "pad", edge, label, occurrence };
    });
  });
}

export function getEscConnectionTargets(): EscConnectionTarget[] {
  return [
    ...Array.from({ length: 4 }, (_, motorIndex) =>
      Array.from({ length: 3 }, (_, phaseIndex): EscConnectionTarget => ({ board: "esc", kind: "motor", motorIndex, phaseIndex })),
    ).flat(),
    { board: "esc", kind: "battery", polarity: "positive" },
    { board: "esc", kind: "battery", polarity: "negative" },
  ];
}

/** Pads offered for a wire: only its own board while training, both boards in an exam so the board is not a hint. */
export function getWireTargetChoices(config: FlightStackDefinition, wire: DroneWireDefinition, ownBoardOnly: boolean): DroneConnectionTarget[] {
  if (!ownBoardOnly) return [...getFcConnectionTargets(config), ...getEscConnectionTargets()];
  return wire.target.board === "esc" ? getEscConnectionTargets() : getFcConnectionTargets(config);
}

export function getDroneTargetLabel(target: DroneConnectionTarget): string {
  if (target.board === "esc") {
    return target.kind === "motor"
      ? `M${target.motorIndex + 1} · фаза ${String.fromCharCode(65 + target.phaseIndex)}`
      : target.polarity === "positive" ? "BAT+" : "BAT−";
  }
  if (target.kind === "socket") return "Штырьковый разъём FC";
  const occurrence = target.occurrence ?? 0;
  const sameLabelCount = target.label === "GND" || /^(\d+V|\d+V\d*|4V5|5V|9V)$/.test(target.label);
  return `${target.label} · ${EDGE_LABELS[target.edge]}${sameLabelCount && occurrence > 0 ? ` · контакт ${occurrence + 1}` : ""}`;
}

/** Insulation of the three phase wires; the motor model draws its leads in the same colours. */
export const MOTOR_PHASE_COLORS = ["#343b37", "#454c47", "#292f2c"] as const;

export function getDroneWireDefinitions(config: FlightStackDefinition): DroneWireDefinition[] {
  const motorWires = Array.from({ length: 4 }, (_, motorIndex) =>
    Array.from({ length: 3 }, (_, phaseIndex): DroneWireDefinition => ({
      id: `motor:${motorIndex}:${phaseIndex}`,
      partId: "motors",
      signal: `M${motorIndex + 1} · фаза ${String.fromCharCode(65 + phaseIndex)}`,
      label: `Мотор ${motorIndex + 1}, провод ${phaseIndex + 1}`,
      color: MOTOR_PHASE_COLORS[phaseIndex]!,
      purpose: "Одна из трёх фаз бесщёточного мотора. Полярности нет; порядок фаз влияет на направление вращения.",
      target: { board: "esc", kind: "motor", motorIndex, phaseIndex },
      motorIndex,
      phaseIndex,
    })),
  ).flat();

  const peripheralWires = (["camera", "vtx", "receiver"] as PeripheralId[]).flatMap((partId) =>
    config.wiring[partId].map((connection, connectionIndex): DroneWireDefinition => ({
      id: `${partId}:${connectionIndex}`,
      partId,
      signal: connection.signal,
      label: `${WIRING_PART_LABELS[partId]} · ${connection.signal}`,
      color: connection.color,
      purpose: PERIPHERAL_PURPOSES[partId][connectionIndex] ?? "Сигнальная линия периферийного устройства.",
      target: { board: "fc", ...connection.target },
      connectionIndex,
    })),
  );

  const powerWires = (["capacitor", "xt60"] as const).flatMap((partId) =>
    (["positive", "negative"] as const).map((polarity): DroneWireDefinition => ({
      id: `${partId}:${polarity}`,
      partId,
      signal: polarity === "positive" ? "BAT+" : "BAT−",
      label: `${WIRING_PART_LABELS[partId]} · ${polarity === "positive" ? "плюс" : "минус"}`,
      color: polarity === "positive" ? "#b74338" : "#222825",
      purpose: partId === "capacitor"
        ? `Низкоимпедансный конденсатор фильтрует выбросы питания. ${polarity === "positive" ? "Плюс" : "Минус"} подключается строго к ${polarity === "positive" ? "BAT+" : "BAT−"}.`
        : `Силовой ввод аккумулятора. ${polarity === "positive" ? "Красный плюсовой" : "Чёрный минусовой"} провод XT60 подключается к ${polarity === "positive" ? "BAT+" : "BAT−"}.`,
      target: { board: "esc", kind: "battery", polarity },
      polarity,
    })),
  );

  return [...motorWires, ...peripheralWires, ...powerWires];
}

export interface SolderedConnection {
  wire: DroneWireDefinition;
  targetLabel: string;
}

export function getSolderedConnections(config: FlightStackDefinition, solderedWires: Record<string, boolean>, partId?: SolderablePartId): SolderedConnection[] {
  return getDroneWireDefinitions(config)
    .filter((wire) => solderedWires[wire.id] && (!partId || wire.partId === partId))
    .map((wire) => ({ wire, targetLabel: getDroneTargetLabel(wire.target) }));
}

export function getMissingWireIds(solderedWires: Record<string, boolean>, config: FlightStackDefinition): string[] {
  return getDroneWireDefinitions(config).filter((wire) => !solderedWires[wire.id]).map((wire) => wire.id);
}

/** The installed part that belongs to the wiring node and stays on the bench while other clutter is hidden. Motors and XT60 are handled separately. */
const SOLDER_NODE_PARTS: Record<SolderablePartId, readonly string[]> = {
  motors: [],
  camera: ["camera"],
  vtx: ["vtx"],
  receiver: ["receiver"],
  capacitor: ["capacitor"],
  xt60: [],
};

export function solderViewKeepsNode(partId: string, node: SolderablePartId): boolean {
  return SOLDER_NODE_PARTS[node].includes(partId);
}
