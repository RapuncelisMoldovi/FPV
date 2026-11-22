import { DRONE_PART_LAYOUT, MOTOR_PART_IDS } from "../../../features/free-assembly/free-assembly.js";
import type { Point3 } from "../config/flight-stacks";

export const MOTOR_POSITIONS: Point3[] = MOTOR_PART_IDS.map((id) => DRONE_PART_LAYOUT[id].target);

/**
 * The three phase leads of a motor: short stubs that leave the base toward the frame centre.
 * They belong to the motor model, and the wire that gets soldered continues from the end of each one,
 * so a motor never shows two sets of wires.
 */
export const MOTOR_LEAD = { spacing: 0.085, height: 0.02, start: 0.57, end: 0.99, radius: 0.036 } as const;

/** Unit vector from a motor toward the frame centre, in the horizontal plane. */
export function getMotorInward(motorIndex: number): [number, number] {
  const [x, , z] = MOTOR_POSITIONS[motorIndex]!;
  const length = Math.hypot(x, z);
  return [-x / length, -z / length];
}

/** World position of the free end of a phase lead on an installed motor. */
export function getMotorLeadEnd(motorIndex: number, phaseIndex: number): Point3 {
  const [x, y, z] = MOTOR_POSITIONS[motorIndex]!;
  const [inwardX, inwardZ] = getMotorInward(motorIndex);
  const lateral = (phaseIndex - 1) * MOTOR_LEAD.spacing;
  // The motor model is turned about the vertical axis so that its local +z points along `inward`.
  return [x + lateral * inwardZ + MOTOR_LEAD.end * inwardX, y + MOTOR_LEAD.height, z - lateral * inwardX + MOTOR_LEAD.end * inwardZ];
}
