import type { DefectCode, SimulationState } from "./simulation.types.js";

export const BLOCKING_DEFECTS: readonly DefectCode[] = [
  "JOINT-BRIDGE",
  "BOARD-OVERHEAT",
  "PAD-LIFT",
  "INSULATION-DAMAGE",
  "COOLING-MOVE",
  "STRAY-STRAND",
];

export function addDefect(defects: DefectCode[], code: DefectCode): void {
  if (!defects.includes(code)) {
    defects.push(code);
  }
}

export function hasDefect(state: SimulationState, code: DefectCode): boolean {
  return state.defects.includes(code);
}

export function hasBlockingDefect(state: SimulationState): boolean {
  return state.defects.some((code) => BLOCKING_DEFECTS.includes(code));
}
