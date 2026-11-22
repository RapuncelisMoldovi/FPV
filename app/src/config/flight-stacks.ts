import type { VtxProtocol } from "../../../features/free-assembly/compatibility.js";

export type StackId = "speedybee-f405-v4" | "tmotor-f7-se" | "geprc-taker-f405" | "holybro-kakute-h7";
export type BoardEdge = "top" | "right" | "bottom" | "left";
export type Point3 = [number, number, number];

export interface ConnectorDefinition {
  position: Point3;
  pins: number;
  width: number;
  rotation?: number;
}

export type PeripheralId = "camera" | "vtx" | "receiver";
export type BoardConnectionTarget =
  | { kind: "pad"; edge: BoardEdge; label: string; occurrence?: number }
  | { kind: "socket"; position: Point3 };

export interface PeripheralConnection {
  signal: string;
  color: string;
  target: BoardConnectionTarget;
}

export interface FlightStackDefinition {
  id: StackId;
  brand: string;
  model: string;
  fcName: string;
  escName: string;
  mcu: string;
  gyro: string;
  current: string;
  voltage: string;
  vtxProtocol: VtxProtocol;
  blackbox: string;
  dimensions: string;
  sourceUrl: string;
  boardColor: string;
  escColor: string;
  variant: "speedybee" | "tmotor" | "geprc" | "holybro";
  padLabels: Record<BoardEdge, string[]>;
  videoPad: { x: number; z: number; label: string; edge: BoardEdge };
  mcuPosition: Point3;
  mcuSize: number;
  connectors: ConnectorDefinition[];
  wiring: Record<PeripheralId, PeripheralConnection[]>;
  usb: { edge: BoardEdge; offset: number };
  escMosfets: 12 | 16 | 20;
  escHeatSink: boolean;
}

const SPEEDYBEE_TOP = ["5V", "GND", "CAM", "CC", "RS", "3V3", "GND", "4V5", "R2", "T2"];
const SPEEDYBEE_BOTTOM = ["4V5", "GND", "T6", "T1", "R6", "9V", "GND", "VO", "T1", "R1", "SBUS"];

