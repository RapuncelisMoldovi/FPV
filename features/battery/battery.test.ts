import { describe, expect, it } from "vitest";
import {
  BATTERY_TYPE_SPECS,
  createDefaultBatterySetup,
  evaluateBattery,
  getCellVoltages,
  getResistanceStatus,
} from "./battery.ts";

describe("battery and charger model", () => {
  it("accepts a balanced 6S LiPo charged at 1C", () => {
    const result = evaluateBattery(createDefaultBatterySetup());
    expect(result.status).toBe("ok");
    expect(result.chargeAllowed).toBe(true);
    expect(result.packVoltage).toBe(22.8);
    expect(result.packStorageVoltage).toBe(22.8);
    expect(result.chargeCurrentA).toBe(1.3);
    expect(result.estimatedMinutes).toBe(48);
    expect(result.issues.map((issue) => issue.code)).toContain("ok");
  });

  it("refuses a charge current above 1C", () => {
    const result = evaluateBattery({ ...createDefaultBatterySetup(), chargeRateC: 2 });
    expect(result.status).toBe("error");
    expect(result.chargeAllowed).toBe(false);
    expect(result.issues.find((issue) => issue.code === "current-too-high")?.text).toContain("1,3 А");
  });

  it("requires the balance lead for a multi-cell pack", () => {
    const result = evaluateBattery({ ...createDefaultBatterySetup(), balanceConnected: false });
    expect(result.chargeAllowed).toBe(false);
    expect(result.issues.find((issue) => issue.code === "balance-missing")).toBeDefined();
  });

  it("detects type mismatch, overcharge and overdischarge", () => {
    const mismatch = evaluateBattery({ ...createDefaultBatterySetup(), chargerType: "lihv" });
    expect(mismatch.issues.find((issue) => issue.code === "type-mismatch")).toBeDefined();

    const overcharge = evaluateBattery({ ...createDefaultBatterySetup(), cellVoltage: 4.3, imbalanceMv: 0 });
    expect(overcharge.issues.find((issue) => issue.code === "overcharge")?.text).toContain("4,3 В");

    const overdischarge = evaluateBattery({ ...createDefaultBatterySetup(), cellVoltage: 3.4, imbalanceMv: 0 });
    expect(overdischarge.issues.find((issue) => issue.code === "overdischarge")?.text).toContain("3,4 В");
  });

  it("uses the LiHV full voltage and storage target", () => {
    const result = evaluateBattery({
      ...createDefaultBatterySetup(),
      type: "lihv",
      chargerType: "lihv",
      cellVoltage: 4.35,
      mode: "storage",
    });
    expect(result.spec.fullCellVoltage).toBe(4.35);
    expect(result.packFullVoltage).toBe(26.1);
    expect(result.packStorageVoltage).toBe(23.1);
    expect(result.issues.find((issue) => issue.code === "storage-discharge")).toBeDefined();
  });

  it("reports cell imbalance and temperature warnings", () => {
    const result = evaluateBattery({
      ...createDefaultBatterySetup(),
      imbalanceMv: 80,
      temperatureC: 50,
    });
    expect(result.imbalanceMv).toBe(80);
    expect(result.status).toBe("warning");
    expect(result.issues.find((issue) => issue.code === "imbalance")).toBeDefined();
    expect(result.issues.find((issue) => issue.code === "temperature-warm")).toBeDefined();
  });

  it("classifies internal resistance and rejects a faulty pack", () => {
    expect(getResistanceStatus(5)).toEqual({ label: "Отлично", tone: "ok" });
    expect(getResistanceStatus(10)).toEqual({ label: "Хорошо", tone: "ok" });
    expect(getResistanceStatus(18)).toEqual({ label: "Удовлетворительно", tone: "warning" });
    expect(getResistanceStatus(24)).toEqual({ label: "Неисправна", tone: "error" });
    const result = evaluateBattery({ ...createDefaultBatterySetup(), resistanceMOhm: 24 });
    expect(result.chargeAllowed).toBe(false);
    expect(result.issues.find((issue) => issue.code === "resistance-high")).toBeDefined();
  });

  it("builds per-cell voltages with the requested imbalance", () => {
    const cells = getCellVoltages({ ...createDefaultBatterySetup(), cells: 4, cellVoltage: 3.8, imbalanceMv: 100 });
    expect(cells).toEqual([3.85, 3.8, 3.8, 3.75]);
    expect(BATTERY_TYPE_SPECS.liion.fullCellVoltage).toBe(4.1);
  });

  it("keeps a small cell imbalance visible", () => {
    const result = evaluateBattery({ ...createDefaultBatterySetup(), imbalanceMv: 5 });
    expect(result.imbalanceMv).toBe(5);
    expect(result.maxCellVoltage - result.minCellVoltage).toBeCloseTo(0.005, 4);
  });
});
