import { describe, expect, it } from "vitest";
import { createDefaultPropulsionInput, evaluatePropulsion } from "./propulsion.ts";

describe("propulsion calculator", () => {
  it("evaluates a balanced 5-inch setup", () => {
    const result = evaluatePropulsion(createDefaultPropulsionInput());
    expect(result.status).toBe("ok");
    expect(result.totalWeightG).toBe(650);
    expect(result.totalThrustG).toBe(4800);
    expect(result.thrustToWeight).toBeCloseTo(7.38, 2);
    expect(result.hoverThrottlePercent).toBeCloseTo(13.54, 2);
    expect(result.efficiencyGPerW).toBeCloseTo(4.88, 2);
    expect(result.escMarginPercent).toBeCloseTo(96.43, 2);
    expect(result.flightTimeMinutes).toBeCloseTo(10.4, 1);
    expect(result.issues.map((issue) => issue.code)).toContain("ok");
  });

  it("adds payload to the all-up weight", () => {
    const result = evaluatePropulsion({ ...createDefaultPropulsionInput(), payloadG: 400 });
    expect(result.totalWeightG).toBe(1050);
    expect(result.thrustToWeight).toBeCloseTo(4.57, 2);
    expect(result.hoverThrottlePercent).toBeCloseTo(21.88, 2);
  });

  it("flags low thrust-to-weight and high hover throttle", () => {
    const result = evaluatePropulsion({
      ...createDefaultPropulsionInput(),
      allUpWeightG: 1800,
      thrustPerMotorG: 500,
    });
    expect(result.status).toBe("error");
    expect(result.issues.find((issue) => issue.code === "tw-low")).toBeDefined();
    expect(result.issues.find((issue) => issue.code === "hover-throttle-high")).toBeDefined();
  });

  it("flags low efficiency and insufficient ESC margin", () => {
    const result = evaluatePropulsion({
      ...createDefaultPropulsionInput(),
      hoverCurrentPerMotorA: 3,
      escCurrentA: 32,
    });
    expect(result.issues.find((issue) => issue.code === "efficiency-low")).toBeDefined();
    expect(result.issues.find((issue) => issue.code === "esc-margin-low")).toBeDefined();
  });

  it("warns about a small ESC margin and short flight time", () => {
    const result = evaluatePropulsion({
      ...createDefaultPropulsionInput(),
      escCurrentA: 36,
      batteryCapacityMah: 1100,
      hoverCurrentPerMotorA: 6,
    });
    expect(result.issues.find((issue) => issue.code === "esc-margin-warning")).toBeDefined();
    expect(result.issues.find((issue) => issue.code === "flight-time-low")).toBeDefined();
  });
});
