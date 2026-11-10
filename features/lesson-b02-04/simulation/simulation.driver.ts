import { simulationStep } from "./simulation.step.js";
import type {
  SimulationInput,
  SimulationProfile,
  SimulationState,
} from "./simulation.types.js";

export interface FixedStepDriver {
  readonly simulation: SimulationState;
  readonly accumulatorSeconds: number;
  readonly paused: boolean;
}

export function createFixedStepDriver(simulation: SimulationState): FixedStepDriver {
  return { simulation, accumulatorSeconds: 0, paused: false };
}

export function setDriverPaused(driver: FixedStepDriver, paused: boolean): FixedStepDriver {
  return { ...driver, paused };
}

/**
 * Принимает длительность только текущего видимого кадра. При paused время не
 * накапливается, поэтому вызывающая сторона не должна передавать длительность
 * скрытой вкладки после восстановления фокуса.
 */
export function advanceDriver(
  driver: FixedStepDriver,
  frameDeltaSeconds: number,
  input: SimulationInput,
  profile: SimulationProfile,
): FixedStepDriver {
  if (!Number.isFinite(frameDeltaSeconds) || frameDeltaSeconds < 0) {
    throw new Error("frameDeltaSeconds must be a finite non-negative number");
  }
  if (driver.paused || frameDeltaSeconds === 0) {
    return driver;
  }

  const fixedDelta = 1 / profile.ticksPerSecond;
  let simulation = driver.simulation;
  let accumulatorSeconds = driver.accumulatorSeconds + frameDeltaSeconds;
  const epsilon = 1e-10;

  while (accumulatorSeconds + epsilon >= fixedDelta) {
    simulation = simulationStep(simulation, input, profile);
    accumulatorSeconds -= fixedDelta;
  }

  return {
    simulation,
    accumulatorSeconds: Math.max(0, accumulatorSeconds),
    paused: driver.paused,
  };
}