export const FLIGHT_STACKS: FlightStackDefinition[] = [
  {
    id: "speedybee-f405-v4",
    brand: "SpeedyBee",
    model: "F405 V4",
    fcName: "F405 V4",
    escName: "BLS 55A 4-in-1",
    mcu: "STM32F405",
    gyro: "ICM42688P",
    current: "55A × 4",
    voltage: "3–6S",
    vtxProtocol: "smartaudio",
    blackbox: "microSD",
    dimensions: "41.6 × 39.4 mm",
    sourceUrl: "https://www.speedybee.com/speedybee-f405-v4-bls-55a-30x30-fc-esc-stack/",
    boardColor: "#181c1a",
    escColor: "#171b19",
    variant: "speedybee",
    padLabels: {
      top: SPEEDYBEE_TOP,
      right: ["5V", "GND", "LED", "5V"],
      bottom: SPEEDYBEE_BOTTOM,
      left: ["GND", "5V", "BZ+", "BZ-"],
    },
    videoPad: { x: 0.66, z: 1.73, label: "VO", edge: "bottom" },
    mcuPosition: [-0.42, 0.15, 0.08],
    mcuSize: 0.9,
    connectors: [
      { position: [-0.1, 0.17, -1.48], pins: 8, width: 1.05 },
      { position: [-0.32, 0.17, 1.48], pins: 6, width: 0.82 },
    ],
    wiring: {
      camera: [
        { signal: "5V", color: "#c84a3c", target: { kind: "pad", edge: "top", label: "5V" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "top", label: "GND", occurrence: 0 } },
        { signal: "VIDEO → CAM", color: "#d5b64d", target: { kind: "pad", edge: "top", label: "CAM" } },
      ],
      vtx: [
        { signal: "9V", color: "#c84a3c", target: { kind: "pad", edge: "bottom", label: "9V" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "bottom", label: "GND", occurrence: 1 } },
        { signal: "VO → VIDEO", color: "#d5b64d", target: { kind: "pad", edge: "bottom", label: "VO" } },
        { signal: "T1 → SMARTAUDIO", color: "#eeeeea", target: { kind: "pad", edge: "bottom", label: "T1", occurrence: 0 } },
      ],
      receiver: [
        { signal: "4V5", color: "#c84a3c", target: { kind: "pad", edge: "top", label: "4V5" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "top", label: "GND", occurrence: 1 } },
        { signal: "TX → R2", color: "#eeeeea", target: { kind: "pad", edge: "top", label: "R2" } },
        { signal: "RX → T2", color: "#5f9fc7", target: { kind: "pad", edge: "top", label: "T2" } },
      ],
    },
    usb: { edge: "right", offset: -0.12 },
    escMosfets: 12,
    escHeatSink: true,
  },
  {
    id: "tmotor-f7-se",
    brand: "T-Motor",
    model: "Velox F7 SE",
    fcName: "Velox F7 SE",
    escName: "V50A SE 4-in-1",
    mcu: "STM32F722",
    gyro: "ICM42688P",
    current: "50A × 4",
    voltage: "3–6S",
    vtxProtocol: "tramp",
    blackbox: "128 MB",
    dimensions: "37.5 × 40 mm",
    sourceUrl: "https://store.tmotor.com/goods-1346-Velox+SE+Stack+F7+SEV50A+3-6S+4in1+ESC+30x30.html",
    boardColor: "#1b1c19",
    escColor: "#171a18",
    variant: "tmotor",
    padLabels: {
      top: ["VBAT", "GND", "CUR", "TLM", "M1", "M2", "M3", "M4", "M5", "M6", "M7", "M8"],
      right: ["5V", "GND", "CAM", "CC", "5V", "GND", "R5", "T5", "SDA", "SCL"],
      bottom: ["T2", "R2", "VO", "GND", "P", "RSSI", "T3", "R3", "GND", "5V"],
      left: ["5V", "BZ+", "BZ-", "LED", "5V", "PIT", "LED", "GND"],
    },
    videoPad: { x: -0.64, z: 1.73, label: "VO", edge: "bottom" },
    mcuPosition: [0, 0.15, -0.25],
    mcuSize: 1.02,
    connectors: [
      { position: [-0.72, 0.17, -1.47], pins: 8, width: 0.9 },
      { position: [0.72, 0.17, -1.47], pins: 6, width: 0.78 },
    ],
    wiring: {
      camera: [
        { signal: "P · 5V", color: "#c84a3c", target: { kind: "pad", edge: "right", label: "5V", occurrence: 0 } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "right", label: "GND", occurrence: 0 } },
        { signal: "VIDEO → CAM", color: "#d5b64d", target: { kind: "pad", edge: "right", label: "CAM" } },
      ],
      vtx: [
        { signal: "P · 5V/10V", color: "#c84a3c", target: { kind: "pad", edge: "bottom", label: "P" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "bottom", label: "GND", occurrence: 0 } },
        { signal: "VO → VIDEO", color: "#d5b64d", target: { kind: "pad", edge: "bottom", label: "VO" } },
        { signal: "T2 → TRAMP", color: "#eeeeea", target: { kind: "pad", edge: "bottom", label: "T2" } },
      ],
      receiver: [
        { signal: "5V", color: "#c84a3c", target: { kind: "pad", edge: "bottom", label: "5V" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "bottom", label: "GND", occurrence: 1 } },
        { signal: "TX → R3", color: "#eeeeea", target: { kind: "pad", edge: "bottom", label: "R3" } },
        { signal: "RX → T3", color: "#5f9fc7", target: { kind: "pad", edge: "bottom", label: "T3" } },
      ],
    },
    usb: { edge: "left", offset: -0.12 },
    escMosfets: 12,
    escHeatSink: false,
  },
  {
    id: "geprc-taker-f405",
    brand: "GEPRC",
    model: "TAKER F405",
    fcName: "GEP-F405-HD V2",
    escName: "GEP-BLS50A 4-in-1",
    mcu: "STM32F405",
    gyro: "ICM42688P",
    current: "50A × 4",
    voltage: "3–6S",
    vtxProtocol: "tramp",
    blackbox: "16 MB",
    dimensions: "36.8 × 36.8 mm",
    sourceUrl: "https://geprc.com/product/geprc-taker-f405-bls-50a-stack/",
    boardColor: "#171b19",
    escColor: "#191d1b",
    variant: "geprc",
    padLabels: {
      top: ["M4", "M3", "M2", "M1", "CUR", "GND", "R7", "VBAT"],
      right: ["CAM", "GND", "5V", "TX", "RX", "GND", "5V", "9V", "BAT", "VO", "LED"],
      bottom: ["GND", "5V", "R1", "T1", "GND", "R2", "T2"],
      left: ["GND", "5V", "SBUS", "R3", "T3", "SDA", "SCL"],
    },
    videoPad: { x: 1.73, z: 0.72, label: "VO", edge: "right" },
    mcuPosition: [0.05, 0.15, 0.12],
    mcuSize: 0.92,
    connectors: [
      { position: [-1.38, 0.17, -0.72], pins: 8, width: 0.96, rotation: Math.PI / 2 },
      { position: [-1.38, 0.17, 0.62], pins: 4, width: 0.64, rotation: Math.PI / 2 },
      { position: [0.78, 0.17, -1.42], pins: 6, width: 0.78 },
      { position: [1.4, 0.17, -0.45], pins: 4, width: 0.64, rotation: Math.PI / 2 },
    ],
    wiring: {
      camera: [
        { signal: "5V", color: "#c84a3c", target: { kind: "pad", edge: "right", label: "5V", occurrence: 0 } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "right", label: "GND", occurrence: 0 } },
        { signal: "VIDEO → CAM", color: "#d5b64d", target: { kind: "pad", edge: "right", label: "CAM" } },
      ],
      vtx: [
        { signal: "9V", color: "#c84a3c", target: { kind: "pad", edge: "right", label: "9V" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "right", label: "GND", occurrence: 1 } },
        { signal: "VO → VTX", color: "#d5b64d", target: { kind: "pad", edge: "right", label: "VO" } },
        { signal: "TX → IRC TRAMP", color: "#eeeeea", target: { kind: "pad", edge: "right", label: "TX" } },
      ],
      receiver: [
        { signal: "5V", color: "#c84a3c", target: { kind: "pad", edge: "bottom", label: "5V" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "bottom", label: "GND", occurrence: 0 } },
        { signal: "TX → R1", color: "#eeeeea", target: { kind: "pad", edge: "bottom", label: "R1" } },
        { signal: "RX → T1", color: "#5f9fc7", target: { kind: "pad", edge: "bottom", label: "T1" } },
      ],
    },
    usb: { edge: "top", offset: 0 },
    escMosfets: 16,
    escHeatSink: false,
  },
  {
    id: "holybro-kakute-h7",
    brand: "Holybro",
    model: "Kakute H7 V2",
    fcName: "Kakute H7 V2",
    escName: "Tekko32 F4 Metal 65A",
    mcu: "STM32H743",
    gyro: "BMI270",
    current: "65A × 4",
    voltage: "4–6S",
    vtxProtocol: "smartaudio",
    blackbox: "128 MB",
    dimensions: "35 × 35 mm",
    sourceUrl: "https://docs.holybro.com/autopilot/kakute-h7-v1-v2-mini/kakute-h7-v2/wiring-diagram",
    boardColor: "#191c1b",
    escColor: "#161a18",
    variant: "holybro",
    padLabels: {
      top: ["M4", "M3", "M2", "M1", "CUR", "GND", "R7", "B+"],
      right: ["VTX+", "GND", "VO", "T1", "5V", "GND", "SDA", "SCL", "T4", "R4"],
      bottom: ["B+", "GND", "CUR", "R7", "M1", "M2", "M3", "M4"],
      left: ["GND", "5V", "VI", "CAM", "GND", "5V", "T6", "R6"],
    },
    videoPad: { x: -1.73, z: 0.47, label: "VI", edge: "left" },
    mcuPosition: [-0.62, 0.15, 0.52],
    mcuSize: 0.72,
    connectors: [
      { position: [-0.66, 0.17, -1.43], pins: 8, width: 0.9 },
      { position: [0.66, 0.17, -1.43], pins: 8, width: 0.9 },
      { position: [0.95, 0.17, 1.42], pins: 6, width: 0.78 },
    ],
    wiring: {
      camera: [
        { signal: "5V", color: "#c84a3c", target: { kind: "pad", edge: "left", label: "5V", occurrence: 0 } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "left", label: "GND", occurrence: 0 } },
        { signal: "VIDEO → VI/CAM", color: "#d5b64d", target: { kind: "pad", edge: "left", label: "CAM" } },
      ],
      vtx: [
        { signal: "VTX+ · 9V", color: "#c84a3c", target: { kind: "pad", edge: "right", label: "VTX+" } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "right", label: "GND", occurrence: 0 } },
        { signal: "VO → VIDEO", color: "#d5b64d", target: { kind: "pad", edge: "right", label: "VO" } },
        { signal: "T1 → SMARTAUDIO", color: "#eeeeea", target: { kind: "pad", edge: "right", label: "T1" } },
      ],
      receiver: [
        { signal: "5V", color: "#c84a3c", target: { kind: "pad", edge: "left", label: "5V", occurrence: 1 } },
        { signal: "GND", color: "#252a27", target: { kind: "pad", edge: "left", label: "GND", occurrence: 1 } },
        { signal: "TX → R6", color: "#eeeeea", target: { kind: "pad", edge: "left", label: "R6" } },
        { signal: "RX → T6", color: "#5f9fc7", target: { kind: "pad", edge: "left", label: "T6" } },
      ],
    },
    usb: { edge: "top", offset: 0 },
    escMosfets: 20,
    escHeatSink: false,
  },
];

