export const DEFECT_CODES = [
  "BOARD-NOT-FIXED",
  "PAD-NOT-TINNED",
  "WIRE-OFFSET",
  "PARTIAL-CONTACT",
  "HEAT-NOT-READY",
  "TIP-ONLY-SOLDER",
  "JOINT-LITTLE",
  "JOINT-BALL",
  "JOINT-EXCESS",
  "JOINT-BRIDGE",
  "BOARD-OVERHEAT",
  "PAD-LIFT",
  "INSULATION-DAMAGE",
  "COOLING-MOVE",
  "STRAY-STRAND",
] as const;

export type DefectCode = (typeof DEFECT_CODES)[number];
export type IronContact = "none" | "pad" | "wire" | "joint" | "insulation" | "other";
export type SolderContact = "none" | "tip" | "joint" | "adjacentPad" | "other";

export interface SimulationProfile {
  readonly id: string;
  readonly contentVersion: string;
  readonly ticksPerSecond: number;
  readonly contact: {
    readonly partialContactFactor: number;
    readonly unpreparedTipFactor: number;
  };
  readonly thermal: {
    readonly heatRate: number;
    readonly coolingRate: number;
    readonly wettingThreshold: number;
    readonly safeThermalLimit: number;
    readonly maximumThermalState: number;
    readonly overheatDefectLimit: number;
    readonly padDamageLimit: number;
    readonly solidificationThreshold: number;
  };
  readonly solder: {
    readonly feedRate: number;
    readonly idealVolume: number;
    readonly acceptableVolumeRange: readonly [number, number];
    readonly bridgeVolume: number;
  };
  readonly wetting: {
    readonly rate: number;
    readonly additionalFluxRequired: boolean;
    readonly withoutFluxFactor: number;
  };
  readonly quality: {
    readonly minimumWetting: number;
    readonly minimumCoverage: number;
    readonly minimumPositionAccuracy: number;
  };
  readonly movement: {
    readonly coolingMoveThreshold: number;
    readonly padLateralMovementLimit: number;
  };
  readonly insulation: {
    readonly damageAfterSeconds: number;
  };
}

/**
 * Состояние только расчётной модели. Здесь нет React, Three.js или объектов сцены.
 * Все величины нормированы и предназначены для учебной симуляции.
 */
export interface SimulationState {
  readonly tick: number;
  readonly thermalState: number;
  readonly tipSolderVolume: number;
  readonly solderVolume: number;
  readonly wetting: number;
  readonly coverage: number;
  readonly overheatExposure: number;
  readonly insulationContactSeconds: number;
  readonly jointAttempted: boolean;
  readonly jointSolid: boolean;
  readonly disturbedJoint: boolean;
  readonly bridgeDetected: boolean;
  readonly boardOverheated: boolean;
  readonly padDamage: boolean;
  readonly insulationDamage: boolean;
  readonly defects: readonly DefectCode[];
}

/** Контакты и изменения за один фиксированный такт. */
export interface SimulationInput {
  readonly ironContact: IronContact;
  readonly solderContact: SolderContact;
  readonly feedActive: boolean;
  readonly boardFixed: boolean;
  readonly padClean: boolean;
  readonly padTinned: boolean;
  readonly wireTinned: boolean;
  readonly strayStrandContact: boolean;
  readonly wirePositionAccuracy: number;
  readonly tipClean: boolean;
  readonly tipTinned: boolean;
  readonly tipSuitability: number;
  readonly additionalFluxApplied: boolean;
  readonly geometryAllowsBridge: boolean;
  readonly wireMovement: number;
  readonly padLateralMovement: number;
}

export function createDefaultInput(): SimulationInput {
  return {
    ironContact: "none",
    solderContact: "none",
    feedActive: false,
    boardFixed: true,
    padClean: true,
    padTinned: true,
    wireTinned: true,
    strayStrandContact: false,
    wirePositionAccuracy: 1,
    tipClean: true,
    tipTinned: true,
    tipSuitability: 1,
    additionalFluxApplied: false,
    geometryAllowsBridge: true,
    wireMovement: 0,
    padLateralMovement: 0,
  };
}

export function createInitialSimulationState(): SimulationState {
  return {
    tick: 0,
    thermalState: 0,
    tipSolderVolume: 0,
    solderVolume: 0,
    wetting: 0,
    coverage: 0,
    overheatExposure: 0,
    insulationContactSeconds: 0,
    jointAttempted: false,
    jointSolid: false,
    disturbedJoint: false,
    bridgeDetected: false,
    boardOverheated: false,
    padDamage: false,
    insulationDamage: false,
    defects: [],
  };
}
