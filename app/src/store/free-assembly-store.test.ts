import { beforeEach, describe, expect, it } from "vitest";
import { createFreeAssemblyState, getWireBoard, HARNESS_ROUTES, MOTOR_PART_IDS, MOTOR_SPIN, type FreeAssemblyState } from "../../../features/free-assembly/free-assembly.js";
import { FLIGHT_STACKS } from "../config/flight-stacks";
import { getFlightStack } from "../config/flight-stacks";
import { getDroneWireDefinitions, solderViewKeepsNode } from "../config/drone-wiring";
import { useStackStore } from "./stack-store";
import { selectSolderViewClear, useFreeAssemblyStore } from "./free-assembly-store";

function createFlightReadyAssembly(): FreeAssemblyState {
  const base = createFreeAssemblyState();
  return {
    ...base,
    parts: Object.fromEntries(Object.entries(base.parts).map(([id, part]) => [id, {
      ...part,
      installed: true,
      locked: true,
      orientation: part.orientation === undefined ? undefined : 0,
      fastenersInstalled: part.fastenersInstalled === undefined ? undefined : true,
      screwLength: part.screwLength === undefined ? undefined : "m3x8",
      balanceLeadTucked: part.balanceLeadTucked === undefined ? undefined : true,
      antennaInstalled: part.antennaInstalled === undefined ? undefined : true,
    }])) as FreeAssemblyState["parts"],
    motorDirections: { ...MOTOR_SPIN },
    motorDirectionChecks: Object.fromEntries(MOTOR_PART_IDS.map((id) => [id, true])) as FreeAssemblyState["motorDirectionChecks"],
    testingMotorId: null,
    solderedWires: Object.fromEntries(Object.keys(base.solderedWires).map((id) => [id, true])),
    harnesses: Object.fromEntries(Object.entries(base.harnesses).map(([id]) => [id, {
      routeId: HARNESS_ROUTES[id as keyof typeof HARNESS_ROUTES].find((route) => route.defect === null)!.id,
      tied: true,
    }])) as FreeAssemblyState["harnesses"],
    xt60: { heatshrinkFitted: true, connector: { positive: true, negative: true }, reversed: false, insulated: true },
    capacitorInsulated: true,
    flightChecks: { propellers: true, battery: true, control: true, area: true },
    powerTested: true,
  };
}

function installStackBase() {
  const store = useFreeAssemblyStore.getState();
  store.setPartInstalled("frame.bottom", true);
  store.setPartInstalled("frame.standoffs", true);
  store.setPartInstalled("frame.sides", true);
  store.setPartInstalled("stack.hardware", true);
  store.setPartInstalled("stack.esc", true);
  if (store.assembly.parts["stack.fc"].orientation !== 0) store.runPartOperation("stack.fc");
  store.setPartInstalled("stack.fc", true);
}

function installMotor(id: "motor.0" | "motor.1") {
  const store = useFreeAssemblyStore.getState();
  if (store.assembly.parts[id].orientation !== 0) store.runPartOperation(id);
  store.setPartInstalled(id, true);
}

function installArm(id: "frame.arm.0" | "frame.arm.1") {
  const store = useFreeAssemblyStore.getState();
  if (store.assembly.parts[id].orientation !== 0) store.runPartOperation(id);
  store.setPartInstalled(id, true);
  useFreeAssemblyStore.getState().runPartOperation(id);
}

function secureStack() {
  useFreeAssemblyStore.getState().runPartOperation("stack.fc");
}

