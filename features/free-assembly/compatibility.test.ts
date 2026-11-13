import { describe, expect, it } from "vitest";
import { getPowerCompatibilityReason } from "./compatibility.js";

const specs = { batteryName: "6S 1300", batteryCells: 6, motorName: "2207 1700KV", motorCells: [3, 6] as const };

describe("power compatibility", () => {
  it("accepts a battery inside the motor rating", () => {
    expect(getPowerCompatibilityReason(specs)).toBeNull();
    expect(getPowerCompatibilityReason({ ...specs, batteryCells: 3 })).toBeNull();
  });

  it("refuses a battery above the motor rating as a power-safety mistake", () => {
    const reason = getPowerCompatibilityReason({ ...specs, motorName: "2207 2400KV", motorCells: [3, 4] });
    expect(reason?.type).toBe("power-safety");
    expect(reason?.problem).toContain("3–4S");
    expect(reason?.consequence).toContain("Перенапряжение");
  });

  it("refuses a battery below the motor rating", () => {
    expect(getPowerCompatibilityReason({ ...specs, batteryCells: 2 })?.consequence).toContain("не хватит");
  });
});
