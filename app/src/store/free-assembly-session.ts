import { z } from "zod";
import {
  DRONE_PART_IDS,
  DRONE_WIRE_IDS,
  FLIGHT_CHECK_IDS,
  HARNESS_IDS,
  MOTOR_PART_IDS,
  MOTOR_SCREW_LENGTHS,
  type FreeAssemblyState,
} from "../../../features/free-assembly/free-assembly.js";
import {
  ASSEMBLY_MODES,
  MISTAKE_TYPES,
  pauseAssemblyTimer,
  type AssemblyMode,
  type AssemblyAttempt,
  type AssemblyTimer,
  type MistakeEntry,
} from "../../../features/free-assembly/mistakes.js";
import { EQUIPMENT_CATEGORY_IDS, getEquipmentOption, type EquipmentSelection } from "../config/drone-equipment";
import { FLIGHT_STACKS, type Point3, type StackId } from "../config/flight-stacks";

export type StackLayer = "upper" | "lower";
export interface StackLayerOffsets {
  upper: Point3;
  lower: Point3;
}
export const PANEL_SECTIONS = ["parts", "wiring", "harness", "launch"] as const;
export type PanelSection = (typeof PANEL_SECTIONS)[number];

/** Everything needed to put the workbench back after a reload. */
export interface FreeAssemblySession {
  assembly: FreeAssemblyState;
  stackLayers: StackLayerOffsets;
  equipment: EquipmentSelection;
  stackId: StackId;
  activeSection: PanelSection;
  configuring: boolean;
  mode: AssemblyMode;
  mistakes: MistakeEntry[];
  timer: AssemblyTimer;
  /** The finished-build summary was closed to look at the drone again. */
  summaryDismissed: boolean;
  lastAttempt: AssemblyAttempt | null;
}

export const SESSION_STORAGE_KEY = "fpv-free-assembly";
/** Bumped whenever the saved shape or its meaning changes; other versions are discarded. */
export const SESSION_VERSION = 5;

const point3 = z.tuple([z.number(), z.number(), z.number()]);
const partSchema = z.object({
  installed: z.boolean(),
  locked: z.boolean(),
  orientation: z.number().optional(),
  fastenersInstalled: z.boolean().optional(),
  screwLength: z.enum(MOTOR_SCREW_LENGTHS).nullable().optional(),
  threadlockerApplied: z.boolean().optional(),
  balanceLeadTucked: z.boolean().optional(),
  antennaInstalled: z.boolean().optional(),
  mountId: z.enum(MOTOR_PART_IDS).nullable().optional(),
});
const polaritySchema = z.object({ positive: z.boolean(), negative: z.boolean() });
const assemblySchema = z.object({
  parts: z.record(z.enum(DRONE_PART_IDS), partSchema),
  motorDirections: z.record(z.enum(MOTOR_PART_IDS), z.enum(["cw", "ccw"])),
  motorDirectionChecks: z.record(z.enum(MOTOR_PART_IDS), z.boolean()),
  testingMotorId: z.enum(MOTOR_PART_IDS).nullable(),
  solderedWires: z.record(z.string(), z.boolean())
    .refine((wires) => DRONE_WIRE_IDS.every((id) => typeof wires[id] === "boolean"), "Missing wires"),
  harnesses: z.record(z.enum(HARNESS_IDS), z.object({ routeId: z.string().nullable(), tied: z.boolean() })),
  xt60: z.object({ heatshrinkFitted: z.boolean(), connector: polaritySchema, reversed: z.boolean(), insulated: z.boolean() }),
  capacitorInsulated: z.boolean(),
  flightChecks: z.record(z.enum(FLIGHT_CHECK_IDS), z.boolean()),
  polarityChecked: z.boolean(),
  continuityChecked: z.boolean(),
  limiterFitted: z.boolean(),
  powerTested: z.boolean(),
  poweredOn: z.boolean(),
});
const stackIds = FLIGHT_STACKS.map((stack) => stack.id) as [StackId, ...StackId[]];
const mistakeSchema = z.object({ type: z.enum(MISTAKE_TYPES), subject: z.string(), atMs: z.number().nonnegative(), problem: z.string(), consequence: z.string(), fix: z.string() });
const attemptSchema = z.object({ finishedAt: z.number().nonnegative(), elapsedMs: z.number().nonnegative(), mode: z.enum(ASSEMBLY_MODES), mistakes: z.array(mistakeSchema) });
const sessionSchema = z.object({
  version: z.literal(SESSION_VERSION),
  assembly: assemblySchema,
  stackLayers: z.object({ upper: point3, lower: point3 }),
  equipment: z.record(z.enum(EQUIPMENT_CATEGORY_IDS), z.string()),
  stackId: z.enum(stackIds),
  activeSection: z.enum(PANEL_SECTIONS),
  configuring: z.boolean(),
  mode: z.enum(ASSEMBLY_MODES),
  mistakes: z.array(mistakeSchema),
  timer: z.object({ elapsedMs: z.number().nonnegative(), started: z.boolean(), finished: z.boolean() }),
  summaryDismissed: z.boolean(),
  lastAttempt: attemptSchema.nullable(),
});

/** Saves the timer as paused at `now`: time while the page is closed is not assembly time. */
export function serializeSession(session: FreeAssemblySession, now = Date.now()): string {
  const { elapsedMs, started, finished } = pauseAssemblyTimer(session.timer, now);
  return JSON.stringify({ version: SESSION_VERSION, ...session, timer: { elapsedMs, started, finished } });
}

/** Restores a saved session; anything unreadable or from another version yields null. A started timer resumes at `now`. */
export function parseSession(raw: string | null, now = Date.now()): FreeAssemblySession | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  const parsed = sessionSchema.safeParse(data);
  if (!parsed.success) return null;
  const session = parsed.data;
  const equipment = Object.fromEntries(EQUIPMENT_CATEGORY_IDS.map((category) => [
    category,
    getEquipmentOption(category, session.equipment[category]).id,
  ])) as EquipmentSelection;
  return {
    // A page reload is a power cut: the drone never comes back switched on.
    assembly: { ...session.assembly, poweredOn: false, testingMotorId: null },
    stackLayers: session.stackLayers,
    equipment,
    stackId: session.stackId,
    activeSection: session.activeSection,
    configuring: session.configuring,
    mode: session.mode,
    mistakes: session.mistakes,
    timer: { ...session.timer, runningSince: session.timer.started && !session.timer.finished ? now : null },
    summaryDismissed: session.summaryDismissed,
    lastAttempt: session.lastAttempt,
  };
}

function hasStorage(): boolean {
  return typeof window !== "undefined" && "localStorage" in window;
}

export interface LoadedSession {
  session: FreeAssemblySession | null;
  /** A saved session existed but was discarded as unreadable or from another version. */
  discarded: boolean;
}

export function loadSession(): LoadedSession {
  if (!hasStorage()) return { session: null, discarded: false };
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    const session = parseSession(raw);
    if (raw && !session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
      return { session: null, discarded: true };
    }
    return { session, discarded: false };
  } catch (error) {
    console.warn("Saved assembly could not be read", error);
    return { session: null, discarded: true };
  }
}

export function saveSession(session: FreeAssemblySession): boolean {
  if (!hasStorage()) return false;
  try {
    window.localStorage.setItem(SESSION_STORAGE_KEY, serializeSession(session));
    return true;
  } catch (error) {
    console.warn("Assembly progress could not be saved", error);
    return false;
  }
}
