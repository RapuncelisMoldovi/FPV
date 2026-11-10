import { describe, expect, it } from "vitest";
import { createLessonState, type LessonState } from "../lesson.machine.js";
import { calculateJointScore, scoreLesson, type LessonScoreInput } from "../lesson.scoring.js";
import { DEVELOPMENT_PROFILE } from "../simulation/simulation.profile.js";
import {
  createInitialSimulationState,
  type SimulationState,
} from "../simulation/simulation.types.js";

function successfulSimulation(overrides: Partial<SimulationState> = {}): SimulationState {
  return {
    ...createInitialSimulationState(),
    solderVolume: 1,
    wetting: 1,
    coverage: 1,
    jointSolid: true,
    ...overrides,
  };
}

function successfulLesson(overrides: Partial<LessonState> = {}): LessonState {
  return {
    ...createLessonState(),
    boardFixed: true,
    padTinned: true,
    inspectionCompleted: true,
    resultReached: true,
    step: "S12",
    phase: "COMPLETE",
    ...overrides,
  };
}

function scoreInput(overrides: Partial<LessonScoreInput> = {}): LessonScoreInput {
  return {
    simulation: successfulSimulation(),
    lesson: successfulLesson(),
    profile: DEVELOPMENT_PROFILE,
    preparationScore: 100,
    processScore: 100,
    inspectionScore: 100,
    safetyPassed: true,
    wirePositionValid: true,
    ...overrides,
  };
}

describe("B02.04 — итоговая оценка", () => {
  it("засчитывает корректное соединение", () => {
    const result = scoreLesson(scoreInput());
    expect(result.totalScore).toBe(100);
    expect(result.jointScore).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.status).toBe("passed");
    expect(result.failures).toEqual([]);
  });

  it("использует утверждённые веса категорий", () => {
    const result = scoreLesson(scoreInput({
      preparationScore: 80,
      processScore: 60,
      inspectionScore: 40,
    }));
    expect(result.totalScore).toBe(76);
  });

  it("не позволяет высокому баллу скрыть перемычку", () => {
    const result = scoreLesson(scoreInput({
      simulation: successfulSimulation({ bridgeDetected: true }),
    }));
    expect(result.totalScore).toBe(100);
    expect(result.passed).toBe(false);
    expect(result.failures).toContain("BRIDGE");
  });

  it("не засчитывает соединение до затвердевания", () => {
    const result = scoreLesson(scoreInput({
      simulation: successfulSimulation({ jointSolid: false }),
    }));
    expect(result.passed).toBe(false);
    expect(result.failures).toContain("NOT_SOLID");
  });

  it("не засчитывает смещение провода во время остывания", () => {
    const result = scoreLesson(scoreInput({
      simulation: successfulSimulation({ disturbedJoint: true }),
    }));
    expect(result.passed).toBe(false);
    expect(result.failures).toContain("DISTURBED_JOINT");
  });

  it("требует завершённый осмотр", () => {
    const result = scoreLesson(scoreInput({
      lesson: successfulLesson({ inspectionCompleted: false }),
      inspectionScore: 100,
    }));
    expect(result.passed).toBe(false);
    expect(result.failures).toContain("INSPECTION_INCOMPLETE");
  });

  it("снижает балл за недостаточный объём и смачивание", () => {
    const simulation = successfulSimulation({ solderVolume: 0.5, wetting: 0.5, coverage: 0.3 });
    const jointScore = calculateJointScore(simulation, DEVELOPMENT_PROFILE);
    const result = scoreLesson(scoreInput({ simulation }));
    expect(jointScore).toBeLessThan(100);
    expect(result.failures).toContain("VOLUME_OUT_OF_RANGE");
    expect(result.failures).toContain("INSUFFICIENT_WETTING");
    expect(result.failures).toContain("INSUFFICIENT_COVERAGE");
  });

  it("помечает повреждение площадки как завершение попытки", () => {
    const result = scoreLesson(scoreInput({
      simulation: successfulSimulation({ padDamage: true }),
      lesson: successfulLesson({ attemptEnded: true }),
    }));
    expect(result.status).toBe("attempt-ended");
    expect(result.passed).toBe(false);
    expect(result.failures).toContain("PAD_DAMAGE");
  });

  it("собирает несколько независимых причин незачёта", () => {
    const result = scoreLesson(scoreInput({
      safetyPassed: false,
      wirePositionValid: false,
      simulation: successfulSimulation({ insulationDamage: true }),
    }));
    expect(result.failures).toEqual(expect.arrayContaining([
      "SAFETY",
      "WIRE_POSITION",
      "INSULATION_DAMAGE",
    ]));
  });

  it("отклоняет нечисловые оценки категорий", () => {
    expect(() => scoreLesson(scoreInput({ processScore: Number.NaN }))).toThrow(
      "processScore must be finite",
    );
  });
});
