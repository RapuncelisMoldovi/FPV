import { describe, expect, it } from "vitest";
import {
  applyMotorThreadlocker,
  areMotorsSecured,
  canPowerDrone,
  completeDroneCheck,
  confirmMotorDirection,
  createFreeAssemblyState,
  createPowerLeadState,
  desolderXt60,
  DRONE_PART_IDS,
  DRONE_PART_LAYOUT,
  DRONE_WIRE_IDS,
  fitXt60Heatshrink,
  FLIGHT_CHECK_IDS,
  FRAME_ARM_IDS,
  getArmFastenerBlockReason,
  getDronePartBlockReason,
  getMotorMountBlockReason,
  getPartOperation,
  getPowerLeadBlockReason,
  getHarnessBlockReason,
  getHarnessRouteBlockReason,
  getHarnessTieBlockReason,
  getStackLayerMoveBlockReason,
  getWireSolderBlockReason,
  getXt60LeadBlockReason,
  getHarnessWireIds,
  getTopPlateFastenerBlockReason,
  getWireBoard,
  hasAssemblyProgress,
  HARNESS_IDS,
  HARNESS_ROUTES,
  HARNESS_SNAP_RADIUS,
  getHarnessHandleHome,
  insulateCapacitor,
  insulateXt60,
  getWrongMountDropReason,
  getDronePartRemovalBlockReason,
  getMissingDroneParts,
  isDroneFlightReady,
  isFrameArmId,
  arePropellersSecured,
  isMotorPartId,
  isPropellerPartId,
  PROPELLER_PART_IDS,
  resolvePropellerDrop,
  setPropellerNut,
  getInstalledTarget,
  getMotorFastenerBlockReason,
  getMotorDirectionConfirmationBlockReason,
  getMotorSpin,
  isMotorWindingTouched,
  MOTOR_PART_IDS,
  MOTOR_SPIN,
  POLARITIES,
  isStackInstalled,
  isStackSecured,
  resolveDronePartDrop,
  isFrameClosed,
  isWireRouted,
  resolveHarnessDrop,
  rotateDronePart,
  setAntennaInstalled,
  setArmFasteners,
  setBatteryStrapped,
  tuckBalanceLead,
  getPowerSafetyBlockReason,
  getBuildStages,
  getCurrentBuildStage,
  getPartInstallOptions,
  getPartStatus,
  getRecommendedAction,
  getRecommendedStep,
  setDronePartInstalled,
  setDronePartLocked,
  setHarnessRoute,
  setHarnessTied,
  setTopPlateFasteners,
  type HarnessId,
  setMotorFasteners,
  setMotorScrewLength,
  setStackFasteners,
  solderDroneWire,
  solderXt60Lead,
  toggleDroneFlightCheck,
  toggleDronePart,
  toggleDronePower,
  applyProbe,
  describeCurrentReading,
  describeResistanceReading,
  describeVoltageReading,
  getMultimeterBlockReason,
  getNominalBatteryVoltage,
  getPowerFault,
  getPowerOnOutcome,
  getProbeBlockReason,
  getXt60LeadContact,
  readProbe,
  readProbeContinuity,
  readProbeCurrent,
  readProbeResistance,
  readProbeVoltage,
  reverseMotorDirectionInEsc,
  setCurrentLimiter,
  startMotorTest,
  stopMotorTest,
  swapMotorPhaseWires,
} from "./free-assembly.js";
import { describeBlockReason, type BlockReason } from "./mistakes.js";

const text = (reason: BlockReason | null) => (reason ? describeBlockReason(reason) : null);
const goodRoute = (id: HarnessId) => HARNESS_ROUTES[id].find((route) => route.defect === null)!.id;

function tieHarness(state: ReturnType<typeof createFreeAssemblyState>, id: HarnessId) {
  return setHarnessTied(setHarnessRoute(state, id, goodRoute(id)), id, true);
}

function withAllWires(state: ReturnType<typeof createFreeAssemblyState>) {
  let next = DRONE_WIRE_IDS.reduce((acc, id) => solderDroneWire(acc, id), state);
  if (!next.xt60.insulated) {
    next = fitXt60Heatshrink(next);
    for (const lead of POLARITIES) next = solderXt60Lead(next, lead, lead);
    next = insulateXt60(next);
  }
  next = insulateCapacitor(next);
  return HARNESS_IDS.reduce(tieHarness, next);
}

type AssemblyState = ReturnType<typeof createFreeAssemblyState>;
type PartId = Parameters<typeof setDronePartInstalled>[1];

/** Installs a part the way a user would: arms are turned the right way round and fastened. */
function installPart(state: AssemblyState, id: PartId) {
  if (id === "vtx") return setAntennaInstalled(setDronePartInstalled(state, id, true), true);
  if (!isFrameArmId(id) && !isMotorPartId(id) && id !== "stack.fc") return setDronePartInstalled(state, id, true);
  const aligned = state.parts[id].orientation === 0 ? state : rotateDronePart(state, id);
  const installed = setDronePartInstalled(aligned, id, true);
  if (id === "stack.fc") return installed;
  if (isFrameArmId(id)) return setArmFasteners(installed, id, true);
  return setMotorFasteners(applyMotorThreadlocker(setMotorScrewLength(installed, id, "m3x8"), id), id, true);
}

function removePart(state: ReturnType<typeof createFreeAssemblyState>, id: Parameters<typeof setDronePartInstalled>[1]) {
  return setDronePartInstalled(setDronePartLocked(state, id, false), id, false);
}

function withPropellers(state: ReturnType<typeof createFreeAssemblyState>) {
  return PROPELLER_PART_IDS.reduce((next, id) => setPropellerNut(setDronePartInstalled(next, id, true), id, true), state);
}

function checkAllMotors(state: AssemblyState) {
  let next = state.poweredOn ? state : toggleDronePower(state);
  for (const id of MOTOR_PART_IDS) {
    next = startMotorTest(next, id);
    next = confirmMotorDirection(next, id, getMotorSpin(next, id));
    if (getMotorSpin(next, id) !== MOTOR_SPIN[id]) {
      next = reverseMotorDirectionInEsc(next, id);
      next = startMotorTest(next, id);
      next = confirmMotorDirection(next, id, getMotorSpin(next, id));
    }
  }
  return next;
}

/** Powers the drone, checks the motor spin and disconnects the battery again. */
function benchTest(state: ReturnType<typeof createFreeAssemblyState>) {
  return toggleDronePower(checkAllMotors(state));
}

function withAllParts(state = createFreeAssemblyState()) {
  const internal = DRONE_PART_IDS.filter((id) => id !== "frame.top" && id !== "battery" && !isPropellerPartId(id)).reduce(installPart, state);
  const secured = setStackFasteners(internal, true);
  const closed = setTopPlateFasteners(setDronePartInstalled(withAllWires(secured), "frame.top", true), true);
  return tuckBalanceLead(setBatteryStrapped(setDronePartInstalled(closed, "battery", true), true));
}

