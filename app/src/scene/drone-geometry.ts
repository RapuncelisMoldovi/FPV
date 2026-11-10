import { DRONE_PART_LAYOUT, MOTOR_PART_IDS } from "../../../features/free-assembly/free-assembly.js";
import type { Point3 } from "../config/flight-stacks";

export const MOTOR_POSITIONS: Point3[] = MOTOR_PART_IDS.map((id) => DRONE_PART_LAYOUT[id].target);
