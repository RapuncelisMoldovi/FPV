import { describe, expect, it } from "vitest";
import { FLIGHT_STACKS, resolveBoardConnection } from "./flight-stacks";
import { ESC_BATTERY_PADS, ESC_MOTOR_PADS, escPointToWorld, fcPointToWorld } from "../scene/esc-layout";

describe("flight-stack wiring", () => {
  it("resolves every peripheral wire to an existing pad or socket", () => {
    for (const stack of FLIGHT_STACKS) {
      expect(stack.wiring.camera).toHaveLength(3);
      expect(stack.wiring.vtx).toHaveLength(4);
      expect(stack.wiring.receiver).toHaveLength(4);
      for (const peripheral of Object.values(stack.wiring)) {
        for (const connection of peripheral) {
          const point = resolveBoardConnection(stack, connection.target);
          expect(point).toHaveLength(3);
          expect(point.every(Number.isFinite)).toBe(true);
          expect(fcPointToWorld(point).every(Number.isFinite)).toBe(true);
        }
      }
    }
  });

  it("crosses serial receiver TX/RX for every supported stack", () => {
    for (const stack of FLIGHT_STACKS) {
      expect(stack.wiring.receiver.some((wire) => wire.signal.startsWith("TX → R"))).toBe(true);
      expect(stack.wiring.receiver.some((wire) => wire.signal.startsWith("RX → T"))).toBe(true);
    }
  });

  it("provides three phase pads per motor and separate power polarities", () => {
    expect(ESC_MOTOR_PADS).toHaveLength(4);
    for (const phases of ESC_MOTOR_PADS) expect(phases).toHaveLength(3);
    expect(escPointToWorld(ESC_BATTERY_PADS.positive)).not.toEqual(escPointToWorld(ESC_BATTERY_PADS.negative));
  });
});
