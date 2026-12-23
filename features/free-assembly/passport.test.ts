import { describe, expect, it } from "vitest";
import { createFreeAssemblyState } from "./free-assembly.ts";
import { blockReason, recordMistake, type AssemblyAttempt } from "./mistakes.ts";
import { createBuildPassport, formatBuildPassportJson, formatBuildPassportMarkdown, type PassportEquipmentItem, type PassportStack } from "./passport.ts";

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

const equipment: PassportEquipmentItem[] = [
  { category: "frame", label: "Рама", name: "GEPRC Mark5", spec: "Freestyle · лучи 5 мм" },
  { category: "battery", label: "Аккумулятор", name: "Tattu R-Line V3 6S 1300 мА·ч", spec: "22,2 В · 120C · XT60" },
];

const previousAttempt: AssemblyAttempt = {
  finishedAt: 1_700_000_000_000,
  elapsedMs: 180_000,
  mode: "training",
  mistakes: [],
};

describe("build passport", () => {
  it("summarises the current build and mistakes", () => {
    const assembly = createFreeAssemblyState();
    assembly.parts["frame.bottom"].installed = true;
    assembly.parts["frame.arm.0"].installed = true;
    assembly.solderedWires["motor:0:0"] = true;
    assembly.harnesses["motor.0"].tied = true;
    assembly.polarityChecked = true;
    const mistakes = recordMistake([], blockReason("order", "Рама не собрана", "Деталь не держится", "Соберите раму"), "Верхняя пластина", 12_000);

    const passport = createBuildPassport({
      stack,
      equipment,
      assembly,
      mode: "training",
      elapsedMs: 159_000,
      mistakes,
      lastAttempt: previousAttempt,
      generatedAt: "2026-12-23T10:00:00.000Z",
    });

    expect(passport.modeLabel).toBe("Тренировка");
    expect(passport.elapsedLabel).toBe("2:39");
    expect(passport.mistakesTotal).toBe(1);
    expect(passport.mistakesByType).toEqual([{ type: "order", label: "Порядок и место установки", count: 1 }]);
    expect(passport.progress.partsInstalled).toBe(2);
    expect(passport.progress.wiresSoldered).toBe(1);
    expect(passport.progress.harnessesTied).toBe(1);
    expect(passport.progress.polarityChecked).toBe(true);
    expect(passport.progress.flightReady).toBe(false);
    expect(passport.comparison).toEqual({ elapsedDeltaMs: -21_000, mistakesDelta: 1 });
  });

  it("formats a readable Markdown passport", () => {
    const assembly = createFreeAssemblyState();
    const mistakes = recordMistake([], blockReason("pad", "Не та площадка", "Сигнал не работает", "Проверьте распиновку"), "VIDEO", 5_000);
    const passport = createBuildPassport({
      stack,
      equipment: [...equipment, { category: "vtx", label: "Видеопередатчик", name: "TBS | Unify", spec: "5,8 ГГц" }],
      assembly,
      mode: "exam",
      elapsedMs: 60_000,
      mistakes,
      lastAttempt: previousAttempt,
      generatedAt: "2026-12-23T10:00:00.000Z",
    });

    const markdown = formatBuildPassportMarkdown(passport);
    expect(markdown).toContain("# Паспорт сборки FPV-дрона");
    expect(markdown).toContain("- Режим: Экзамен");
    expect(markdown).toContain("SpeedyBee F405 V4");
    expect(markdown).toContain("| Видеопередатчик | TBS \\| Unify | 5,8 ГГц |");
    expect(markdown).toContain("| Площадка при пайке | 1 |");
    expect(markdown).toContain("Сравнение с предыдущей сборкой");
    expect(markdown).toContain("было 3:00");
  });

  it("exports the passport as JSON for a teacher", () => {
    const passport = createBuildPassport({
      stack,
      equipment,
      assembly: createFreeAssemblyState(),
      mode: "exam",
      elapsedMs: 60_000,
      mistakes: [],
      lastAttempt: null,
      generatedAt: "2026-12-23T10:00:00.000Z",
    });
    const parsed = JSON.parse(formatBuildPassportJson(passport)) as { mode: string; stack: { brand: string }; progress: { partsTotal: number } };
    expect(parsed.mode).toBe("exam");
    expect(parsed.stack.brand).toBe("SpeedyBee");
    expect(parsed.progress.partsTotal).toBeGreaterThan(0);
  });

  it("writes that there were no mistakes", () => {
    const passport = createBuildPassport({
      stack,
      equipment,
      assembly: createFreeAssemblyState(),
      mode: "training",
      elapsedMs: 0,
      mistakes: [],
      lastAttempt: null,
      generatedAt: "2026-12-23T10:00:00.000Z",
    });
    expect(formatBuildPassportMarkdown(passport)).toContain("Ошибок нет.");
  });
});
