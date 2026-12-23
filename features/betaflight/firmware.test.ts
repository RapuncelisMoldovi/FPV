import { describe, expect, it } from "vitest";
import { createDefaultFirmwareSetup, evaluateFirmware, FIRMWARE_STEPS } from "./firmware.ts";

function readySetup() {
  return {
    ...createDefaultFirmwareSetup(),
    target: "speedybee-f405-v4" as const,
    backupSaved: true,
    dfuEntered: true,
    flashed: true,
    restored: true,
    cliChecked: true,
    powerStable: true,
  };
}

describe("firmware and recovery rules", () => {
  it("starts with a setup that is not ready to flash", () => {
    const result = evaluateFirmware(createDefaultFirmwareSetup());
    expect(result.ready).toBe(false);
    expect(result.completedSteps).toBe(0);
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining([
      "backup-missing", "target-missing", "dfu-missing", "flash-missing", "restore-missing", "cli-unchecked",
    ]));
  });

  it("accepts a complete flash and restore sequence", () => {
    const result = evaluateFirmware(readySetup());
    expect(result.ready).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.completedSteps).toBe(FIRMWARE_STEPS.length);
    for (const step of FIRMWARE_STEPS) expect(result.stepStatus[step]).toBe("ok");
  });

  it("refuses restoring settings before flashing", () => {
    const setup = { ...readySetup(), flashed: false };
    const result = evaluateFirmware(setup);
    expect(result.issues.some((issue) => issue.code === "restore-too-early")).toBe(true);
    expect(result.stepStatus.restore).toBe("error");
  });

  it("warns about a release candidate and unstable power", () => {
    const setup = { ...readySetup(), releaseCandidate: true, powerStable: false };
    const result = evaluateFirmware(setup);
    expect(result.issues.some((issue) => issue.code === "release-candidate" && issue.severity === "warning")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "power-unstable" && issue.severity === "error")).toBe(true);
    expect(result.stepStatus.target).toBe("warning");
    expect(result.stepStatus.flash).toBe("error");
  });
});