describe("free drone assembly", () => {
  it("states the problem, the consequence and the remedy of every refusal", () => {
    const powered = toggleDronePower(completeDroneCheck(completeDroneCheck(withAllParts(), "polarity"), "continuity"));
    const states = [createFreeAssemblyState(), installPart(createFreeAssemblyState(), "frame.bottom"), withAllParts(), powered];
    for (const state of states) {
      for (const id of DRONE_PART_IDS) {
        for (const reason of [getDronePartBlockReason(state, id), getDronePartRemovalBlockReason(state, id), getPartOperation(state, id).blockReason]) {
          if (!reason) continue;
          expect(reason.problem, id).not.toBe("");
          expect(reason.consequence, id).not.toBe("");
          expect(reason.fix, id).not.toBe("");
          expect(describeBlockReason(reason, "exam")).not.toContain(reason.fix);
        }
      }
    }
  });

  it("reports progress once any part is on the drone", () => {
    const empty = createFreeAssemblyState();
    expect(hasAssemblyProgress(empty)).toBe(false);
    expect(hasAssemblyProgress(setDronePartInstalled(empty, "frame.bottom", true))).toBe(true);
  });

  it("enforces only physical prerequisites while allowing independent subassemblies", () => {
    let state = createFreeAssemblyState();
    state = toggleDronePart(state, "vtx");
    state = toggleDronePart(state, "motor.0");
    expect(state.parts.vtx.installed).toBe(false);
    expect(state.parts["motor.0"].installed).toBe(false);
    state = toggleDronePart(state, "frame.bottom");
    state = toggleDronePart(state, "vtx");
    state = toggleDronePart(state, "frame.arm.0");
    state = setArmFasteners(state, "frame.arm.0", true);
    state = toggleDronePart(rotateDronePart(state, "motor.0"), "motor.0");
    expect(state.parts.vtx.installed).toBe(true);
    expect(state.parts["frame.bottom"].installed).toBe(true);
    expect(state.parts["motor.0"].installed).toBe(true);
  });

  it("snaps every part only inside its own target radius", () => {
    for (const id of DRONE_PART_IDS) {
      const { target, snapRadius, table } = DRONE_PART_LAYOUT[id];
      expect(resolveDronePartDrop(id, { x: target[0], z: target[2] })).toBe(true);
      expect(resolveDronePartDrop(id, { x: target[0] + snapRadius * 0.75, z: target[2] })).toBe(true);
      expect(resolveDronePartDrop(id, { x: target[0] + snapRadius * 1.5, z: target[2] })).toBe(false);
      expect(resolveDronePartDrop(id, { x: table[0], z: table[2] })).toBe(false);
    }
  });

  it("uses explicit drag results without resetting checks on a no-op drop", () => {
    let state = withAllWires(withAllParts());
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    const unchanged = setDronePartInstalled(state, "camera", true);
    expect(unchanged).toBe(state);
    const removed = removePart(state, "camera");
    expect(removed.parts.camera.installed).toBe(false);
    expect(removed.solderedWires["camera:2"]).toBe(false);
    expect(removed.polarityChecked).toBe(false);
    expect(removed.continuityChecked).toBe(false);
  });

  it("does not power on with missing parts", () => {
    let state = withAllParts();
    state = removePart(state, "receiver");
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(getMissingDroneParts(state)).toEqual(["receiver", ...PROPELLER_PART_IDS]);
    expect(toggleDronePower(state).poweredOn).toBe(false);
  });

  it("requires both electrical checks after all manual wire connections", () => {
    let state = withAllParts();
    state = completeDroneCheck(state, "polarity");
    expect(canPowerDrone(state)).toBe(false);
    state = completeDroneCheck(state, "continuity");
    expect(canPowerDrone(state)).toBe(true);
    expect(toggleDronePower(state).poweredOn).toBe(true);
  });

  it("does not run electrical checks while any wire is disconnected", () => {
    let state = withAllParts();
    state = {
      ...state,
      solderedWires: { ...state.solderedWires, "camera:2": false },
    };
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(state.polarityChecked).toBe(false);
    expect(state.continuityChecked).toBe(false);
    expect(canPowerDrone(state)).toBe(false);
  });

  it("clears only removed part wiring and clears everything with the unmounted stack", () => {
    let state = withAllParts();
    state = removePart(state, "camera");
    expect(state.solderedWires["camera:0"]).toBe(false);
    expect(state.solderedWires["camera:2"]).toBe(false);
    expect(isWireRouted(state, "camera:2")).toBe(false);
    expect(state.harnesses.camera).toEqual({ routeId: null, tied: false });
    expect(state.solderedWires["vtx:0"]).toBe(true);
    state = setDronePartInstalled(state, "camera", true);
    state = withAllWires(state);
    state = setStackFasteners(state, false);
    state = removePart(state, "stack.fc");
    expect(DRONE_WIRE_IDS.filter((id) => getWireBoard(id) === "stack.fc").every((id) => !state.solderedWires[id])).toBe(true);
    expect(DRONE_WIRE_IDS.filter((id) => getWireBoard(id) === "stack.esc").every((id) => state.solderedWires[id])).toBe(true);
    expect(state.capacitorInsulated).toBe(true);
    state = removePart(state, "stack.esc");
    expect(state.capacitorInsulated).toBe(false);
    expect(DRONE_WIRE_IDS.every((id) => !state.solderedWires[id])).toBe(true);
    expect(DRONE_WIRE_IDS.every((id) => !isWireRouted(state, id))).toBe(true);
  });

  it("requires only a secured stack before soldering and routing", () => {
    let state = createFreeAssemblyState();
    state = setDronePartInstalled(state, "frame.bottom", true);
    state = setDronePartInstalled(state, "frame.standoffs", true);
    state = setDronePartInstalled(state, "frame.sides", true);
    state = (["stack.hardware", "stack.esc", "stack.fc"] as const).reduce(installPart, state);
    state = setDronePartInstalled(state, "camera", true);
    expect(solderDroneWire(state, "camera:2")).toBe(state);
    expect(setHarnessRoute(state, "camera", "short")).toBe(state);
    state = setStackFasteners(state, true);
    state = solderDroneWire(state, "camera:2");
    expect(state.solderedWires["camera:2"]).toBe(true);
    expect(text(getHarnessBlockReason(state, "camera"))).toContain("осталось: 2");
  });

  it("keeps the frame open and battery off until every soldered wire is routed", () => {
    const internal = DRONE_PART_IDS.filter((id) => id !== "frame.top" && id !== "battery" && !isPropellerPartId(id)).reduce(installPart, createFreeAssemblyState());
    let state = setStackFasteners(internal, true);
    state = withAllWires(state);
    state = setHarnessTied(state, "camera", false);
    expect(setDronePartInstalled(state, "frame.top", true).parts["frame.top"].installed).toBe(false);
    expect(setDronePartInstalled(state, "battery", true).parts.battery.installed).toBe(false);
    state = setHarnessTied(state, "camera", true);
    state = setDronePartInstalled(state, "frame.top", true);
    expect(setDronePartInstalled(state, "battery", true).parts.battery.installed).toBe(false);
    state = setTopPlateFasteners(state, true);
    expect(state.parts["frame.top"].installed).toBe(true);
    expect(setDronePartInstalled(state, "battery", true).parts.battery.installed).toBe(true);
  });

  it("allows propellers only after a power test with the battery disconnected", () => {
    let state = withAllParts();
    expect(setDronePartInstalled(state, "propeller.0", true).parts["propeller.0"].installed).toBe(false);
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    state = toggleDronePower(state);
    expect(state.powerTested).toBe(false);
    expect(confirmMotorDirection(withAllParts(), "motor.0", "cw")).toEqual(withAllParts());
    state = startMotorTest(state, "motor.0");
    state = confirmMotorDirection(state, "motor.0", "cw");
    expect(state.powerTested).toBe(false);
    expect(setDronePartInstalled(state, "propeller.0", true).parts["propeller.0"].installed).toBe(false);
    state = checkAllMotors(state);
    expect(state.powerTested).toBe(true);
    state = toggleDronePower(state);
    state = setDronePartInstalled(state, "propeller.0", true);
    expect(state.parts["propeller.0"].installed).toBe(true);
    expect(state.powerTested).toBe(true);
    expect(canPowerDrone(state)).toBe(false);
    expect(toggleDronePower(state).poweredOn).toBe(false);
  });

  it("requires and resets every flight check after propeller installation", () => {
    let state = withAllParts();
    expect(toggleDroneFlightCheck(state, "propellers")).toBe(state);
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    state = benchTest(state);
    state = withPropellers(state);
    expect(isDroneFlightReady(state)).toBe(false);

    for (const id of FLIGHT_CHECK_IDS) state = toggleDroneFlightCheck(state, id);
    expect(FLIGHT_CHECK_IDS.every((id) => state.flightChecks[id])).toBe(true);
    expect(isDroneFlightReady(state)).toBe(true);

    state = toggleDroneFlightCheck(state, "area");
    expect(isDroneFlightReady(state)).toBe(false);
    state = toggleDroneFlightCheck(state, "area");
    expect(isDroneFlightReady(state)).toBe(true);
    state = removePart(setPropellerNut(state, "propeller.2", false), "propeller.2");
    expect(FLIGHT_CHECK_IDS.every((id) => !state.flightChecks[id])).toBe(true);
    expect(isDroneFlightReady(state)).toBe(false);
  });

  it("enforces mounting order and prevents removal of a secured stack", () => {
    let state = withAllParts();
    expect(isStackSecured(state)).toBe(true);
    expect(removePart(state, "stack.fc").parts["stack.fc"].installed).toBe(true);
    expect(removePart(state, "stack.hardware").parts["stack.hardware"].installed).toBe(true);
    state = setStackFasteners(state, false);
    expect(isStackSecured(state)).toBe(false);
    expect(state.solderedWires["camera:2"]).toBe(true);
    state = removePart(state, "stack.hardware");
    expect(isStackInstalled(state)).toBe(false);
    expect(state.parts["stack.esc"].installed).toBe(false);
    expect(DRONE_WIRE_IDS.every((id) => !state.solderedWires[id])).toBe(true);
  });

  it("blocks dismantling while powered and invalidates checks after a later assembly change", () => {
    let state = withAllParts();
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    state = toggleDronePower(state);
    expect(removePart(state, "camera").parts.camera.installed).toBe(true);
    state = toggleDronePower(state);
    state = removePart(state, "camera");
    expect(state.poweredOn).toBe(false);
    expect(state.powerTested).toBe(false);
    expect(state.polarityChecked).toBe(false);
    expect(state.continuityChecked).toBe(false);
  });

  it("locks a part on installation and refuses removal until it is unlocked", () => {
    let state = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
    expect(state.parts["frame.bottom"]).toEqual({ installed: true, locked: true });
    expect(setDronePartInstalled(state, "frame.bottom", false)).toBe(state);
    expect(text(getDronePartRemovalBlockReason(state, "frame.bottom"))).toContain("разблокируйте");
    expect(setDronePartLocked(state, "motor.0", true)).toBe(state);
    state = setDronePartInstalled(state, "frame.arm.0", true);
    state = removePart(state, "frame.bottom");
    expect(state.parts["frame.bottom"]).toEqual({ installed: false, locked: false });
    expect(state.parts["frame.arm.0"]).toMatchObject({ installed: false, locked: false });
  });

  it("starts with two arms turned the wrong way and accepts them only after rotation", () => {
    let state = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
    expect(FRAME_ARM_IDS.map((id) => state.parts[id].orientation)).toEqual([0, 180, 180, 0]);
    expect(setDronePartInstalled(state, "frame.arm.1", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "frame.arm.1"))).toContain("развёрнут");
    expect(getPartOperation(state, "frame.arm.1")).toMatchObject({ action: { kind: "rotate" }, pending: true });
    state = rotateDronePart(state, "frame.arm.1");
    expect(getPartOperation(state, "frame.arm.1")).toMatchObject({ pending: false, blockReason: null });
    state = setDronePartInstalled(state, "frame.arm.1", true);
    expect(state.parts["frame.arm.1"].installed).toBe(true);
    expect(rotateDronePart(state, "frame.arm.1")).toBe(state);
    expect(rotateDronePart(state, "frame.bottom")).toBe(state);
  });

  it("checks the bottom plate before the arm orientation", () => {
    const state = createFreeAssemblyState();
    expect(text(getDronePartBlockReason(state, "frame.arm.1"))).toContain("Нижняя пластина");
  });

  it("requires the arm screw set before its motor and keeps it under an installed motor", () => {
    let state = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
    expect(setArmFasteners(state, "frame.arm.0", true)).toBe(state);
    state = setDronePartInstalled(state, "frame.arm.0", true);
    expect(getPartOperation(state, "frame.arm.0")).toMatchObject({ action: { kind: "fasten" }, pending: true });
    expect(setDronePartInstalled(state, "motor.0", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "motor.0"))).toContain("закрепите");
    state = setArmFasteners(state, "frame.arm.0", true);
    expect(getPartOperation(state, "frame.arm.0")).toMatchObject({ action: { kind: "unfasten" }, pending: false });
    state = setDronePartInstalled(rotateDronePart(state, "motor.0"), "motor.0", true);
    expect(state.parts["motor.0"].installed).toBe(true);
    expect(setArmFasteners(state, "frame.arm.0", false)).toBe(state);
    expect(text(getArmFastenerBlockReason(state, "frame.arm.0", false))).toContain("Мотор 1");
    state = setArmFasteners(removePart(state, "motor.0"), "frame.arm.0", false);
    expect(state.parts["frame.arm.0"].fastenersInstalled).toBe(false);
  });

  it("keeps fastened arms on the frame until their screws are removed", () => {
    let state = installPart(setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true), "frame.arm.0");
    expect(removePart(state, "frame.arm.0").parts["frame.arm.0"].installed).toBe(true);
    expect(removePart(state, "frame.bottom").parts["frame.bottom"].installed).toBe(true);
    state = setArmFasteners(state, "frame.arm.0", false);
    state = removePart(state, "frame.bottom");
    expect(state.parts["frame.bottom"].installed).toBe(false);
    expect(state.parts["frame.arm.0"]).toEqual({ installed: false, locked: false, orientation: 0, fastenersInstalled: false });
  });

  it("invalidates electrical checks when an arm screw set changes", () => {
    let state = withAllParts();
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    state = removePart(setMotorFasteners(state, "motor.3", false), "motor.3");
    state = setArmFasteners(state, "frame.arm.3", false);
    expect(state.polarityChecked).toBe(false);
    expect(state.parts["frame.arm.3"].fastenersInstalled).toBe(false);
  });

  it("mounts the camera only in the side plates, which need the standoffs", () => {
    let state = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
    expect(text(getDronePartBlockReason(state, "frame.sides"))).toContain("Стойки рамы");
    expect(text(getDronePartBlockReason(state, "camera"))).toContain("Боковины");
    state = setDronePartInstalled(state, "frame.standoffs", true);
    state = setDronePartInstalled(state, "frame.sides", true);
    state = setDronePartInstalled(state, "camera", true);
    expect(state.parts.camera.installed).toBe(true);
    state = removePart(state, "frame.sides");
    expect(state.parts.camera.installed).toBe(false);
  });

  it("accepts a motor only with its wires pointing to the frame centre", () => {
    let state = installPart(setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true), "frame.arm.0");
    expect(MOTOR_PART_IDS.map((id) => state.parts[id].orientation)).toEqual([180, 0, 0, 180]);
    expect(setDronePartInstalled(state, "motor.0", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "motor.0"))).toContain("проводами наружу");
    expect(getPartOperation(state, "motor.0")).toMatchObject({ action: { kind: "rotate" }, pending: true });
    state = setDronePartInstalled(rotateDronePart(state, "motor.0"), "motor.0", true);
    expect(state.parts["motor.0"].installed).toBe(true);
  });

  it("walks a motor mount through screw choice, threadlocker and the screw set", () => {
    let state = installPart(setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true), "frame.arm.1");
    expect(setMotorScrewLength(state, "motor.1", "m3x8")).toBe(state);
    state = setDronePartInstalled(state, "motor.1", true);
    expect(getPartOperation(state, "motor.1")).toMatchObject({ action: null, pending: true, choice: { selected: null } });
    expect(applyMotorThreadlocker(state, "motor.1")).toBe(state);
    expect(setMotorFasteners(state, "motor.1", true)).toBe(state);
    state = setMotorScrewLength(state, "motor.1", "m3x8");
    expect(getPartOperation(state, "motor.1")).toMatchObject({ action: { kind: "threadlock" }, choice: { selected: "m3x8" } });
    expect(setMotorFasteners(state, "motor.1", true)).toBe(state);
    state = applyMotorThreadlocker(state, "motor.1");
    expect(getPartOperation(state, "motor.1")).toMatchObject({ action: { kind: "fasten" }, pending: true });
    state = setMotorFasteners(state, "motor.1", true);
    expect(getPartOperation(state, "motor.1")).toMatchObject({ action: { kind: "unfasten" }, pending: false, blockReason: null });
    expect(getPartOperation(state, "motor.1").choice).toBeUndefined();
    expect(setMotorScrewLength(state, "motor.1", "m3x10")).toBe(state);
    expect(removePart(state, "motor.1").parts["motor.1"].installed).toBe(true);
    state = setMotorFasteners(state, "motor.1", false);
    expect(state.parts["motor.1"]).toMatchObject({ fastenersInstalled: false, threadlockerApplied: false, screwLength: "m3x8" });
    expect(removePart(state, "motor.1").parts["motor.1"].installed).toBe(false);
  });

  it("lets too long screws in but flags the winding and blocks the build until they are replaced", () => {
    let state = withAllParts();
    state = removePart(setTopPlateFasteners(removePart(setBatteryStrapped(state, false), "battery"), false), "frame.top");
    state = setMotorFasteners(state, "motor.2", false);
    expect(text(getMotorMountBlockReason(state))).toContain("Мотор 3");
    expect(text(getDronePartBlockReason(state, "frame.top"))).toContain("Закрепите моторы");
    state = setMotorFasteners(applyMotorThreadlocker(setMotorScrewLength(state, "motor.2", "m3x10"), "motor.2"), "motor.2", true);
    expect(isMotorWindingTouched(state, "motor.2")).toBe(true);
    expect(areMotorsSecured(state)).toBe(false);
    expect(getPartOperation(state, "motor.2")).toMatchObject({ action: { kind: "unfasten" }, pending: true });
    expect(text(getPartOperation(state, "motor.2").blockReason)).toContain("обмотку");
    expect(setDronePartInstalled(state, "frame.top", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "frame.top"))).toContain("M3×10");
    state = setMotorFasteners(state, "motor.2", false);
    state = setMotorFasteners(applyMotorThreadlocker(setMotorScrewLength(state, "motor.2", "m3x8"), "motor.2"), "motor.2", true);
    expect(isMotorWindingTouched(state, "motor.2")).toBe(false);
    expect(setDronePartInstalled(state, "frame.top", true).parts["frame.top"].installed).toBe(true);
  });

  it("refuses power while a motor mount is open on a closed frame", () => {
    let state = setMotorFasteners(withAllParts(), "motor.0", false);
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(state.polarityChecked).toBe(false);
    expect(canPowerDrone(state)).toBe(false);
  });

  it("reports a motor dropped on another motor's mount", () => {
    const state = createFreeAssemblyState();
    const [x, , z] = DRONE_PART_LAYOUT["motor.1"].target;
    expect(text(getWrongMountDropReason(state, "motor.0", { x, z }))).toContain("Луч 1");
    expect(text(getWrongMountDropReason(state, "motor.0", { x, z }))).toContain("Мотор 2");
    expect(text(getWrongMountDropReason(state, "motor.1", { x, z }))).toBeNull();
    expect(text(getWrongMountDropReason(state, "motor.0", { x: 0, z: 0 }))).toBeNull();
    expect(text(getWrongMountDropReason(state, "camera", { x, z }))).toBeNull();
  });

  it("builds the stack bottom-up: dampers, ESC, then the FC with its arrow forward", () => {
    let state = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
    expect(text(getDronePartBlockReason(state, "stack.esc"))).toContain("Демпферы");
    state = setDronePartInstalled(state, "stack.hardware", true);
    expect(text(getDronePartBlockReason(state, "stack.fc"))).toContain("Плата ESC");
    state = setDronePartInstalled(state, "stack.esc", true);
    expect(setDronePartInstalled(state, "stack.fc", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "stack.fc"))).toContain("стрелка");
    expect(getPartOperation(state, "stack.fc")).toMatchObject({ action: { kind: "rotate" }, pending: true });
    state = setDronePartInstalled(rotateDronePart(state, "stack.fc"), "stack.fc", true);
    expect(isStackInstalled(state)).toBe(true);
    expect(isStackSecured(state)).toBe(false);
  });

  it("lists the stack mounting checks and fastens only docked boards", () => {
    let state = (["frame.bottom", "stack.hardware", "stack.esc", "stack.fc"] as const).reduce(installPart, createFreeAssemblyState());
    const separated = getPartOperation(state, "stack.fc", { stackDocked: false });
    expect(separated.checks?.map((check) => check.passed)).toEqual([true, false, true, false]);
    expect(text(separated.blockReason)).toContain("Состыкуйте");
    expect(setStackFasteners(state, true, { stackDocked: false })).toBe(state);
    state = setStackFasteners(state, true);
    expect(getPartOperation(state, "stack.fc")).toMatchObject({ action: { kind: "unfasten" }, pending: false });
    expect(getPartOperation(state, "stack.fc").checks?.every((check) => check.passed)).toBe(true);
  });

  function withSecuredStack() {
    const parts = ["frame.bottom", "stack.hardware", "stack.esc", "stack.fc", "capacitor"] as const;
    return setStackFasteners(parts.reduce(installPart, createFreeAssemblyState()), true);
  }

  it("needs heat-shrink on the battery wires before they are soldered into the XT60", () => {
    let state = withSecuredStack();
    for (const lead of POLARITIES) state = solderXt60Lead(state, lead, lead);
    expect(state.xt60.connector).toEqual({ positive: true, negative: true });
    expect(fitXt60Heatshrink(state)).toBe(state);
    expect(text(getPowerLeadBlockReason(state, "heatshrink"))).toContain("Отпаяйте");
    expect(insulateXt60(state)).toBe(state);
    expect(text(getPowerLeadBlockReason(state, "insulate"))).toContain("Термоусадка не надета");

    state = fitXt60Heatshrink(desolderXt60(state));
    expect(state.xt60).toEqual({ heatshrinkFitted: true, connector: { positive: false, negative: false }, reversed: false, insulated: false });
    state = solderXt60Lead(state, "positive", "positive");
    expect(insulateXt60(state)).toBe(state);
    state = solderXt60Lead(state, "negative", "negative");
    state = insulateXt60(state);
    expect(state.xt60.insulated).toBe(true);
    expect(desolderXt60(state).xt60.heatshrinkFitted).toBe(false);
  });

  it("accepts a battery wire on the opposite XT60 contact and keeps the connector reversed", () => {
    const state = fitXt60Heatshrink(withSecuredStack());
    expect(getXt60LeadBlockReason(state, "positive", "negative")).toBeNull();
    expect(solderXt60Lead(state, "positive", "positive").xt60.reversed).toBe(false);
    let swapped = solderXt60Lead(state, "positive", "negative");
    expect(swapped.xt60.reversed).toBe(true);
    expect(getXt60LeadContact(swapped, "positive")).toBe("negative");
    expect(getXt60LeadContact(swapped, "negative")).toBeNull();
    // The other wire only fits the contact that is still free.
    expect(getXt60LeadBlockReason(swapped, "negative", "negative")?.type).toBeNull();
    expect(solderXt60Lead(swapped, "negative", "negative")).toBe(swapped);
    swapped = solderXt60Lead(swapped, "negative", "positive");
    expect(swapped.xt60.connector).toEqual({ positive: true, negative: true });
    expect(swapped.xt60.reversed).toBe(true);
    expect(desolderXt60(swapped).xt60.reversed).toBe(false);
  });

  it("explains a refused soldering attempt by its kind of mistake", () => {
    const attempt = { signal: "VTX TX", purpose: "Передаёт телеметрию.", targetLabel: "FC · TX2", chosenLabel: "FC · RX2", matches: false };
    const unsecured = setStackFasteners(withSecuredStack(), false);
    expect(text(getWireSolderBlockReason(unsecured, attempt))).toContain("крепёж стека");
    const state = withSecuredStack();
    expect(getWireSolderBlockReason(state, { ...attempt, chosenLabel: null })?.type).toBeNull();
    const wrongPad = getWireSolderBlockReason(state, attempt);
    expect(wrongPad?.type).toBe("pad");
    expect(wrongPad?.fix).toContain("Правильная цель: FC · TX2");
    expect(getWireSolderBlockReason(state, { ...attempt, matches: true })).toBeNull();
  });

  it("refuses to slide the boards of a secured stack", () => {
    expect(text(getStackLayerMoveBlockReason(withSecuredStack()))).toContain("Стек закреплён");
    expect(getStackLayerMoveBlockReason(setStackFasteners(withSecuredStack(), false))).toBeNull();
  });

  it("types refusals so that missing context is not counted as a mistake", () => {
    const state = createFreeAssemblyState();
    expect(getArmFastenerBlockReason(state, "frame.arm.0", true)?.type).toBeNull();
    expect(getDronePartBlockReason(state, "frame.arm.0")?.type).toBe("order");
    expect(getDronePartRemovalBlockReason(installPart(state, "frame.bottom"), "frame.bottom")?.type).toBe("order");
  });

  it("requires the XT60 connector but allows bare contacts while routing the power lead", () => {
    let state = withSecuredStack();
    state = getHarnessWireIds("power").reduce(solderDroneWire, state);
    state = insulateCapacitor(state);
    expect(setHarnessRoute(state, "power", "short")).toBe(state);
    expect(text(getHarnessBlockReason(state, "power"))).toContain("разъёму XT60");
    state = fitXt60Heatshrink(state);
    for (const lead of POLARITIES) state = solderXt60Lead(state, lead, lead);
    state = tieHarness(state, "power");
    expect(state.xt60.insulated).toBe(false);
    expect(isWireRouted(state, "xt60:positive")).toBe(true);
    expect(desolderXt60(state).harnesses.power).toEqual({ routeId: null, tied: false });
  });

  it("insulates the capacitor leads only after both are soldered and fixes it afterwards", () => {
    let state = withSecuredStack();
    state = solderDroneWire(state, "capacitor:positive");
    expect(insulateCapacitor(state)).toBe(state);
    state = solderDroneWire(state, "capacitor:negative");
    state = insulateCapacitor(state);
    expect(state.capacitorInsulated).toBe(true);
    expect(removePart(state, "capacitor").capacitorInsulated).toBe(false);
  });

  it("invalidates electrical checks when the power lead is reworked", () => {
    let state = withAllParts();
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(canPowerDrone(state)).toBe(true);
    state = desolderXt60(state);
    expect(state.polarityChecked).toBe(false);
    expect(canPowerDrone(state)).toBe(false);
  });

  it("resets the XT60 connector and the current limiter when the ESC is removed", () => {
    let state = withAllParts();
    state = setCurrentLimiter(state, true);
    expect(state.limiterFitted).toBe(true);
    expect(state.xt60.connector).toEqual({ positive: true, negative: true });
    state = setBatteryStrapped(state, false);
    state = removePart(state, "battery");
    state = setTopPlateFasteners(state, false);
    state = removePart(state, "frame.top");
    state = setStackFasteners(state, false);
    state = removePart(state, "stack.esc");
    expect(state.parts["stack.esc"].installed).toBe(false);
    expect(state.xt60).toEqual(createPowerLeadState());
    expect(state.limiterFitted).toBe(false);
    expect(state.solderedWires["xt60:positive"]).toBe(false);
    expect(state.solderedWires["xt60:negative"]).toBe(false);
  });

  it("resets the antenna and the balance lead when their parts are removed", () => {
    let state = withAllParts();
    expect(state.parts.vtx.antennaInstalled).toBe(true);
    expect(state.parts.battery.balanceLeadTucked).toBe(true);
    state = removePart(state, "vtx");
    expect(state.parts.vtx.antennaInstalled).toBe(false);
    state = setBatteryStrapped(state, false);
    state = removePart(state, "battery");
    expect(state.parts.battery.balanceLeadTucked).toBe(false);
  });

  it("offers three routes per harness and exactly one without a defect", () => {
    for (const id of HARNESS_IDS) {
      expect(HARNESS_ROUTES[id]).toHaveLength(3);
      expect(HARNESS_ROUTES[id].filter((route) => route.defect === null)).toHaveLength(1);
      expect(getHarnessWireIds(id).length).toBeGreaterThan(0);
    }
    expect(HARNESS_IDS.flatMap(getHarnessWireIds).sort()).toEqual([...DRONE_WIRE_IDS].sort());
  });

  it("snaps the drag point only onto a route marker, and keeps markers and the home apart", () => {
    for (const id of HARNESS_IDS) {
      const home = getHarnessHandleHome(id);
      expect(resolveHarnessDrop(id, { x: home[0], z: home[2] })).toBeNull();
      for (const route of HARNESS_ROUTES[id]) {
        expect(resolveHarnessDrop(id, { x: route.anchor[0] + HARNESS_SNAP_RADIUS * 0.6, z: route.anchor[2] })).toBe(route.id);
        const others = HARNESS_ROUTES[id].filter((other) => other !== route);
        for (const other of others) expect(Math.hypot(route.anchor[0] - other.anchor[0], route.anchor[2] - other.anchor[2])).toBeGreaterThan(HARNESS_SNAP_RADIUS * 2);
      }
    }
  });

  it("lays a harness only when all its wires are soldered and ties it only on a clean route", () => {
    let state = setStackFasteners((["frame.bottom", "frame.arm.0", "motor.0", "stack.hardware", "stack.esc", "stack.fc"] as const).reduce(installPart, createFreeAssemblyState()), true);
    state = solderDroneWire(solderDroneWire(state, "motor:0:0"), "motor:0:1");
    expect(setHarnessRoute(state, "motor.0", "arm")).toBe(state);
    expect(text(getHarnessBlockReason(state, "motor.0"))).toContain("осталось: 1");
    state = solderDroneWire(state, "motor:0:2");
    expect(setHarnessTied(state, "motor.0", true)).toBe(state);
    expect(text(getHarnessTieBlockReason(state, "motor.0", true))).toContain("уложите жгут");

    state = setHarnessRoute(state, "motor.0", "loop");
    expect(state.harnesses["motor.0"]).toEqual({ routeId: "loop", tied: false });
    expect(setHarnessTied(state, "motor.0", true)).toBe(state);
    expect(text(getHarnessTieBlockReason(state, "motor.0", true))).toContain("зону пропеллера");
    expect(getHarnessTieBlockReason(state, "motor.0", true)?.type).toBe("harness-route");
    expect(setHarnessRoute(state, "motor.0", "nowhere")).toBe(state);

    state = setHarnessTied(setHarnessRoute(state, "motor.0", "arm"), "motor.0", true);
    expect(isWireRouted(state, "motor:0:1")).toBe(true);
    expect(isWireRouted(state, "motor:1:1")).toBe(false);
    expect(setHarnessRoute(state, "motor.0", "taut")).toBe(state);
    expect(text(getHarnessRouteBlockReason(state, "motor.0"))).toContain("срежьте стяжку");
    state = setHarnessRoute(setHarnessTied(state, "motor.0", false), "motor.0", null);
    expect(state.harnesses["motor.0"]).toEqual({ routeId: null, tied: false });
  });

  it("names the loose harnesses that keep the frame open", () => {
    let state = removePart(setTopPlateFasteners(removePart(setBatteryStrapped(withAllParts(), false), "battery"), false), "frame.top");
    state = setHarnessTied(setHarnessTied(state, "vtx", false), "power", false);
    const reason = text(getDronePartBlockReason(state, "frame.top"));
    expect(reason).toContain("Жгут видеопередатчика");
    expect(reason).toContain("Силовой ввод");
    expect(reason).not.toContain("Жгут камеры");
  });

  it("closes the frame with the top plate screws and keeps them under the battery", () => {
    let state = removePart(setBatteryStrapped(withAllParts(), false), "battery");
    expect(isFrameClosed(state)).toBe(true);
    expect(removePart(state, "frame.top").parts["frame.top"].installed).toBe(true);
    state = setTopPlateFasteners(state, false);
    expect(isFrameClosed(state)).toBe(false);
    expect(getPartOperation(state, "frame.top")).toMatchObject({ action: { kind: "fasten" }, pending: true });
    expect(setDronePartInstalled(state, "battery", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "battery"))).toContain("крепёж верхней пластины");
    state = setDronePartInstalled(setTopPlateFasteners(state, true), "battery", true);
    expect(setTopPlateFasteners(state, false)).toBe(state);
    expect(text(getTopPlateFastenerBlockReason(state, false))).toContain("аккумулятор");
  });

  it("invalidates checks when a tie is cut on a closed frame", () => {
    let state = withAllParts();
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    state = setHarnessTied(state, "motor.2", false);
    expect(state.polarityChecked).toBe(false);
    expect(canPowerDrone(state)).toBe(false);
  });

  it("connects the battery only when it is strapped and its balance lead is tucked", () => {
    let state = setDronePartInstalled(removePart(setBatteryStrapped(withAllParts(), false), "battery"), "battery", true);
    expect(getPartOperation(state, "battery")).toMatchObject({ action: { kind: "fasten" }, pending: true });
    expect(text(getPowerSafetyBlockReason(state))).toContain("ремень");
    expect(completeDroneCheck(state, "polarity")).toBe(state);
    expect(tuckBalanceLead(state)).toBe(state);

    state = setBatteryStrapped(state, true);
    expect(getPartOperation(state, "battery")).toMatchObject({ action: { kind: "tuck" }, pending: true });
    expect(text(getPowerSafetyBlockReason(state))).toContain("балансировочный");
    expect(removePart(state, "battery").parts.battery.installed).toBe(true);

    state = tuckBalanceLead(state);
    expect(getPartOperation(state, "battery")).toMatchObject({ action: { kind: "unfasten" }, pending: false });
    expect(getPartOperation(state, "battery").checks?.every((check) => check.passed)).toBe(true);
    expect(text(getPowerSafetyBlockReason(state))).toBeNull();
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(canPowerDrone(state)).toBe(true);

    state = toggleDronePower(state);
    expect(setBatteryStrapped(state, false)).toBe(state);
    state = setBatteryStrapped(toggleDronePower(state), false);
    expect(state.parts.battery).toMatchObject({ fastenersInstalled: false, balanceLeadTucked: false });
    expect(state.polarityChecked).toBe(false);
    expect(state.powerTested).toBe(false);
  });

  it("never powers the video transmitter without its antenna", () => {
    let state = withAllParts();
    state = setAntennaInstalled(state, false);
    expect(getPartOperation(state, "vtx")).toMatchObject({ action: { kind: "attach" }, pending: true });
    expect(text(getPowerSafetyBlockReason(state))).toContain("антенну");
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(canPowerDrone(state)).toBe(false);

    state = setAntennaInstalled(state, true);
    state = toggleDronePower(completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity"));
    expect(state.poweredOn).toBe(true);
    expect(setAntennaInstalled(state, false)).toBe(state);
    expect(setAntennaInstalled(createFreeAssemblyState(), true).parts.vtx.antennaInstalled).toBe(false);
  });

  function readyForPropellers() {
    const checked = completeDroneCheck(completeDroneCheck(withAllParts(), "polarity"), "continuity");
    return benchTest(checked);
  }

  it("accepts a propeller on either motor with its spin direction and refuses the other two", () => {
    let state = readyForPropellers();
    expect(setDronePartInstalled(state, "propeller.0", true, "motor.1")).toBe(state);
    const reason = text(getDronePartBlockReason(state, "propeller.0", "motor.1"));
    expect(reason).toContain("CW");
    expect(reason).toContain("перевернётся");
    expect(setDronePartInstalled(state, "propeller.1", true, "motor.3")).toBe(state);

    state = setDronePartInstalled(state, "propeller.0", true, "motor.3");
    expect(state.parts["propeller.0"]).toMatchObject({ installed: true, mountId: "motor.3" });
    expect(getInstalledTarget(state.parts["propeller.0"], "propeller.0")).toEqual(DRONE_PART_LAYOUT["propeller.3"].target);
    expect(setDronePartInstalled(state, "propeller.3", true, "motor.3")).toBe(state);
    expect(text(getDronePartBlockReason(state, "propeller.3", "motor.3"))).toContain("уже стоит");
    state = setDronePartInstalled(state, "propeller.3", true, "motor.0");
    state = setDronePartInstalled(setDronePartInstalled(state, "propeller.1", true), "propeller.2", true);
    expect(PROPELLER_PART_IDS.map((id) => state.parts[id].mountId)).toEqual(["motor.3", "motor.1", "motor.2", "motor.0"]);
  });

  it("finds the motor under a dropped propeller", () => {
    const [x, , z] = DRONE_PART_LAYOUT["motor.2"].target;
    expect(resolvePropellerDrop({ x, z })).toBe("motor.2");
    expect(resolvePropellerDrop({ x: 0, z: 0 })).toBeNull();
  });

  it("needs every propeller nut before the pre-flight checklist and keeps the power test when a nut changes", () => {
    let state = readyForPropellers();
    state = PROPELLER_PART_IDS.reduce((next, id) => setDronePartInstalled(next, id, true), state);
    expect(getPartOperation(state, "propeller.1")).toMatchObject({ action: { kind: "fasten" }, pending: true });
    expect(arePropellersSecured(state)).toBe(false);
    expect(toggleDroneFlightCheck(state, "area")).toBe(state);

    state = PROPELLER_PART_IDS.reduce((next, id) => setPropellerNut(next, id, true), state);
    expect(arePropellersSecured(state)).toBe(true);
    expect(state.powerTested).toBe(true);
    for (const id of FLIGHT_CHECK_IDS) state = toggleDroneFlightCheck(state, id);
    expect(isDroneFlightReady(state)).toBe(true);

    expect(removePart(state, "propeller.0").parts["propeller.0"].installed).toBe(true);
    state = setPropellerNut(state, "propeller.0", false);
    expect(isDroneFlightReady(state)).toBe(false);
    expect(state.powerTested).toBe(true);
    state = removePart(state, "propeller.0");
    expect(state.parts["propeller.0"]).toMatchObject({ installed: false, mountId: null });
  });

  it("keeps the motor screws under an installed propeller and blocks bench power with any propeller on", () => {
    let state = readyForPropellers();
    state = setDronePartInstalled(state, "propeller.2", true);
    expect(text(getMotorFastenerBlockReason(state, "motor.2", false))).toContain("Пропеллер 3");
    expect(text(getMotorFastenerBlockReason(state, "motor.1", false))).toBeNull();
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(state.polarityChecked).toBe(false);
    expect(canPowerDrone(state)).toBe(false);
  });

  it("recommends the next step through the whole build without enforcing it", () => {
    let state = createFreeAssemblyState();
    expect(getRecommendedStep(state)).toBe("установить «Нижняя пластина»");
    state = setDronePartInstalled(state, "frame.bottom", true);
    expect(getRecommendedStep(state)).toBe("установить «Луч 1»");
    state = setDronePartInstalled(state, "frame.arm.0", true);
    expect(getRecommendedStep(state)).toBe("установить крепёж луча — «Луч 1»");
    state = setArmFasteners(state, "frame.arm.0", true);
    expect(getRecommendedStep(state)).toBe("развернуть луч на 180° — «Луч 2»");
    // The advice is not a gate: an unrelated part still installs out of order.
    expect(setDronePartInstalled(state, "receiver", true).parts.receiver.installed).toBe(true);

    state = (["frame.arm.1", "frame.arm.2", "frame.arm.3"] as const).reduce(installPart, state);
    expect(getRecommendedStep(state)).toBe("развернуть мотор на 180° — «Мотор 1»");
    state = setDronePartInstalled(rotateDronePart(state, "motor.0"), "motor.0", true);
    expect(getRecommendedStep(state)).toBe("выбрать длину винтов — «Мотор 1»");
    state = setMotorScrewLength(state, "motor.0", "m3x10");
    expect(getRecommendedStep(state)).toBe("нанести фиксатор резьбы — «Мотор 1»");
    state = setMotorFasteners(applyMotorThreadlocker(state, "motor.0"), "motor.0", true);
    expect(getRecommendedStep(state)).toBe("снять крепёж мотора — «Мотор 1»");
  });

  it("recommends wiring, closing, the power test and propellers once the parts are in", () => {
    const internal = DRONE_PART_IDS.filter((id) => id !== "frame.top" && id !== "battery" && !isPropellerPartId(id)).reduce(installPart, createFreeAssemblyState());
    let state = internal;
    expect(getRecommendedStep(state)).toBe("установить крепёж стека — «Полётный контроллер»");
    expect(getRecommendedStep(state, { stackDocked: false })).toBe("установить крепёж стека — «Полётный контроллер»");
    state = setStackFasteners(state, true);
    expect(getRecommendedStep(state)).toContain("припаять провода");
    state = DRONE_WIRE_IDS.reduce((next, id) => solderDroneWire(next, id), state);
    expect(getRecommendedStep(state)).toContain("XT60");
    state = withAllWires(state);
    expect(getRecommendedStep(state)).toBe("установить «Верхняя пластина»");
    state = setHarnessTied(state, "vtx", false);
    expect(getRecommendedStep(state)).toBe("уложить и закрепить стяжкой — жгут видеопередатчика");

    state = withAllParts();
    expect(getRecommendedStep(state)).toBe("прозвонить полярность питания мультиметром");
    expect(getRecommendedStep(completeDroneCheck(state, "polarity"))).toBe("прозвонить силовую цепь на короткое замыкание");
    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(getRecommendedStep(state)).toBe("подключить аккумулятор для пробного включения");
    state = toggleDronePower(state);
    expect(getRecommendedStep(state)).toBe("сверить направление вращения моторов");
    state = checkAllMotors(state);
    expect(getRecommendedStep(state)).toContain("отключить аккумулятор");
    state = toggleDronePower(state);
    expect(getRecommendedStep(state)).toBe("установить «Пропеллер 1»");
    state = setDronePartInstalled(state, "propeller.0", true);
    expect(getRecommendedStep(state)).toBe("затянуть гайку — «Пропеллер 1»");
    state = withPropellers(state);
    expect(getRecommendedStep(state)).toContain("осталось 4");
    for (const id of FLIGHT_CHECK_IDS) state = toggleDroneFlightCheck(state, id);
    expect(getRecommendedStep(state)).toContain("сборка завершена");
  });

  it("points the recommended action at the part, panel or harness it concerns", () => {
    let state = createFreeAssemblyState();
    expect(getRecommendedAction(state).target).toEqual({ kind: "part", partId: "frame.bottom" });
    const internal = DRONE_PART_IDS.filter((id) => id !== "frame.top" && id !== "battery" && !isPropellerPartId(id)).reduce(installPart, state);
    state = setStackFasteners(internal, true);
    expect(getRecommendedAction(state).target).toEqual({ kind: "wiring" });
    state = setHarnessTied(withAllWires(state), "camera", false);
    expect(getRecommendedAction(state).target).toEqual({ kind: "harness", harnessId: "camera" });
    state = withAllParts();
    expect(getRecommendedAction(state).target).toEqual({ kind: "launch" });
    expect(getRecommendedAction(state).text).toBe(getRecommendedStep(state));
  });

  it("gives every part a glanceable status and a way to install it without dragging", () => {
    let state = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
    expect(getPartStatus(state, "frame.bottom")).toBe("done");
    expect(getPartStatus(state, "frame.arm.0")).toBe("table");
    expect(getPartInstallOptions(state, "frame.arm.0")).toEqual([{ label: "Установить на дрон" }]);
    state = setDronePartInstalled(state, "frame.arm.0", true);
    expect(getPartStatus(state, "frame.arm.0")).toBe("action");
    expect(getPartInstallOptions(state, "frame.arm.0")).toEqual([]);

    state = setDronePartInstalled(readyForPropellers(), "propeller.0", true, "motor.3");
    expect(getPartInstallOptions(state, "propeller.1").map((option) => option.mountId)).toEqual(["motor.0", "motor.1", "motor.2"]);
  });

  it("tracks the build as eight stages and names the current one", () => {
    let state = createFreeAssemblyState();
    let stages = getBuildStages(state);
    expect(stages.map((stage) => stage.id)).toEqual(["frame", "motors", "electronics", "wiring", "harness", "closing", "power", "propellers"]);
    expect(stages.every((stage) => stage.done === 0 && !stage.complete)).toBe(true);
    expect(getCurrentBuildStage(stages)).toBe("frame");

    state = (["frame.bottom", "frame.arm.0"] as const).reduce(installPart, state);
    state = setDronePartInstalled(state, "frame.arm.3", true);
    stages = getBuildStages(state);
    expect(stages[0]).toMatchObject({ done: 2, total: 7, complete: false });

    state = withAllParts();
    stages = getBuildStages(state);
    expect(stages.slice(0, 6).every((stage) => stage.complete)).toBe(true);
    expect(stages[6]).toMatchObject({ id: "power", done: 3, total: 4, complete: false });
    expect(getCurrentBuildStage(stages)).toBe("power");

    state = desolderXt60(state);
    expect(getBuildStages(state)[3]).toMatchObject({ done: 27, total: 27, complete: false });

    state = withPropellers(readyForPropellers());
    stages = getBuildStages(state);
    expect(stages.every((stage) => stage.complete)).toBe(true);
    expect(getCurrentBuildStage(stages)).toBeNull();
  });

  it("does not run checks without a stack", () => {
    const state = completeDroneCheck(createFreeAssemblyState(), "polarity");
    expect(state.polarityChecked).toBe(false);
  });
});

