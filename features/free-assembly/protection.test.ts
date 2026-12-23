import { describe, expect, it } from "vitest";
import { createDefaultProtectionSetup, evaluateProtection, getProtectionCoatingVisual, PROTECTION_MASKS, PROTECTION_STEPS, REQUIRED_PROTECTION_MASKS } from "./protection.ts";

function readySetup() {
  return {
    ...createDefaultProtectionSetup(),
    poweredOff: true,
    disassembled: true,
    cleaned: true,
    masks: [...PROTECTION_MASKS],
    coating: "acrylic" as const,
    cureHours: 1,
    uvChecked: true,
    thinLayer: true,
    reassembled: true,
  };
}

describe("hydrophobic protection rules", () => {
  it("starts with a setup that is not ready", () => {
    const result = evaluateProtection(createDefaultProtectionSetup());
    expect(result.ready).toBe(false);
    expect(result.completedSteps).toBe(0);
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "powered", "disassembled", "cleaned", "masks-missing", "coating-missing", "uv-unchecked",
    ]));
  });

  it("accepts a complete acrylic coating sequence", () => {
    const result = evaluateProtection(readySetup());
    expect(result.ready).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.completedSteps).toBe(PROTECTION_STEPS.length);
    for (const step of PROTECTION_STEPS) expect(result.stepStatus[step]).toBe("ok");
  });

  it("requires 24 hours for silicone and rejects a thick layer", () => {
    const silicone = { ...readySetup(), coating: "silicone" as const, cureHours: 1 };
    const result = evaluateProtection(silicone);
    expect(result.issues.find((issue) => issue.code === "cure-silicone")).toBeDefined();
    expect(result.stepStatus.cure).toBe("error");

    const thick = evaluateProtection({ ...readySetup(), thinLayer: false });
    expect(thick.issues.find((issue) => issue.code === "coating-thick")).toBeDefined();
  });

  it("does not mark a disassembled drone as ready", () => {
    const result = evaluateProtection({ ...readySetup(), reassembled: false });
    expect(result.ready).toBe(false);
    expect(result.issues.find((issue) => issue.code === "reassembled")?.severity).toBe("error");
    expect(result.stepStatus.reassemble).toBe("error");
  });

  it("describes the 3D coating highlight from the current setup", () => {
    expect(getProtectionCoatingVisual(createDefaultProtectionSetup()).visible).toBe(false);
    const ready = getProtectionCoatingVisual(readySetup());
    expect(ready).toEqual({ visible: true, ready: true, color: "#7fd4c1" });
    const pending = getProtectionCoatingVisual({ ...readySetup(), uvChecked: false });
    expect(pending).toEqual({ visible: true, ready: false, color: "#e0b36a" });
  });

  it("warns about unprotected optics and motor bearings", () => {
    const setup = { ...readySetup(), masks: [...REQUIRED_PROTECTION_MASKS] };
    const result = evaluateProtection(setup);
    expect(result.ready).toBe(true);
    expect(result.issues.find((issue) => issue.code === "camera-lens")?.severity).toBe("warning");
    expect(result.issues.find((issue) => issue.code === "motor-bearings")?.severity).toBe("warning");
  });
});
