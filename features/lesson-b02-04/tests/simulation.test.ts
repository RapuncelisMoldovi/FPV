import { describe, expect, it } from "vitest";
import { advanceDriver, createFixedStepDriver, setDriverPaused } from "../simulation/simulation.driver.js";
import { hasDefect } from "../simulation/simulation.defects.js";
import { DEVELOPMENT_PROFILE } from "../simulation/simulation.profile.js";
import { advanceSimulation, simulationStep } from "../simulation/simulation.step.js";
import {
  createDefaultInput,
  createInitialSimulationState,
  type SimulationInput,
  type SimulationProfile,
  type SimulationState,
} from "../simulation/simulation.types.js";

const profile = DEVELOPMENT_PROFILE;

function input(overrides: Partial<SimulationInput> = {}): SimulationInput {
  return { ...createDefaultInput(), ...overrides };
}

function advance(
  state: SimulationState,
  ticks: number,
  overrides: Partial<SimulationInput> = {},
  customProfile: SimulationProfile = profile,
): SimulationState {
  return advanceSimulation(state, input(overrides), ticks, customProfile);
}

function heatReady(state: SimulationState = createInitialSimulationState()): SimulationState {
  return advance(state, 45, { ironContact: "joint" });
}

function filledJoint(): SimulationState {
  return advance(heatReady(), 60, {
    ironContact: "joint",
    solderContact: "joint",
    feedActive: true,
  });
}

describe("B02.04 — нагрев и контакт", () => {
  it("не нагревает стык без контакта жала", () => {
    const state = advance(createInitialSimulationState(), 120);
    expect(state.thermalState).toBe(0);
    expect(state.tick).toBe(120);
  });

  it("различает полный и частичный контакт", () => {
    const full = advance(createInitialSimulationState(), 60, { ironContact: "joint" });
    const partial = advance(createInitialSimulationState(), 60, { ironContact: "pad" });

    const retention = 1 - profile.thermal.coolingRate / profile.ticksPerSecond;
    const expectedFull =
      (profile.thermal.heatRate / profile.thermal.coolingRate) * (1 - retention ** 60);
    const expectedPartial = expectedFull * profile.contact.partialContactFactor;
    expect(full.thermalState).toBeCloseTo(expectedFull, 10);
    expect(partial.thermalState).toBeCloseTo(expectedPartial, 10);
    expect(full.thermalState).toBeGreaterThan(partial.thermalState);
  });

  it("учитывает неподготовленное жало", () => {
    const prepared = advance(createInitialSimulationState(), 60, { ironContact: "joint" });
    const unprepared = advance(createInitialSimulationState(), 60, {
      ironContact: "joint",
      tipClean: false,
    });
    expect(unprepared.thermalState).toBeLessThan(prepared.thermalState);
  });

  it("регистрирует частичный контакт после начала финальной пайки", () => {
    const state = advance(heatReady(), 1, { ironContact: "wire" });
    expect(hasDefect(state, "PARTIAL-CONTACT")).toBe(true);
  });
});

describe("B02.04 — припой и смачивание", () => {
  it("не переносит припой с жала в стык автоматически", () => {
    const state = advance(createInitialSimulationState(), 60, {
      solderContact: "tip",
      feedActive: true,
    });
    expect(state.tipSolderVolume).toBeCloseTo(1, 10);
    expect(state.solderVolume).toBe(0);
    expect(hasDefect(state, "TIP-ONLY-SOLDER")).toBe(true);
  });

  it("не начинает подачу и смачивание до готовности стыка", () => {
    const state = advance(createInitialSimulationState(), 30, {
      ironContact: "joint",
      solderContact: "joint",
      feedActive: true,
    });
    expect(state.solderVolume).toBe(0);
    expect(state.wetting).toBe(0);
    expect(hasDefect(state, "HEAT-NOT-READY")).toBe(true);
  });

  it("формирует и остывает качественное соединение", () => {
    const filled = filledJoint();
    expect(filled.solderVolume).toBeCloseTo(1, 10);
    expect(filled.wetting).toBe(1);
    expect(filled.coverage).toBe(1);
    expect(hasDefect(filled, "BOARD-OVERHEAT")).toBe(false);

    const cooled = advance(filled, 300);
    expect(cooled.thermalState).toBeLessThan(profile.thermal.solidificationThreshold);
    expect(cooled.jointSolid).toBe(true);
    expect(cooled.disturbedJoint).toBe(false);
  });

  it("обнаруживает недостаток припоя", () => {
    const filled = advance(heatReady(), 30, {
      ironContact: "joint",
      solderContact: "joint",
      feedActive: true,
    });
    const cooled = advance(filled, 1);
    expect(hasDefect(cooled, "JOINT-LITTLE")).toBe(true);
  });

  it("обнаруживает избыток припоя без перемычки ниже порога", () => {
    const state = advance(heatReady(), 90, {
      ironContact: "joint",
      solderContact: "joint",
      feedActive: true,
    });
    expect(hasDefect(state, "JOINT-EXCESS")).toBe(true);
    expect(hasDefect(state, "JOINT-BRIDGE")).toBe(false);
  });

  it("обнаруживает перемычку при чрезмерном объёме", () => {
    const state = advance(heatReady(), 110, {
      ironContact: "joint",
      solderContact: "joint",
      feedActive: true,
    });
    expect(state.bridgeDetected).toBe(true);
    expect(hasDefect(state, "JOINT-BRIDGE")).toBe(true);
  });

  it("не даёт флюсу компенсировать отсутствие прогрева", () => {
    const fluxProfile: SimulationProfile = {
      ...profile,
      wetting: { ...profile.wetting, additionalFluxRequired: true },
    };
    const state = advance(
      createInitialSimulationState(),
      30,
      {
        ironContact: "joint",
        solderContact: "joint",
        feedActive: true,
        additionalFluxApplied: true,
      },
      fluxProfile,
    );
    expect(state.solderVolume).toBe(0);
    expect(state.wetting).toBe(0);
  });
});

