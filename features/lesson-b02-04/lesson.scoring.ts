import type { LessonState } from "./lesson.machine.js";
import type { SimulationProfile, SimulationState } from "./simulation/simulation.types.js";

export type CompletionFailure =
  | "SAFETY"
  | "BOARD_NOT_FIXED"
  | "PAD_NOT_TINNED"
  | "WIRE_POSITION"
  | "INSUFFICIENT_WETTING"
  | "INSUFFICIENT_COVERAGE"
  | "VOLUME_OUT_OF_RANGE"
  | "BRIDGE"
  | "BOARD_OVERHEAT"
  | "PAD_DAMAGE"
  | "INSULATION_DAMAGE"
  | "DISTURBED_JOINT"
  | "NOT_SOLID"
  | "INSPECTION_INCOMPLETE";

export interface LessonScoreInput {
  readonly simulation: SimulationState;
  readonly lesson: LessonState;
  readonly profile: SimulationProfile;
  readonly preparationScore: number;
  readonly processScore: number;
  readonly inspectionScore: number;
  readonly safetyPassed: boolean;
  readonly wirePositionValid: boolean;
}

export interface LessonScore {
  readonly preparationScore: number;
  readonly processScore: number;
  readonly jointScore: number;
  readonly inspectionScore: number;
  readonly totalScore: number;
  readonly passed: boolean;
  readonly status: "passed" | "needs-work" | "attempt-ended";
  readonly failures: readonly CompletionFailure[];
}

function clampScore(value: number, name: string): number {
  if (!Number.isFinite(value)) {
    throw new Error(`${name} must be finite`);
  }
  return Math.min(100, Math.max(0, value));
}

function calculateVolumeScore(state: SimulationState, profile: SimulationProfile): number {
  const [minimum, maximum] = profile.solder.acceptableVolumeRange;
  const volume = state.solderVolume;
  if (volume >= minimum && volume <= maximum) {
    return 100;
  }
  if (volume < minimum) {
    return minimum === 0 ? 0 : clampScore((volume / minimum) * 100, "volumeScore");
  }
  return clampScore((maximum / volume) * 100, "volumeScore");
}

export function calculateJointScore(
  simulation: SimulationState,
  profile: SimulationProfile,
): number {
  const wettingScore = clampScore(
    (simulation.wetting / profile.quality.minimumWetting) * 100,
    "wettingScore",
  );
  const coverageScore = clampScore(
    (simulation.coverage / profile.quality.minimumCoverage) * 100,
    "coverageScore",
  );
  const volumeScore = calculateVolumeScore(simulation, profile);
  return Math.round(0.4 * wettingScore + 0.4 * coverageScore + 0.2 * volumeScore);
}

export function getCompletionFailures(input: LessonScoreInput): CompletionFailure[] {
  const { simulation, lesson, profile } = input;
  const failures: CompletionFailure[] = [];
  const [minimumVolume, maximumVolume] = profile.solder.acceptableVolumeRange;

  if (!input.safetyPassed) failures.push("SAFETY");
  if (!lesson.boardFixed) failures.push("BOARD_NOT_FIXED");
  if (!lesson.padTinned) failures.push("PAD_NOT_TINNED");
  if (!input.wirePositionValid) failures.push("WIRE_POSITION");
  if (simulation.wetting < profile.quality.minimumWetting) {
    failures.push("INSUFFICIENT_WETTING");
  }
  if (simulation.coverage < profile.quality.minimumCoverage) {
    failures.push("INSUFFICIENT_COVERAGE");
  }
  if (simulation.solderVolume < minimumVolume || simulation.solderVolume > maximumVolume) {
    failures.push("VOLUME_OUT_OF_RANGE");
  }
  if (simulation.bridgeDetected) failures.push("BRIDGE");
  if (simulation.boardOverheated) failures.push("BOARD_OVERHEAT");
  if (simulation.padDamage) failures.push("PAD_DAMAGE");
  if (simulation.insulationDamage) failures.push("INSULATION_DAMAGE");
  if (simulation.disturbedJoint) failures.push("DISTURBED_JOINT");
  if (!simulation.jointSolid) failures.push("NOT_SOLID");
  if (!lesson.inspectionCompleted) failures.push("INSPECTION_INCOMPLETE");

  return failures;
}

/** Числовой балл предназначен для обратной связи и не отменяет блокирующие ошибки. */
export function scoreLesson(input: LessonScoreInput): LessonScore {
  const preparationScore = clampScore(input.preparationScore, "preparationScore");
  const processScore = clampScore(input.processScore, "processScore");
  const inspectionScore = clampScore(input.inspectionScore, "inspectionScore");
  const jointScore = calculateJointScore(input.simulation, input.profile);
  const totalScore = Math.round(
    0.2 * preparationScore +
      0.35 * processScore +
      0.35 * jointScore +
      0.1 * inspectionScore,
  );
  const failures = getCompletionFailures(input);
  const passed = failures.length === 0;
  const status = input.lesson.attemptEnded || input.simulation.padDamage
    ? "attempt-ended"
    : passed
      ? "passed"
      : "needs-work";

  return {
    preparationScore,
    processScore,
    jointScore,
    inspectionScore,
    totalScore,
    passed,
    status,
    failures,
  };
}