describe("free assembly interaction store", () => {
  beforeEach(() => {
    useFreeAssemblyStore.getState().reset();
    useFreeAssemblyStore.setState({ lastAttempt: null });
    useFreeAssemblyStore.getState().setMode("training");
    useStackStore.getState().selectStack("speedybee-f405-v4");
  });

  it("does not attach wires when parts are installed", () => {
    installStackBase();
    useFreeAssemblyStore.getState().setPartInstalled("camera", true);
    expect(Object.values(useFreeAssemblyStore.getState().assembly.solderedWires).every((connected) => !connected)).toBe(true);
  });

  it("rejects a wrong pad and solders only the explicitly selected correct target", () => {
    installStackBase();
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("camera", true);
    secureStack();
    store.selectWire("camera:2");
    store.selectWiringTarget({ board: "fc", kind: "pad", edge: "top", label: "5V" });
    store.solderSelectedWire();
    expect(useFreeAssemblyStore.getState().assembly.solderedWires["camera:2"]).toBe(false);
    expect(useFreeAssemblyStore.getState().wiringFeedback?.type).toBe("error");

    const wire = getDroneWireDefinitions(getFlightStack("speedybee-f405-v4")).find((item) => item.id === "camera:2")!;
    useFreeAssemblyStore.getState().selectWiringTarget(wire.target);
    useFreeAssemblyStore.getState().solderSelectedWire();
    expect(useFreeAssemblyStore.getState().assembly.solderedWires["camera:2"]).toBe(true);
    expect(useFreeAssemblyStore.getState().wiringFeedback?.type).toBe("success");
  });

  it("requires stack fastening but no separate wire preparation", () => {
    installStackBase();
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("camera", true);
    store.selectWire("camera:2");
    store.solderSelectedWire();
    expect(useFreeAssemblyStore.getState().wiringFeedback?.text).toContain("крепёж стека");

    secureStack();
    const wire = getDroneWireDefinitions(getFlightStack("speedybee-f405-v4")).find((item) => item.id === "camera:2")!;
    useFreeAssemblyStore.getState().selectWiringTarget(wire.target);
    useFreeAssemblyStore.getState().solderSelectedWire();
    expect(useFreeAssemblyStore.getState().assembly.solderedWires["camera:2"]).toBe(true);

    useFreeAssemblyStore.getState().setStackLayerPosition("upper", [1, 0, 1]);
    expect(useFreeAssemblyStore.getState().stackLayers.upper).toEqual([0, 0, 0]);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("Стек закреплён");
  });

  it("keeps the selected equipment when entering and resetting the workbench", () => {
    const store = useFreeAssemblyStore.getState();
    store.setEquipment("frame", "iflight-nazgul5");
    store.setEquipment("camera", "caddx-ratel-2");
    store.setPartInstalled("frame.bottom", true);
    store.startAssembly();

    expect(useFreeAssemblyStore.getState().configuring).toBe(false);
    expect(useFreeAssemblyStore.getState().equipment.frame).toBe("iflight-nazgul5");
    expect(useFreeAssemblyStore.getState().equipment.camera).toBe("caddx-ratel-2");
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.bottom"].installed).toBe(false);

    useFreeAssemblyStore.getState().setPartInstalled("camera", true);
    useFreeAssemblyStore.getState().reset();
    expect(useFreeAssemblyStore.getState().configuring).toBe(true);
    expect(useFreeAssemblyStore.getState().equipment.frame).toBe("iflight-nazgul5");
    expect(useFreeAssemblyStore.getState().equipment.camera).toBe("caddx-ratel-2");
    expect(Object.values(useFreeAssemblyStore.getState().assembly.parts).every((part) => !part.installed)).toBe(true);
  });

  it("locks installed parts by default and requires unlocking before removal", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.bottom"].locked).toBe(true);
    store.setPartInstalled("frame.bottom", false);
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.bottom"].installed).toBe(true);
    useFreeAssemblyStore.getState().togglePartLock("frame.bottom");
    useFreeAssemblyStore.getState().setPartInstalled("frame.bottom", false);
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.bottom"].installed).toBe(false);
  });

  it("enforces physical prerequisites without imposing a global assembly order", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("motor.0", true);
    expect(useFreeAssemblyStore.getState().assembly.parts["motor.0"].installed).toBe(false);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("Луч 1");

    store.setPartInstalled("frame.bottom", true);
    installArm("frame.arm.0");
    installMotor("motor.0");
    expect(useFreeAssemblyStore.getState().assembly.parts["motor.0"].installed).toBe(true);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.type).toBe("success");
  });

  it("removes a motor with its arm and clears only that motor's wires", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    installArm("frame.arm.0");
    installMotor("motor.0");
    installStackBase();
    secureStack();
    const wire = getDroneWireDefinitions(getFlightStack("speedybee-f405-v4")).find((item) => item.id === "motor:0:0")!;
    useFreeAssemblyStore.getState().selectWire(wire.id);
    useFreeAssemblyStore.getState().selectWiringTarget(wire.target);
    useFreeAssemblyStore.getState().solderSelectedWire();
    expect(useFreeAssemblyStore.getState().assembly.solderedWires[wire.id]).toBe(true);

    useFreeAssemblyStore.getState().togglePartLock("motor.0");
    useFreeAssemblyStore.getState().setPartInstalled("motor.0", false);
    useFreeAssemblyStore.getState().runPartOperation("frame.arm.0");
    useFreeAssemblyStore.getState().togglePartLock("frame.arm.0");
    useFreeAssemblyStore.getState().setPartInstalled("frame.arm.0", false);
    const state = useFreeAssemblyStore.getState().assembly;
    expect(state.parts["frame.arm.0"].installed).toBe(false);
    expect(state.parts["motor.0"].installed).toBe(false);
    expect(state.solderedWires["motor:0:0"]).toBe(false);
    expect(state.solderedWires["motor:1:0"]).toBe(false);
    expect(useFreeAssemblyStore.getState().selectedWireId).toBeNull();
  });

  it("cascades removal from the bottom plate to dependent assemblies", () => {
    installStackBase();
    const store = useFreeAssemblyStore.getState();
    installArm("frame.arm.1");
    installMotor("motor.1");
    store.togglePartLock("frame.bottom");
    store.setPartInstalled("frame.bottom", false);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("снимите крепёж");
    store.togglePartLock("motor.1");
    store.setPartInstalled("motor.1", false);
    useFreeAssemblyStore.getState().runPartOperation("frame.arm.1");
    useFreeAssemblyStore.getState().setPartInstalled("frame.bottom", false);

    const { parts } = useFreeAssemblyStore.getState().assembly;
    expect(parts["frame.arm.1"].installed).toBe(false);
    expect(parts["motor.1"].installed).toBe(false);
    expect(parts["stack.esc"].installed).toBe(false);
    expect(parts["stack.fc"].installed).toBe(false);
    expect(Object.values(useFreeAssemblyStore.getState().assembly.solderedWires).every((connected) => !connected)).toBe(true);
  });

  it("keeps the top plate open until internal assembly and wiring are complete", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    store.setPartInstalled("frame.top", true);
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.top"].installed).toBe(false);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("закроет незавершённый внутренний монтаж");
  });

  it("lays and ties a harness only after its wires are soldered and resets it on removal", () => {
    installStackBase();
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("camera", true);
    secureStack();
    store.selectHarness("camera");
    store.setHarnessRoute("camera", "short");
    expect(useFreeAssemblyStore.getState().assembly.harnesses.camera.routeId).toBeNull();
    expect(useFreeAssemblyStore.getState().harnessFeedback?.type).toBe("error");

    for (const wire of getDroneWireDefinitions(getFlightStack("speedybee-f405-v4")).filter((item) => item.partId === "camera")) {
      useFreeAssemblyStore.getState().selectWire(wire.id);
      useFreeAssemblyStore.getState().selectWiringTarget(wire.target);
      useFreeAssemblyStore.getState().solderSelectedWire();
    }
    useFreeAssemblyStore.getState().setHarnessRoute("camera", "over");
    expect(useFreeAssemblyStore.getState().assembly.harnesses.camera.routeId).toBe("over");
    expect(useFreeAssemblyStore.getState().harnessFeedback).toMatchObject({ type: "error" });
    useFreeAssemblyStore.getState().toggleHarnessTie("camera");
    expect(useFreeAssemblyStore.getState().assembly.harnesses.camera.tied).toBe(false);

    useFreeAssemblyStore.getState().setHarnessRoute("camera", "short");
    expect(useFreeAssemblyStore.getState().harnessFeedback).toMatchObject({ type: "success" });
    useFreeAssemblyStore.getState().toggleHarnessTie("camera");
    expect(useFreeAssemblyStore.getState().assembly.harnesses.camera).toEqual({ routeId: "short", tied: true });

    useFreeAssemblyStore.getState().togglePartLock("camera");
    useFreeAssemblyStore.getState().setPartInstalled("camera", false);
    expect(useFreeAssemblyStore.getState().assembly.harnesses.camera).toEqual({ routeId: null, tied: false });
  });

  it("opens the part card for a rejected arm and closes it once the pending operation is done", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();
    store.setPartInstalled("frame.arm.1", true);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("развёрнут");
    expect(useFreeAssemblyStore.getState().activePartId).toBe("frame.arm.1");

    useFreeAssemblyStore.getState().runPartOperation("frame.arm.1");
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.arm.1"].orientation).toBe(0);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();

    useFreeAssemblyStore.getState().setPartInstalled("frame.arm.1", true);
    expect(useFreeAssemblyStore.getState().activePartId).toBe("frame.arm.1");
    useFreeAssemblyStore.getState().runPartOperation("frame.arm.1");
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.arm.1"].fastenersInstalled).toBe(true);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();
  });

  it("reports why an arm screw set cannot be removed under a motor", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    installArm("frame.arm.0");
    installMotor("motor.0");
    useFreeAssemblyStore.getState().runPartOperation("frame.arm.0");
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.arm.0"].fastenersInstalled).toBe(true);
    expect(useFreeAssemblyStore.getState().assemblyFeedback).toMatchObject({ type: "error" });
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("Мотор 1");
  });

  it("keeps the motor card open through screw choice, threadlocker and fastening", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    installArm("frame.arm.1");
    store.setPartInstalled("motor.1", true);
    expect(useFreeAssemblyStore.getState().activePartId).toBe("motor.1");

    useFreeAssemblyStore.getState().choosePartOption("motor.1", "m3x10");
    useFreeAssemblyStore.getState().runPartOperation("motor.1");
    useFreeAssemblyStore.getState().runPartOperation("motor.1");
    expect(useFreeAssemblyStore.getState().assembly.parts["motor.1"].fastenersInstalled).toBe(true);
    expect(useFreeAssemblyStore.getState().assemblyFeedback).toMatchObject({ type: "error" });
    expect(useFreeAssemblyStore.getState().activePartId).toBe("motor.1");

    useFreeAssemblyStore.getState().runPartOperation("motor.1");
    useFreeAssemblyStore.getState().choosePartOption("motor.1", "m3x8");
    useFreeAssemblyStore.getState().runPartOperation("motor.1");
    useFreeAssemblyStore.getState().runPartOperation("motor.1");
    expect(useFreeAssemblyStore.getState().assembly.parts["motor.1"]).toMatchObject({ fastenersInstalled: true, screwLength: "m3x8" });
    expect(useFreeAssemblyStore.getState().assemblyFeedback).toMatchObject({ type: "success" });
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();
  });

  it("explains a motor dropped on another motor's mount and leaves it on the table", () => {
    const store = useFreeAssemblyStore.getState();
    store.dropPart("motor.0", { x: 3.1, z: -3.1 });
    expect(useFreeAssemblyStore.getState().assembly.parts["motor.0"].installed).toBe(false);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("Мотор 2");
  });

  it("fastens the stack only while both boards are docked and keeps wires when it is unfastened", () => {
    installStackBase();
    expect(useFreeAssemblyStore.getState().activePartId).toBe("stack.fc");
    useFreeAssemblyStore.getState().setStackLayerPosition("upper", [1, 0, 1]);
    secureStack();
    expect(useFreeAssemblyStore.getState().assembly.parts["stack.fc"].fastenersInstalled).toBe(false);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("Состыкуйте платы");

    useFreeAssemblyStore.getState().dockStackLayers();
    secureStack();
    expect(useFreeAssemblyStore.getState().assembly.parts["stack.fc"].fastenersInstalled).toBe(true);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();

    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("camera", true);
    const wire = getDroneWireDefinitions(getFlightStack("speedybee-f405-v4")).find((item) => item.id === "camera:2")!;
    store.selectWire(wire.id);
    store.selectWiringTarget(wire.target);
    store.solderSelectedWire();
    useFreeAssemblyStore.getState().runPartOperation("stack.fc");
    expect(useFreeAssemblyStore.getState().assembly.parts["stack.fc"].fastenersInstalled).toBe(false);
    expect(useFreeAssemblyStore.getState().assembly.solderedWires["camera:2"]).toBe(true);
  });

  it("returns a removed board to the stack position and clears all wiring", () => {
    installStackBase();
    useFreeAssemblyStore.getState().setStackLayerPosition("upper", [1, 0, 1]);
    useFreeAssemblyStore.getState().togglePartLock("stack.fc");
    useFreeAssemblyStore.getState().setPartInstalled("stack.fc", false);
    expect(useFreeAssemblyStore.getState().assembly.parts["stack.fc"].installed).toBe(false);
    expect(useFreeAssemblyStore.getState().assembly.parts["stack.esc"].installed).toBe(true);
    expect(useFreeAssemblyStore.getState().stackLayers.upper).toEqual([0, 0, 0]);
  });

  it("accepts a swapped XT60 contact silently and explains a forgotten heat-shrink", () => {
    installStackBase();
    const store = useFreeAssemblyStore.getState();
    store.solderXt60Lead("positive", "negative");
    expect(useFreeAssemblyStore.getState().assembly.xt60).toMatchObject({ connector: { positive: true, negative: false }, reversed: true });
    expect(useFreeAssemblyStore.getState().wiringFeedback?.type).toBe("success");
    expect(useFreeAssemblyStore.getState().mistakes).toHaveLength(0);
    store.solderXt60Lead("negative", "negative");
    expect(useFreeAssemblyStore.getState().assembly.xt60.connector.negative).toBe(false);
    store.solderXt60Lead("negative", "positive");
    useFreeAssemblyStore.getState().insulateXt60();
    expect(useFreeAssemblyStore.getState().assembly.xt60.insulated).toBe(false);
    expect(useFreeAssemblyStore.getState().wiringFeedback?.text).toContain("Термоусадка не надета");
    useFreeAssemblyStore.getState().desolderXt60();
    useFreeAssemblyStore.getState().fitXt60Heatshrink();
    useFreeAssemblyStore.getState().solderXt60Lead("positive", "positive");
    useFreeAssemblyStore.getState().solderXt60Lead("negative", "negative");
    useFreeAssemblyStore.getState().insulateXt60();
    expect(useFreeAssemblyStore.getState().assembly.xt60).toMatchObject({ insulated: true, reversed: false });
  });

  it("maps every wire to the board its pad is on", () => {
    for (const stack of FLIGHT_STACKS) {
      for (const wire of getDroneWireDefinitions(stack)) {
        expect(getWireBoard(wire.id)).toBe(wire.target.board === "esc" ? "stack.esc" : "stack.fc");
      }
    }
  });

  it("opens the top plate card for its screws and can hide the plate without removing it", () => {
    const store = useFreeAssemblyStore.getState();
    store.toggleTopPlateHidden();
    expect(useFreeAssemblyStore.getState().topPlateHidden).toBe(false);
    useFreeAssemblyStore.setState({ assembly: { ...store.assembly, parts: { ...store.assembly.parts, "frame.top": { installed: true, locked: true, fastenersInstalled: false } } } });
    useFreeAssemblyStore.getState().toggleTopPlateHidden();
    expect(useFreeAssemblyStore.getState().topPlateHidden).toBe(true);
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.top"].installed).toBe(true);
    useFreeAssemblyStore.getState().runPartOperation("frame.top");
    expect(useFreeAssemblyStore.getState().assembly.parts["frame.top"].fastenersInstalled).toBe(true);
  });

  it("hides bench clutter only while the wiring section has a docked stack", () => {
    installStackBase();
    secureStack();
    useFreeAssemblyStore.getState().setActiveSection("wiring");
    expect(selectSolderViewClear(useFreeAssemblyStore.getState())).toBe(false);
    useFreeAssemblyStore.getState().toggleSolderFocus();
    expect(selectSolderViewClear(useFreeAssemblyStore.getState())).toBe(true);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();
    useFreeAssemblyStore.getState().setActiveSection("parts");
    expect(useFreeAssemblyStore.getState().solderFocus).toBe(true);
    expect(selectSolderViewClear(useFreeAssemblyStore.getState())).toBe(false);
    useFreeAssemblyStore.getState().setActiveSection("wiring");
    expect(selectSolderViewClear(useFreeAssemblyStore.getState())).toBe(true);
    useFreeAssemblyStore.getState().toggleSolderFocus();
    expect(selectSolderViewClear(useFreeAssemblyStore.getState())).toBe(false);
  });

  it("keeps the selected wiring node when the clean soldering view hides the rest", () => {
    expect(solderViewKeepsNode("camera", "camera")).toBe(true);
    expect(solderViewKeepsNode("vtx", "camera")).toBe(false);
    expect(solderViewKeepsNode("receiver", "receiver")).toBe(true);
    expect(solderViewKeepsNode("capacitor", "capacitor")).toBe(true);
    expect(solderViewKeepsNode("battery", "xt60")).toBe(false);
    installStackBase();
    useFreeAssemblyStore.getState().setPartInstalled("camera", true);
    secureStack();
    useFreeAssemblyStore.getState().selectWire("camera:2");
    expect(useFreeAssemblyStore.getState().wiringPartId).toBe("camera");
    useFreeAssemblyStore.getState().setWiringPartId("vtx");
    expect(useFreeAssemblyStore.getState().wiringPartId).toBe("vtx");
    expect(useFreeAssemblyStore.getState().selectedWireId).toBeNull();
  });

  it("asks for the VTX antenna right after the transmitter is installed", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.bottom", true);
    store.setPartInstalled("vtx", true);
    expect(useFreeAssemblyStore.getState().activePartId).toBe("vtx");
    useFreeAssemblyStore.getState().runPartOperation("vtx");
    expect(useFreeAssemblyStore.getState().assembly.parts.vtx.antennaInstalled).toBe(true);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("Антенна прикручена");
  });

  it("drops a propeller on the motor under the pointer and explains a wrong spin direction", () => {
    const base = createFreeAssemblyState();
    useFreeAssemblyStore.setState({ assembly: { ...base, powerTested: true, parts: Object.fromEntries(Object.entries(base.parts).map(([id, part]) => [id, id.startsWith("propeller.") ? part : { ...part, installed: true }])) as typeof base.parts } });
    const store = useFreeAssemblyStore.getState();
    store.dropPart("propeller.0", { x: 3.1, z: -3.1 });
    expect(useFreeAssemblyStore.getState().assembly.parts["propeller.0"].installed).toBe(false);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).toContain("перевернётся");

    useFreeAssemblyStore.getState().dropPart("propeller.0", { x: -3.1, z: -3.1 });
    expect(useFreeAssemblyStore.getState().assembly.parts["propeller.0"]).toMatchObject({ installed: true, mountId: "motor.3" });
    expect(useFreeAssemblyStore.getState().activePartId).toBe("propeller.0");
    useFreeAssemblyStore.getState().runPartOperation("propeller.0");
    expect(useFreeAssemblyStore.getState().assembly.parts["propeller.0"].fastenersInstalled).toBe(true);
    expect(useFreeAssemblyStore.getState().activePartId).toBeNull();
  });

  it("ignores flight checks until the airframe is eligible", () => {
    const before = useFreeAssemblyStore.getState().assembly;
    useFreeAssemblyStore.getState().toggleFlightCheck("propellers");
    expect(useFreeAssemblyStore.getState().assembly).toBe(before);
    expect(Object.values(before.flightChecks).every((checked) => !checked)).toBe(true);
  });

  it("undoes a removal together with the wires it took away", () => {
    installStackBase();
    secureStack();
    useFreeAssemblyStore.getState().setPartInstalled("camera", true);
    const wire = getDroneWireDefinitions(getFlightStack("speedybee-f405-v4")).find((item) => item.id === "camera:2")!;
    useFreeAssemblyStore.getState().selectWire("camera:2");
    useFreeAssemblyStore.getState().selectWiringTarget(wire.target);
    useFreeAssemblyStore.getState().solderSelectedWire();
    useFreeAssemblyStore.getState().togglePartLock("camera");
    useFreeAssemblyStore.getState().setPartInstalled("camera", false);
    expect(useFreeAssemblyStore.getState().assembly.solderedWires["camera:2"]).toBe(false);

    useFreeAssemblyStore.getState().undo();
    useFreeAssemblyStore.getState().undo();
    expect(useFreeAssemblyStore.getState().assembly.parts.camera).toMatchObject({ installed: true, locked: true });
    expect(useFreeAssemblyStore.getState().assembly.solderedWires["camera:2"]).toBe(true);
  });

  it("never brings the power back on with an undo", () => {
    const base = createFreeAssemblyState();
    useFreeAssemblyStore.setState({ history: [{ assembly: { ...base, poweredOn: true }, stackLayers: useFreeAssemblyStore.getState().stackLayers }] });
    useFreeAssemblyStore.getState().undo();
    expect(useFreeAssemblyStore.getState().assembly.poweredOn).toBe(false);
    expect(useFreeAssemblyStore.getState().history).toHaveLength(0);
  });

  it("records a stack layer drag as one undo step", () => {
    installStackBase();
    const steps = useFreeAssemblyStore.getState().history.length;
    const store = useFreeAssemblyStore.getState();
    store.beginHistoryGroup();
    store.setStackLayerPosition("upper", [0.5, 0, 0.5]);
    store.setStackLayerPosition("upper", [1, 0, 1]);
    store.endHistoryGroup();
    expect(useFreeAssemblyStore.getState().history).toHaveLength(steps + 1);
    useFreeAssemblyStore.getState().undo();
    expect(useFreeAssemblyStore.getState().stackLayers.upper).toEqual([0, 0, 0]);
  });

  it("closes a stuck history group instead of blocking undo forever", () => {
    installStackBase();
    const store = useFreeAssemblyStore.getState();
    store.beginHistoryGroup();
    store.setStackLayerPosition("upper", [1, 0, 1]);
    expect(useFreeAssemblyStore.getState().historyGroup).not.toBeNull();
    useFreeAssemblyStore.getState().undo();
    expect(useFreeAssemblyStore.getState().historyGroup).toBeNull();
    expect(useFreeAssemblyStore.getState().stackLayers.upper).toEqual([0, 0, 0]);
  });

  it("starts the history over with a new assembly or another stack", () => {
    useFreeAssemblyStore.getState().setPartInstalled("frame.bottom", true);
    expect(useFreeAssemblyStore.getState().history.length).toBeGreaterThan(0);
    useStackStore.getState().selectStack("tmotor-f7-se");
    expect(useFreeAssemblyStore.getState().history).toHaveLength(0);
    useFreeAssemblyStore.getState().setPartInstalled("frame.standoffs", true);
    useFreeAssemblyStore.getState().startAssembly();
    expect(useFreeAssemblyStore.getState().history).toHaveLength(0);
  });

  it("does not record selection changes as undo steps", () => {
    useFreeAssemblyStore.getState().selectPart("frame.bottom");
    useFreeAssemblyStore.getState().setActiveSection("wiring");
    useFreeAssemblyStore.getState().hoverPart("motor.0");
    expect(useFreeAssemblyStore.getState().history).toHaveLength(0);
  });

  it("logs a refused action once, and keeps it after an undo", () => {
    const store = useFreeAssemblyStore.getState();
    store.setPartInstalled("frame.top", true);
    store.setPartInstalled("frame.top", true);
    expect(useFreeAssemblyStore.getState().mistakes).toEqual([expect.objectContaining({ type: "order", subject: "Верхняя пластина", problem: expect.any(String), consequence: expect.any(String), fix: expect.any(String) })]);
    useFreeAssemblyStore.getState().setPartInstalled("frame.bottom", true);
    useFreeAssemblyStore.getState().undo();
    expect(useFreeAssemblyStore.getState().mistakes).toHaveLength(1);
  });

  it("does not log a refusal that is not a mistake", () => {
    installStackBase();
    useFreeAssemblyStore.getState().setPartInstalled("camera", true);
    secureStack();
    useFreeAssemblyStore.getState().selectWire("camera:2");
    useFreeAssemblyStore.getState().solderSelectedWire();
    expect(useFreeAssemblyStore.getState().mistakes).toHaveLength(0);
  });

  it("logs too long motor screws once they are fastened", () => {
    useFreeAssemblyStore.getState().setPartInstalled("frame.bottom", true);
    installArm("frame.arm.0");
    installMotor("motor.0");
    const store = useFreeAssemblyStore.getState();
    store.choosePartOption("motor.0", "m3x10");
    store.runPartOperation("motor.0");
    useFreeAssemblyStore.getState().runPartOperation("motor.0");
    expect(useFreeAssemblyStore.getState().mistakes.map((entry) => entry.type)).toContain("screw-length");
  });

  it("gives the exam text without the remedy", () => {
    useFreeAssemblyStore.getState().setMode("exam");
    useFreeAssemblyStore.getState().startAssembly();
    useFreeAssemblyStore.getState().setPartInstalled("frame.top", true);
    expect(useFreeAssemblyStore.getState().assemblyFeedback?.text).not.toContain("Сначала установите");
  });

  it("fixes the mode once the assembly has started", () => {
    useFreeAssemblyStore.getState().startAssembly();
    useFreeAssemblyStore.getState().setMode("exam");
    expect(useFreeAssemblyStore.getState().mode).toBe("training");
  });

  it("starts the clock with the first change and does not run it while the page is hidden", () => {
    expect(useFreeAssemblyStore.getState().timer.started).toBe(false);
    useFreeAssemblyStore.getState().setPartInstalled("frame.bottom", true);
    expect(useFreeAssemblyStore.getState().timer.started).toBe(true);
    useFreeAssemblyStore.getState().pauseTimer();
    expect(useFreeAssemblyStore.getState().timer.runningSince).toBeNull();
    useFreeAssemblyStore.getState().resumeTimer();
    expect(useFreeAssemblyStore.getState().timer.runningSince).not.toBeNull();
  });

  it("resumes the finished clock when the build changes and reopens its summary", () => {
    useFreeAssemblyStore.setState({
      assembly: createFlightReadyAssembly(),
      timer: { elapsedMs: 5000, runningSince: null, started: true, finished: true },
      summaryDismissed: false,
    });

    useFreeAssemblyStore.getState().toggleFlightCheck("area");
    expect(useFreeAssemblyStore.getState().assembly.flightChecks.area).toBe(false);
    expect(useFreeAssemblyStore.getState().timer.finished).toBe(false);
    expect(useFreeAssemblyStore.getState().timer.runningSince).not.toBeNull();

    useFreeAssemblyStore.getState().toggleFlightCheck("area");
    expect(useFreeAssemblyStore.getState().timer.finished).toBe(true);
    expect(useFreeAssemblyStore.getState().timer.elapsedMs).toBeGreaterThanOrEqual(5000);
    useFreeAssemblyStore.getState().dismissSummary();
    expect(useFreeAssemblyStore.getState().summaryDismissed).toBe(true);
    useFreeAssemblyStore.getState().reopenSummary();
    expect(useFreeAssemblyStore.getState().summaryDismissed).toBe(false);
  });

  it("keeps the completed attempt for comparison after reset and a new build", () => {
    const mistakes = [{ type: "order" as const, subject: "Верхняя пластина", atMs: 1000, problem: "Рано.", consequence: "Разборка.", fix: "Завершите монтаж." }];
    useFreeAssemblyStore.setState({
      assembly: createFlightReadyAssembly(),
      mistakes,
      lastAttempt: null,
      timer: { elapsedMs: 5000, runningSince: null, started: true, finished: true },
    });

    useFreeAssemblyStore.getState().reset();
    expect(useFreeAssemblyStore.getState().lastAttempt).toMatchObject({ elapsedMs: 5000, mode: "training", mistakes });
    useFreeAssemblyStore.getState().startAssembly();
    expect(useFreeAssemblyStore.getState().lastAttempt?.elapsedMs).toBe(5000);
    expect(useFreeAssemblyStore.getState().mistakes).toEqual([]);
    expect(useFreeAssemblyStore.getState().timer.finished).toBe(false);
  });

  it("clears the journal and the clock for a new assembly", () => {
    useFreeAssemblyStore.getState().setPartInstalled("frame.top", true);
    useFreeAssemblyStore.getState().startAssembly();
    expect(useFreeAssemblyStore.getState().mistakes).toHaveLength(0);
    expect(useFreeAssemblyStore.getState().timer.started).toBe(false);
  });
});
