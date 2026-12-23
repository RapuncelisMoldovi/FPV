import { describe, expect, it } from "vitest";
import { createFreeAssemblyState } from "./free-assembly.ts";
import { createBuildServiceCase, getBuildDiagnosticSummary } from "./service-diagnostics.ts";

const context = "SpeedyBee F405 V4 · 6S";

describe("service diagnostics from the current build", () => {
  it("does not invent a fault on a fresh build", () => {
    const state = createFreeAssemblyState();
    expect(createBuildServiceCase(state, context)).toBeNull();
    const summary = getBuildDiagnosticSummary(state, context);
    expect(summary.case).toBeNull();
    expect(summary.summary).not.toContain("неисправность");
  });

  it("turns uninsulated XT60 contacts into a short-circuit case", () => {
    const base = createFreeAssemblyState();
    const state = {
      ...base,
      xt60: { ...base.xt60, connector: { positive: true, negative: true }, insulated: false },
    };
    const item = createBuildServiceCase(state, context);
    expect(item?.id).toBe("build-short");
    expect(item?.source).toBe("build");
    expect(item?.tests.find((test) => test.id === "continuity")?.result).toContain("пищит");
    expect(item?.tests.find((test) => test.id === "xt60")?.result).toContain("не закрыты термоусадкой");
    expect(item?.diagnoses.find((diagnosis) => diagnosis.correct)?.label).toBe("Оголённые контакты XT60 замкнуты");
    expect(getBuildDiagnosticSummary(state, context).issues[0]).toContain("Короткое замыкание");
  });

  it("turns swapped XT60 wires into a reverse-polarity case", () => {
    const base = createFreeAssemblyState();
    const state = {
      ...base,
      solderedWires: { ...base.solderedWires, "xt60:positive": true, "xt60:negative": true },
      xt60: { ...base.xt60, connector: { positive: true, negative: true }, insulated: true, reversed: true },
    };
    const item = createBuildServiceCase(state, context);
    expect(item?.id).toBe("build-reversed");
    expect(item?.tests.find((test) => test.id === "plus-to-plus")?.result).toContain("молчит");
    expect(item?.tests.find((test) => test.id === "plus-to-minus")?.result).toContain("пищит");
    expect(item?.diagnoses.find((diagnosis) => diagnosis.correct)?.label).toBe("Провода XT60 перепутаны");
  });

  it("turns a confirmed wrong motor direction into a diagnostic case", () => {
    const base = createFreeAssemblyState();
    const state = {
      ...base,
      motorDirectionChecks: { ...base.motorDirectionChecks, "motor.2": true },
    };
    const item = createBuildServiceCase(state, context);
    expect(item?.id).toBe("build-motor-direction");
    expect(item?.title).toContain("мотор 3");
    expect(item?.tests.find((test) => test.id === "spin")?.result).toContain("по схеме должен");
    expect(item?.diagnoses.find((diagnosis) => diagnosis.correct)?.label).toBe("Неверное направление в настройках ESC");
  });
});
