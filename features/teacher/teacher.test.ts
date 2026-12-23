import { describe, expect, it } from "vitest";
import { createFreeAssemblyState } from "../free-assembly/free-assembly.ts";
import { createBuildPassport, formatBuildPassportJson, type PassportStack } from "../free-assembly/passport.ts";
import { formatGroupCsv, formatTeacherAssignment, parseStudentResult, summarizeGroup } from "./teacher.ts";

const stack: PassportStack = {
  brand: "SpeedyBee",
  model: "F405 V4",
  fcName: "F405 V4",
  escName: "BLS 55A 4-in-1",
  mcu: "STM32F405",
  gyro: "ICM42688P",
  current: "55A × 4",
  voltage: "3–6S",
  vtxProtocol: "SmartAudio",
  blackbox: "microSD",
  dimensions: "41.6 × 39.4 mm",
};

function passportJson(mode: "training" | "exam", elapsedMs: number, mistakes: number) {
  const passport = createBuildPassport({
    stack,
    equipment: [],
    assembly: createFreeAssemblyState(),
    mode,
    elapsedMs,
    mistakes: Array.from({ length: mistakes }, (_, index) => ({
      type: "order" as const,
      subject: "Деталь",
      atMs: index * 1000,
      problem: "Проблема",
      consequence: "Последствие",
      fix: "Исправление",
    })),
    lastAttempt: null,
    generatedAt: "2026-12-23T10:00:00.000Z",
  });
  return formatBuildPassportJson(passport);
}

describe("teacher group results", () => {
  it("parses a student passport exported from the build summary", () => {
    const parsed = parseStudentResult("ivanov.json", passportJson("training", 159_000, 2));
    expect(parsed.error).toBeNull();
    expect(parsed.result?.studentLabel).toBe("ivanov");
    expect(parsed.result?.modeLabel).toBe("Тренировка");
    expect(parsed.result?.stack).toBe("SpeedyBee F405 V4");
    expect(parsed.result?.elapsedMs).toBe(159_000);
    expect(parsed.result?.mistakesTotal).toBe(2);
    expect(parsed.result?.flightReady).toBe(false);
  });

  it("rejects broken or incomplete files", () => {
    expect(parseStudentResult("broken.json", "{").error).toBe("Файл не является корректным JSON.");
    expect(parseStudentResult("empty.json", "[]").error).toBe("В файле нет объекта паспорта.");
    expect(parseStudentResult("mode.json", JSON.stringify({ mode: "race" })).error).toBe("В паспорте не указан режим сборки.");
    expect(parseStudentResult("time.json", JSON.stringify({ mode: "exam", elapsedMs: -1, mistakesTotal: 0 })).error).toBe("В паспорте нет времени или числа ошибок.");
  });

  it("summarizes and sorts a group by mistakes and time", () => {
    const first = parseStudentResult("slow.json", passportJson("training", 300_000, 1)).result!;
    const second = parseStudentResult("fast.json", passportJson("exam", 120_000, 1)).result!;
    const third = parseStudentResult("clean.json", passportJson("training", 200_000, 0)).result!;
    const summary = summarizeGroup([first, second, third]);
    expect(summary.total).toBe(3);
    expect(summary.ready).toBe(0);
    expect(summary.averageElapsedMs).toBe(206_667);
    expect(summary.averageMistakes).toBe(0.7);
    expect(summary.bestElapsedMs).toBe(120_000);
    expect(summary.results.map((result) => result.fileName)).toEqual(["clean.json", "fast.json", "slow.json"]);
  });

  it("formats a group assignment for the selected mode and stack", () => {
    const exam = formatTeacherAssignment({ mode: "exam", stackBrand: "SpeedyBee", stackModel: "F405 V4" });
    expect(exam).toContain("Режим: Экзамен");
    expect(exam).toContain("Стек: SpeedyBee F405 V4");
    expect(exam).toContain("подсказки и готовые исправления скрыты");
    const training = formatTeacherAssignment({ mode: "training", stackBrand: "SpeedyBee", stackModel: "F405 V4" });
    expect(training).toContain("доступны подсказки и объяснения");
  });

  it("formats a CSV table with escaped cells", () => {
    const result = parseStudentResult("student, one.json", passportJson("exam", 60_000, 0)).result!;
    const csv = formatGroupCsv([result]);
    expect(csv).toContain('"student, one.json"');
    expect(csv).toContain("Экзамен");
    expect(csv).toContain("SpeedyBee F405 V4");
  });
});
