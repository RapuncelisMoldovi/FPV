import type { SimulationProfile } from "./simulation.types.js";

/**
 * Только для разработки и модульных тестов. Это не рекомендации по температуре,
 * времени или количеству припоя для реальной пайки.
 */
export const DEVELOPMENT_PROFILE: SimulationProfile = {
  id: "wire-to-pad-development-v1",
  contentVersion: "0.1",
  ticksPerSecond: 60,
  contact: {
    partialContactFactor: 0.45,
    unpreparedTipFactor: 0.35,
  },
  thermal: {
    heatRate: 0.9,
    coolingRate: 0.45,
    wettingThreshold: 0.55,
    safeThermalLimit: 0.85,
    maximumThermalState: 1.5,
    overheatDefectLimit: 0.6,
    padDamageLimit: 1.2,
    solidificationThreshold: 0.25,
  },
  solder: {
    feedRate: 1,
    idealVolume: 1,
    acceptableVolumeRange: [0.75, 1.3],
    bridgeVolume: 1.6,
  },
  wetting: {
    rate: 1.2,
    additionalFluxRequired: false,
    withoutFluxFactor: 0.35,
  },
  quality: {
    minimumWetting: 0.75,
    minimumCoverage: 0.6,
    minimumPositionAccuracy: 0.8,
  },
  movement: {
    coolingMoveThreshold: 0.08,
    padLateralMovementLimit: 0.12,
  },
  insulation: {
    damageAfterSeconds: 0.2,
  },
};

export function assertValidProfile(profile: SimulationProfile): void {
  const positiveValues: Array<[string, number]> = [
    ["ticksPerSecond", profile.ticksPerSecond],
    ["contact.partialContactFactor", profile.contact.partialContactFactor],
    ["contact.unpreparedTipFactor", profile.contact.unpreparedTipFactor],
    ["thermal.heatRate", profile.thermal.heatRate],
    ["thermal.coolingRate", profile.thermal.coolingRate],
    ["thermal.maximumThermalState", profile.thermal.maximumThermalState],
    ["solder.feedRate", profile.solder.feedRate],
    ["solder.idealVolume", profile.solder.idealVolume],
    ["wetting.rate", profile.wetting.rate],
    ["movement.coolingMoveThreshold", profile.movement.coolingMoveThreshold],
    ["movement.padLateralMovementLimit", profile.movement.padLateralMovementLimit],
    ["insulation.damageAfterSeconds", profile.insulation.damageAfterSeconds],
  ];

  for (const [name, value] of positiveValues) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`${name} must be a finite positive number`);
    }
  }

  const unitIntervalValues: Array<[string, number]> = [
    ["quality.minimumWetting", profile.quality.minimumWetting],
    ["quality.minimumCoverage", profile.quality.minimumCoverage],
    ["quality.minimumPositionAccuracy", profile.quality.minimumPositionAccuracy],
    ["wetting.withoutFluxFactor", profile.wetting.withoutFluxFactor],
  ];
  for (const [name, value] of unitIntervalValues) {
    if (!Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`${name} must be within [0, 1]`);
    }
  }

  const [minimumVolume, maximumVolume] = profile.solder.acceptableVolumeRange;
  if (minimumVolume < 0 || maximumVolume <= minimumVolume) {
    throw new Error("solder.acceptableVolumeRange must be an increasing non-negative range");
  }
  if (profile.solder.bridgeVolume <= maximumVolume) {
    throw new Error("solder.bridgeVolume must exceed the acceptable volume range");
  }
  if (profile.thermal.wettingThreshold >= profile.thermal.maximumThermalState) {
    throw new Error("thermal.wettingThreshold must be below maximumThermalState");
  }
  if (profile.thermal.safeThermalLimit >= profile.thermal.maximumThermalState) {
    throw new Error("thermal.safeThermalLimit must be below maximumThermalState");
  }
  if (profile.thermal.overheatDefectLimit >= profile.thermal.padDamageLimit) {
    throw new Error("thermal.overheatDefectLimit must be below padDamageLimit");
  }
}
