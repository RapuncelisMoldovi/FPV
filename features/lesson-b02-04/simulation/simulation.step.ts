import { addDefect } from "./simulation.defects.js";
import type {
  DefectCode,
  SimulationInput,
  SimulationProfile,
  SimulationState,
} from "./simulation.types.js";

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

/**
 * Чистый расчёт одного фиксированного такта. Не изменяет state или input.
 * Частота рендера и реальное время в функцию не передаются.
 */
export function simulationStep(
  state: SimulationState,
  input: SimulationInput,
  profile: SimulationProfile,
): SimulationState {
  const dt = 1 / profile.ticksPerSecond;
  const defects: DefectCode[] = [...state.defects];
  const positionAccuracy = clamp(input.wirePositionAccuracy, 0, 1);
  const tipSuitability = clamp(input.tipSuitability, 0, 1);
  const jointAttempted =
    state.jointAttempted || input.ironContact === "joint" || input.solderContact === "joint";
  const coolingActive = input.ironContact === "none" && !input.feedActive;

  if (!input.boardFixed && (input.ironContact !== "none" || input.feedActive)) {
    addDefect(defects, "BOARD-NOT-FIXED");
  }
  if (!input.padTinned && jointAttempted) {
    addDefect(defects, "PAD-NOT-TINNED");
  }
  if (jointAttempted && positionAccuracy < profile.quality.minimumPositionAccuracy) {
    addDefect(defects, "WIRE-OFFSET");
  }
  if (
    jointAttempted &&
    (input.ironContact === "pad" || input.ironContact === "wire")
  ) {
    addDefect(defects, "PARTIAL-CONTACT");
  }

  let contactQuality = 0;
  if (input.ironContact === "joint") {
    contactQuality = 1;
  } else if (input.ironContact === "pad" || input.ironContact === "wire") {
    contactQuality = profile.contact.partialContactFactor;
  }
  const tipPreparationFactor =
    input.tipClean && input.tipTinned ? 1 : profile.contact.unpreparedTipFactor;
  const contactQualityEffective = contactQuality * tipPreparationFactor * tipSuitability;
  const heatInput = profile.thermal.heatRate * contactQualityEffective;
  const heatLoss = profile.thermal.coolingRate * state.thermalState;
  const thermalState = clamp(
    state.thermalState + (heatInput - heatLoss) * dt,
    0,
    profile.thermal.maximumThermalState,
  );
  const thermalReady = thermalState >= profile.thermal.wettingThreshold;

  let tipSolderVolume = state.tipSolderVolume;
  let solderVolume = state.solderVolume;
  let bridgeDetected = state.bridgeDetected;

  if (input.feedActive && input.solderContact === "joint") {
    if (thermalReady) {
      solderVolume += profile.solder.feedRate * dt;
    } else {
      addDefect(defects, "HEAT-NOT-READY");
    }
  }
  if (input.feedActive && input.solderContact === "tip") {
    tipSolderVolume += profile.solder.feedRate * dt;
    addDefect(defects, "TIP-ONLY-SOLDER");
  }
  if (
    input.feedActive &&
    input.solderContact === "adjacentPad" &&
    input.geometryAllowsBridge
  ) {
    bridgeDetected = true;
    addDefect(defects, "JOINT-BRIDGE");
  }
  if (
    solderVolume > profile.solder.bridgeVolume &&
    input.geometryAllowsBridge
  ) {
    bridgeDetected = true;
    addDefect(defects, "JOINT-BRIDGE");
  }
  if (input.strayStrandContact) {
    bridgeDetected = true;
    addDefect(defects, "STRAY-STRAND");
    addDefect(defects, "JOINT-BRIDGE");
  }

  const surfacesReady =
    input.padClean &&
    input.padTinned &&
    input.wireTinned &&
    !input.strayStrandContact;
  const wettingAllowed = thermalReady && surfacesReady;
  const fluxFactor =
    profile.wetting.additionalFluxRequired && !input.additionalFluxApplied
      ? profile.wetting.withoutFluxFactor
      : 1;
  const wetting =
    wettingAllowed && solderVolume > 0 && !state.jointSolid
      ? clamp(state.wetting + profile.wetting.rate * fluxFactor * dt, 0, 1)
      : state.wetting;
  const coverage =
    clamp(solderVolume / profile.solder.idealVolume, 0, 1) * wetting * positionAccuracy;

  const overheatExposure =
    state.overheatExposure +
    Math.max(0, thermalState - profile.thermal.safeThermalLimit) * dt;
  const boardOverheated =
    state.boardOverheated || overheatExposure > profile.thermal.overheatDefectLimit;
  let padDamage = state.padDamage || overheatExposure > profile.thermal.padDamageLimit;
  if (
    thermalReady &&
    input.padLateralMovement > profile.movement.padLateralMovementLimit
  ) {
    padDamage = true;
  }
  if (boardOverheated) {
    addDefect(defects, "BOARD-OVERHEAT");
  }
  if (padDamage) {
    addDefect(defects, "PAD-LIFT");
  }

  const insulationContactSeconds =
    input.ironContact === "insulation"
      ? state.insulationContactSeconds + dt
      : 0;
  const insulationDamage =
    state.insulationDamage ||
    insulationContactSeconds > profile.insulation.damageAfterSeconds;
  if (insulationDamage) {
    addDefect(defects, "INSULATION-DAMAGE");
  }

  let disturbedJoint = state.disturbedJoint;
  if (
    jointAttempted &&
    solderVolume > 0 &&
    !state.jointSolid &&
    input.wireMovement > profile.movement.coolingMoveThreshold
  ) {
    disturbedJoint = true;
    addDefect(defects, "COOLING-MOVE");
  }

  if (solderVolume > profile.solder.acceptableVolumeRange[1]) {
    addDefect(defects, "JOINT-EXCESS");
  }
  if (
    jointAttempted &&
    coolingActive &&
    solderVolume < profile.solder.acceptableVolumeRange[0]
  ) {
    addDefect(defects, "JOINT-LITTLE");
  }
  if (
    jointAttempted &&
    coolingActive &&
    solderVolume >= profile.solder.idealVolume &&
    wetting < profile.quality.minimumWetting
  ) {
    addDefect(defects, "JOINT-BALL");
  }

  const jointSolid =
    coolingActive && jointAttempted && solderVolume > 0
      ? thermalState <= profile.thermal.solidificationThreshold
      : state.jointSolid && thermalState <= profile.thermal.solidificationThreshold;

  return {
    tick: state.tick + 1,
    thermalState,
    tipSolderVolume,
    solderVolume,
    wetting,
    coverage,
    overheatExposure,
    insulationContactSeconds,
    jointAttempted,
    jointSolid,
    disturbedJoint,
    bridgeDetected,
    boardOverheated,
    padDamage,
    insulationDamage,
    defects,
  };
}

export function advanceSimulation(
  state: SimulationState,
  input: SimulationInput | ((current: SimulationState) => SimulationInput),
  ticks: number,
  profile: SimulationProfile,
): SimulationState {
  if (!Number.isInteger(ticks) || ticks < 0) {
    throw new Error("ticks must be a non-negative integer");
  }
  let current = state;
  for (let index = 0; index < ticks; index += 1) {
    const tickInput = typeof input === "function" ? input(current) : input;
    current = simulationStep(current, tickInput, profile);
  }
  return current;
}
