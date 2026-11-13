import { describe, expect, it } from "vitest";
import { DRONE_WIRE_IDS } from "../../../features/free-assembly/free-assembly";
import { FLIGHT_STACKS } from "./flight-stacks";
import { droneTargetKey, getDroneWireDefinitions, getEscConnectionTargets, getFcConnectionTargets, getSolderedConnections } from "./drone-wiring";
import { droneTargetToWorld } from "../scene/esc-layout";

describe("manual drone wiring", () => {
  it("provides the same 27 explicit connections for every supported stack", () => {
    for (const stack of FLIGHT_STACKS) {
      const wires = getDroneWireDefinitions(stack);
      expect(wires).toHaveLength(27);
      expect(new Set(wires.map((wire) => wire.id))).toEqual(new Set(DRONE_WIRE_IDS));
      for (const wire of wires) {
        expect(wire.purpose.length).toBeGreaterThan(20);
        expect(droneTargetToWorld(stack, wire.target).every(Number.isFinite)).toBe(true);
      }
    }
  });

  it("gives every selectable FC and ESC target a unique identity", () => {
    const escKeys = getEscConnectionTargets().map(droneTargetKey);
    expect(new Set(escKeys).size).toBe(escKeys.length);
    for (const stack of FLIGHT_STACKS) {
      const fcKeys = getFcConnectionTargets(stack).map(droneTargetKey);
      expect(new Set(fcKeys).size).toBe(fcKeys.length);
    }
  });

  it("lists soldered connections with their pad label, optionally for one part", () => {
    const [stack] = FLIGHT_STACKS;
    const soldered = { "camera:2": true, "motor:0:0": true, "xt60:positive": false };
    const connections = getSolderedConnections(stack!, soldered);
    expect(connections.map(({ wire }) => wire.id)).toEqual(["motor:0:0", "camera:2"]);
    expect(connections[0]!.targetLabel).toBe("M1 · фаза A");
    expect(getSolderedConnections(stack!, soldered, "camera").map(({ wire }) => wire.id)).toEqual(["camera:2"]);
    expect(getSolderedConnections(stack!, {})).toEqual([]);
  });
});