describe("first power-up", () => {
  const reversedDrone = () => {
    const state = withAllParts();
    return { ...state, xt60: { ...state.xt60, reversed: true } };
  };
  const bareDrone = () => {
    const state = withAllParts();
    return { ...state, xt60: { ...state.xt60, insulated: false } };
  };

  it("reads a sound power rail and completes each check with its own pair of points", () => {
    const state = withAllParts();
    expect(getPowerFault(state)).toBeNull();
    expect(readProbe(state, "xt60.positive", "esc.positive")).toEqual({ beep: true, check: "polarity", passed: true, fault: null });
    expect(readProbe(state, "esc.negative", "xt60.negative")).toMatchObject({ beep: true, check: "polarity", passed: true });
    expect(readProbe(state, "xt60.positive", "xt60.negative")).toEqual({ beep: false, check: "continuity", passed: true, fault: null });
    expect(readProbe(state, "esc.positive", "esc.negative")).toMatchObject({ beep: false, check: "continuity", passed: true });
    expect(readProbe(state, "xt60.positive", "esc.negative")).toEqual({ beep: false, check: null, passed: false, fault: null });
    expect(readProbe(state, "xt60.positive", "xt60.positive")).toBeNull();

    const polarity = applyProbe(state, "xt60.negative", "esc.negative");
    expect(polarity.polarityChecked).toBe(true);
    expect(polarity.continuityChecked).toBe(false);
    expect(applyProbe(polarity, "xt60.positive", "esc.negative")).toBe(polarity);
    expect(applyProbe(polarity, "esc.positive", "esc.negative").continuityChecked).toBe(true);
  });

  it("gives away swapped XT60 wires on the polarity probe only", () => {
    const state = reversedDrone();
    expect(getPowerFault(state)).toBe("reversed");
    const straight = readProbe(state, "xt60.positive", "esc.positive");
    expect(straight).toMatchObject({ beep: false, check: "polarity", passed: false });
    expect(straight?.fault?.type).toBe("xt60");
    expect(text(straight?.fault ?? null)).toContain("перепутаны");
    expect(readProbe(state, "xt60.positive", "esc.negative")?.fault?.type).toBe("xt60");
    expect(completeDroneCheck(state, "polarity")).toBe(state);
    expect(completeDroneCheck(state, "continuity").continuityChecked).toBe(true);
  });

  it("gives away bare XT60 contacts as a short on every pair of points", () => {
    const state = bareDrone();
    expect(getPowerFault(state)).toBe("short");
    const short = readProbe(state, "xt60.positive", "xt60.negative");
    expect(short).toMatchObject({ beep: true, check: "continuity", passed: false });
    expect(text(short?.fault ?? null)).toContain("термоусадкой");
    expect(completeDroneCheck(state, "continuity")).toBe(state);
    expect(insulateXt60(state).xt60.insulated).toBe(true);
    expect(getPowerFault(insulateXt60(state))).toBeNull();
  });

  it("does not name the fix when a bad reading is told in an exam", () => {
    const fault = readProbe(reversedDrone(), "xt60.positive", "esc.positive")?.fault ?? null;
    expect(fault && describeBlockReason(fault, "exam")).not.toContain("отпаяйте");
    expect(fault && describeBlockReason(fault, "training")).toContain("отпаяйте");
  });

  it("requires observing each motor and fixes the initially reversed motor in ESC", () => {
    let state = toggleDronePower(completeDroneCheck(completeDroneCheck(withAllParts(), "polarity"), "continuity"));
    expect(getMotorSpin(state, "motor.2")).toBe("cw");
    expect(MOTOR_SPIN["motor.2"]).toBe("ccw");

    const running = startMotorTest(state, "motor.2");
    expect(running.testingMotorId).toBe("motor.2");
    expect(stopMotorTest(running).testingMotorId).toBeNull();
    state = startMotorTest(running, "motor.2");
    const wrongObservation = confirmMotorDirection(state, "motor.2", "ccw");
    expect(wrongObservation).toBe(state);
    expect(getMotorDirectionConfirmationBlockReason(state, "motor.2", "ccw")?.type).toBe("orientation");

    state = confirmMotorDirection(state, "motor.2", "cw");
    expect(state.motorDirectionChecks["motor.2"]).toBe(true);
    expect(state.powerTested).toBe(false);
    expect(state.testingMotorId).toBeNull();

    state = reverseMotorDirectionInEsc(state, "motor.2");
    expect(getMotorSpin(state, "motor.2")).toBe("ccw");
    expect(state.motorDirectionChecks["motor.2"]).toBe(false);
    state = checkAllMotors(state);
    expect(state.powerTested).toBe(true);
    expect(state.testingMotorId).toBeNull();
  });

  it("swaps two phases only without power and repeats all electrical checks", () => {
    let state = toggleDronePower(completeDroneCheck(completeDroneCheck(withAllParts(), "polarity"), "continuity"));
    state = startMotorTest(state, "motor.2");
    state = confirmMotorDirection(state, "motor.2", "cw");
    expect(swapMotorPhaseWires(state, "motor.2")).toBe(state);

    state = toggleDronePower(state);
    expect(state.testingMotorId).toBeNull();
    state = swapMotorPhaseWires(state, "motor.2");
    expect(getMotorSpin(state, "motor.2")).toBe("ccw");
    expect(state.polarityChecked).toBe(false);
    expect(state.continuityChecked).toBe(false);
    expect(Object.values(state.motorDirectionChecks).every((checked) => !checked)).toBe(true);

    state = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    state = checkAllMotors(state);
    expect(state.powerTested).toBe(true);
  });

  it("refuses a blind power-up and lets the limiter stand in for the probes", () => {
    const state = withAllParts();
    const blind = getPowerOnOutcome(state);
    expect(blind.kind).toBe("blocked");
    expect(blind.kind === "blocked" && blind.reason?.type).toBe("power-safety");
    expect(toggleDronePower(state).poweredOn).toBe(false);

    const limited = setCurrentLimiter(state, true);
    expect(limited.limiterFitted).toBe(true);
    expect(getPowerOnOutcome(limited).kind).toBe("on");
    expect(toggleDronePower(limited).poweredOn).toBe(true);

    const probed = completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity");
    expect(getPowerOnOutcome(probed).kind).toBe("on");
  });

  it("requires the limiter to be removed after the bench test and before flight", () => {
    let state = benchTest(setCurrentLimiter(withAllParts(), true));
    expect(state.powerTested).toBe(true);
    expect(state.limiterFitted).toBe(true);
    expect(getRecommendedStep(state)).toBe("снять ограничитель тока после пробного включения");
    expect(setDronePartInstalled(state, "propeller.0", true)).toBe(state);
    expect(text(getDronePartBlockReason(state, "propeller.0"))).toContain("Снимите ограничитель");

    const legacyReady = withPropellers({ ...state, limiterFitted: false });
    const limiterLeftOn = { ...legacyReady, limiterFitted: true };
    expect(toggleDroneFlightCheck(limiterLeftOn, "area")).toBe(limiterLeftOn);
    expect(isDroneFlightReady({ ...limiterLeftOn, flightChecks: { propellers: true, battery: true, control: true, area: true } })).toBe(false);

    state = setCurrentLimiter(state, false);
    state = withPropellers(state);
    for (const id of FLIGHT_CHECK_IDS) state = toggleDroneFlightCheck(state, id);
    expect(isDroneFlightReady(state)).toBe(true);
    expect(setCurrentLimiter(legacyReady, true)).toBe(legacyReady);
  });

  it("stops a faulty rail at the limiter and burns the ESC without one", () => {
    for (const faulty of [reversedDrone(), bareDrone()]) {
      const direct = getPowerOnOutcome(faulty);
      expect(direct.kind).toBe("damaged");
      expect(direct.kind === "damaged" && direct.reason.type).toBe("power-safety");
      expect(toggleDronePower(faulty).poweredOn).toBe(false);

      const protectedRail = setCurrentLimiter(faulty, true);
      const limited = getPowerOnOutcome(protectedRail);
      expect(limited.kind).toBe("limited");
      expect(limited.kind === "limited" && limited.reason.type).toBe("xt60");
      expect(toggleDronePower(protectedRail).poweredOn).toBe(false);
    }
  });

  it("keeps the probes and the limiter away from a powered drone", () => {
    const powered = toggleDronePower(setCurrentLimiter(withAllParts(), true));
    expect(powered.poweredOn).toBe(true);
    expect(getProbeBlockReason(powered)?.type).toBe("power-safety");
    expect(readProbe(powered, "xt60.positive", "xt60.negative")).toBeNull();
    expect(setCurrentLimiter(powered, false)).toBe(powered);
    expect(getProbeBlockReason(createFreeAssemblyState())?.type).toBeNull();
  });

  it("measures the power rail as its joints are made", () => {
    const state = withAllParts();
    expect(readProbeContinuity(state, "xt60.positive", "esc.positive")).toBe(true);
    const noEscJoint = { ...state, solderedWires: { ...state.solderedWires, "xt60:positive": false } };
    expect(readProbeContinuity(noEscJoint, "xt60.positive", "esc.positive")).toBe(false);
    const noConnector = { ...state, xt60: { ...state.xt60, connector: { ...state.xt60.connector, positive: false } } };
    expect(readProbeContinuity(noConnector, "xt60.positive", "esc.positive")).toBe(false);
    const bare = { ...state, xt60: { ...state.xt60, insulated: false } };
    expect(readProbeContinuity(bare, "xt60.positive", "xt60.negative")).toBe(true);
    const reversed = { ...state, xt60: { ...state.xt60, reversed: true } };
    expect(readProbeContinuity(reversed, "xt60.positive", "esc.positive")).toBe(false);
    expect(readProbeContinuity(reversed, "xt60.positive", "esc.negative")).toBe(true);
    expect(readProbeContinuity(state, "xt60.positive", "xt60.positive")).toBeNull();
  });

  it("shows battery voltage only while the battery is connected", () => {
    const off = withAllParts();
    const powered = toggleDronePower(completeDroneCheck(completeDroneCheck(off, "polarity"), "continuity"));
    expect(getNominalBatteryVoltage(4)).toBe(14.8);
    expect(getNominalBatteryVoltage(6)).toBe(22.2);
    expect(readProbeVoltage(off, "xt60.positive", "xt60.negative", 6)).toBe(0);
    expect(readProbeVoltage(powered, "xt60.positive", "xt60.negative", 6)).toBe(22.2);
    expect(readProbeVoltage(powered, "xt60.positive", "esc.positive", 6)).toBe(0);
    expect(readProbeVoltage(powered, "xt60.negative", "esc.positive", 4)).toBe(14.8);
    expect(describeVoltageReading("xt60.positive", "xt60.negative", 22.2)).toContain("22,2 В");
    expect(readProbeVoltage(powered, "xt60.positive", "xt60.positive", 6)).toBeNull();
  });

  it("measures resistance, current and the FC pads", () => {
    const off = withAllParts();
    expect(readProbeResistance(off, "xt60.positive", "xt60.negative")).toBe(Infinity);
    expect(readProbeResistance(off, "xt60.positive", "esc.positive")).toBe(0.1);
    expect(readProbeResistance(off, "fc.5v", "fc.gnd")).toBe(1200);
    expect(readProbeResistance(off, "fc.9v", "fc.gnd")).toBe(900);
    expect(readProbeResistance(off, "fc.gnd", "xt60.negative")).toBe(0.1);
    expect(readProbeContinuity(off, "fc.gnd", "xt60.negative")).toBe(true);
    expect(describeResistanceReading("xt60.positive", "xt60.negative", Infinity)).toContain("OL");

    const powered = toggleDronePower(completeDroneCheck(completeDroneCheck(off, "polarity"), "continuity"));
    expect(readProbeResistance(powered, "xt60.positive", "xt60.negative")).toBeNull();
    expect(getMultimeterBlockReason(powered, "resistance")?.type).toBe("power-safety");
    expect(readProbeVoltage(powered, "fc.5v", "fc.gnd", 6)).toBe(5);
    expect(readProbeVoltage(powered, "fc.9v", "fc.gnd", 6)).toBe(9);
    expect(readProbeVoltage(powered, "xt60.positive", "fc.gnd", 6)).toBe(22.2);
    expect(readProbeCurrent(powered, "xt60.positive", "esc.positive")).toBe(0.35);
    expect(readProbeCurrent(powered, "xt60.positive", "xt60.negative")).toBeNull();
    expect(readProbeCurrent(off, "xt60.positive", "esc.positive")).toBe(0);
    expect(describeCurrentReading("xt60.positive", "esc.positive", 0.35)).toContain("0,35 А");
    expect(readProbeCurrent(startMotorTest(powered, "motor.0"), "xt60.positive", "esc.positive")).toBe(2.4);

    const noFc = { ...off, parts: { ...off.parts, "stack.fc": { ...off.parts["stack.fc"], installed: false } } };
    expect(readProbeVoltage(noFc, "fc.5v", "fc.gnd", 6)).toBeNull();
    expect(getMultimeterBlockReason(noFc, "voltage", ["fc.5v", "fc.gnd"])?.type).toBe("order");
  });

  it("opens the multimeter before the final checks but blocks continuity under power", () => {
    const state = withAllParts();
    expect(getMultimeterBlockReason(createFreeAssemblyState(), "continuity")?.type).toBe("order");
    expect(getMultimeterBlockReason(state, "continuity")).toBeNull();
    expect(getMultimeterBlockReason(state, "voltage")).toBeNull();
    const powered = toggleDronePower(completeDroneCheck(completeDroneCheck(state, "polarity"), "continuity"));
    expect(getMultimeterBlockReason(powered, "continuity")?.type).toBe("power-safety");
    expect(getMultimeterBlockReason(powered, "voltage")).toBeNull();
  });

  it("lays the power harness over bare contacts but not without the connector", () => {
    const state = withAllParts();
    const bare = { ...state, xt60: { ...state.xt60, insulated: false } };
    expect(getHarnessBlockReason(bare, "power")).toBeNull();
    const loose = { ...state, xt60: { ...state.xt60, connector: { positive: false, negative: true } } };
    expect(getHarnessBlockReason(loose, "power")?.type).toBe("order");
    expect(text(getHarnessBlockReason(loose, "power"))).toContain("разъёму XT60");
  });
});
