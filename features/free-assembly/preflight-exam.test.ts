import { describe, expect, it } from "vitest";
import {
  FRAME_PART_IDS,
  MOTOR_PART_IDS,
  PROPELLER_PART_IDS,
  createFreeAssemblyState,
  type FreeAssemblyState,
} from "./free-assembly.ts";
import { PREFLIGHT_EXAM_STEPS, evaluatePreflightExam } from "./preflight-exam.ts";

function readyState(): FreeAssemblyState {
  const state = createFreeAssemblyState();
  for (const id of FRAME_PART_IDS) {
    state.parts[id].installed = true;
    state.parts[id].orientation = 0;
  }
  state.parts["frame.top"].fastenersInstalled = true;
  for (const id of MOTOR_PART_IDS) {
    state.parts[id].installed = true;
    state.parts[id].fastenersInstalled = true;
    state.parts[id].screwLength = "m3x8";
    state.motorDirectionChecks[id] = true;
  }
  for (const id of PROPELLER_PART_IDS) {
    state.parts[id].installed = true;
    state.parts[id].fastenersInstalled = true;
  }
  state.parts.vtx.installed = true;
  state.parts.vtx.antennaInstalled = true;
  state.parts.battery.installed = true;
  state.parts.battery.fastenersInstalled = true;
  state.parts.battery.balanceLeadTucked = true;
  state.polarityChecked = true;
  state.continuityChecked = true;
  state.powerTested = true;
  state.poweredOn = false;
  state.limiterFitted = false;
  state.flightChecks.control = true;
  state.flightChecks.area = true;
  return state;
}

describe("preflight exam", () => {
  it("reports every unchecked step as pending", () => {
    const result = evaluatePreflightExam(createFreeAssemblyState(), []);
    expect(result.total).toBe(PREFLIGHT_EXAM_STEPS.length);
    expect(result.checked).toBe(0);
    expect(result.pending).toBe(PREFLIGHT_EXAM_STEPS.length);
    expect(result.complete).toBe(false);
  });

  it("fails a step when the build is not ready", () => {
    const result = evaluatePreflightExam(createFreeAssemblyState(), PREFLIGHT_EXAM_STEPS.map((step) => step.id));
    expect(result.complete).toBe(true);
    expect(result.passed).toBe(0);
    expect(result.failed).toBe(PREFLIGHT_EXAM_STEPS.length);
  });

  it("passes all steps for a ready build", () => {
    const result = evaluatePreflightExam(readyState(), PREFLIGHT_EXAM_STEPS.map((step) => step.id));
    expect(result.complete).toBe(true);
    expect(result.passed).toBe(PREFLIGHT_EXAM_STEPS.length);
    expect(result.failed).toBe(0);
  });

  it("fails the power step when the battery is still connected", () => {
    const state = readyState();
    state.poweredOn = true;
    const result = evaluatePreflightExam(state, ["power", "storage"]);
    expect(result.results.find((item) => item.step.id === "power")?.passed).toBe(false);
    expect(result.results.find((item) => item.step.id === "storage")?.passed).toBe(false);
  });

  it("fails the propellers step when a motor direction is not confirmed", () => {
    const state = readyState();
    state.motorDirectionChecks["motor.2"] = false;
    const result = evaluatePreflightExam(state, ["propellers"]);
    expect(result.results[0]?.passed).toBe(false);
  });

  it("does not pass the storage step before the power test", () => {
    const state = readyState();
    state.powerTested = false;
    const result = evaluatePreflightExam(state, ["storage"]);
    expect(result.results[0]?.passed).toBe(false);
  });

  it("passes the storage step when the battery was removed after the power test", () => {
    const state = readyState();
    state.parts.battery.installed = false;
    state.poweredOn = false;
    const result = evaluatePreflightExam(state, ["storage"]);
    expect(result.results[0]?.passed).toBe(true);
  });
});