export const DEFAULT_STACK_ID: StackId = "speedybee-f405-v4";

export function getFlightStack(id: StackId): FlightStackDefinition {
  return FLIGHT_STACKS.find((stack) => stack.id === id) ?? FLIGHT_STACKS[0]!;
}

/** Resolve a schematic connection to the exact rendered pad or socket in board-local space. */
export function resolveBoardConnection(config: FlightStackDefinition, target: BoardConnectionTarget): Point3 {
  if (target.kind === "socket") return target.position;
  const labels = config.padLabels[target.edge];
  const matchingIndexes = labels.flatMap((label, index) => label === target.label ? [index] : []);
  const padIndex = matchingIndexes[target.occurrence ?? 0];
  if (padIndex === undefined) throw new Error(`Missing ${target.label} on ${config.id}:${target.edge}`);
  const spacing = labels.length > 9 ? 0.22 : 0.255;
  const offset = (padIndex - (labels.length - 1) / 2) * spacing;
  const horizontal = target.edge === "top" || target.edge === "bottom";
  const isVideo = target.edge === config.videoPad.edge && target.label === config.videoPad.label;
  return [
    isVideo ? config.videoPad.x : horizontal ? offset : target.edge === "right" ? 1.73 : -1.73,
    0.105,
    isVideo ? config.videoPad.z : horizontal ? target.edge === "top" ? -1.73 : 1.73 : offset,
  ];
}
