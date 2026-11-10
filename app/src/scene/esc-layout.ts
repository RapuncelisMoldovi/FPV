import { resolveBoardConnection, type FlightStackDefinition, type Point3 } from "../config/flight-stacks";
import type { DroneConnectionTarget } from "../config/drone-wiring";

export const ESC_OFFSET_Y = -0.68;
export const ESC_BOARD_SCALE = 0.78;
export const ESC_STACK_POSITION: Point3 = [0, 1.18, 0];

const phaseGroup = (x: number, centerZ: number): Point3[] => [-0.24, 0, 0.24].map((offset) => [x, 0.085, centerZ + offset]);

/** M1/M2 on the right and M3/M4 on the left, three phase pads per motor. */
export const ESC_MOTOR_PADS: Point3[][] = [
  phaseGroup(1.96, 1.08),
  phaseGroup(1.96, -1.08),
  phaseGroup(-1.96, 1.08),
  phaseGroup(-1.96, -1.08),
];

export const ESC_BATTERY_PADS: { positive: Point3; negative: Point3 } = {
  positive: [-0.52, 0.095, 1.94],
  negative: [0.52, 0.095, 1.94],
};

export function escPointToWorld(point: Point3): Point3 {
  return [
    ESC_STACK_POSITION[0] + point[0] * ESC_BOARD_SCALE,
    ESC_STACK_POSITION[1] + (ESC_OFFSET_Y + point[1]) * ESC_BOARD_SCALE,
    ESC_STACK_POSITION[2] + point[2] * ESC_BOARD_SCALE,
  ];
}

export function fcPointToWorld(point: Point3): Point3 {
  return [
    ESC_STACK_POSITION[0] + point[0] * ESC_BOARD_SCALE,
    ESC_STACK_POSITION[1] + point[1] * ESC_BOARD_SCALE,
    ESC_STACK_POSITION[2] + point[2] * ESC_BOARD_SCALE,
  ];
}

export function droneTargetToWorld(config: FlightStackDefinition, target: DroneConnectionTarget): Point3 {
  if (target.board === "fc") return fcPointToWorld(resolveBoardConnection(config, target));
  if (target.kind === "motor") return escPointToWorld(ESC_MOTOR_PADS[target.motorIndex]![target.phaseIndex]!);
  return escPointToWorld(ESC_BATTERY_PADS[target.polarity]);
}