describe("B02.04 — повреждения и остывание", () => {
  it("фиксирует перегрев и последующее повреждение площадки", () => {
    const overheated = advance(createInitialSimulationState(), 180, { ironContact: "joint" });
    const damaged = advance(overheated, 120, { ironContact: "joint" });
    expect(overheated.boardOverheated).toBe(true);
    expect(hasDefect(overheated, "BOARD-OVERHEAT")).toBe(true);
    expect(damaged.padDamage).toBe(true);
    expect(hasDefect(damaged, "PAD-LIFT")).toBe(true);
  });

  it("фиксирует смещение провода до затвердевания", () => {
    const state = advance(filledJoint(), 1, { wireMovement: 0.1 });
    expect(state.disturbedJoint).toBe(true);
    expect(hasDefect(state, "COOLING-MOVE")).toBe(true);
  });

  it("не создаёт дефект при осмотре после затвердевания", () => {
    const cooled = advance(filledJoint(), 300);
    const inspected = advance(cooled, 1, { wireMovement: 0.2 });
    expect(inspected.jointSolid).toBe(true);
    expect(hasDefect(inspected, "COOLING-MOVE")).toBe(false);
  });

  it("фиксирует повреждение изоляции после превышения экспозиции", () => {
    const state = advance(createInitialSimulationState(), 13, { ironContact: "insulation" });
    expect(state.insulationDamage).toBe(true);
    expect(hasDefect(state, "INSULATION-DAMAGE")).toBe(true);
  });

  it("фиксирует торчащую жилу как проводящую перемычку", () => {
    const state = advance(createInitialSimulationState(), 1, { strayStrandContact: true });
    expect(state.bridgeDetected).toBe(true);
    expect(hasDefect(state, "STRAY-STRAND")).toBe(true);
    expect(hasDefect(state, "JOINT-BRIDGE")).toBe(true);
  });
});

describe("B02.04 — детерминированность и фиксированный шаг", () => {
  it("не изменяет исходное состояние", () => {
    const initial = createInitialSimulationState();
    const next = simulationStep(initial, input({ ironContact: "joint" }), profile);
    expect(initial.tick).toBe(0);
    expect(initial.thermalState).toBe(0);
    expect(next.tick).toBe(1);
    expect(next).not.toBe(initial);
  });

  it("даёт одинаковый результат при разном FPS", () => {
    const runAtFps = (fps: number) => {
      let driver = createFixedStepDriver(createInitialSimulationState());
      for (let frame = 0; frame < fps; frame += 1) {
        driver = advanceDriver(driver, 1 / fps, input({ ironContact: "joint" }), profile);
      }
      return driver.simulation;
    };

    const at30 = runAtFps(30);
    const at60 = runAtFps(60);
    const at144 = runAtFps(144);
    expect(at30.tick).toBe(60);
    expect(at60.tick).toBe(60);
    expect(at144.tick).toBe(60);
    expect(at30.thermalState).toBeCloseTo(at60.thermalState, 10);
    expect(at144.thermalState).toBeCloseTo(at60.thermalState, 10);
  });

  it("не воспроизводит скрытое время вкладки как скачок симуляции", () => {
    let driver = createFixedStepDriver(createInitialSimulationState());
    driver = advanceDriver(driver, 1 / 60, input({ ironContact: "joint" }), profile);
    driver = setDriverPaused(driver, true);
    driver = advanceDriver(driver, 120, input({ ironContact: "joint" }), profile);
    expect(driver.simulation.tick).toBe(1);
    expect(driver.simulation.thermalState).toBeCloseTo(0.015, 10);

    driver = setDriverPaused(driver, false);
    driver = advanceDriver(driver, 1 / 60, input({ ironContact: "joint" }), profile);
    expect(driver.simulation.tick).toBe(2);
    const expected = 0.015 + (profile.thermal.heatRate - profile.thermal.coolingRate * 0.015) / 60;
    expect(driver.simulation.thermalState).toBeCloseTo(expected, 10);
  });

  it("повторяет результат для одинаковой последовательности действий", () => {
    const first = filledJoint();
    const second = filledJoint();
    expect(second).toEqual(first);
  });
});
