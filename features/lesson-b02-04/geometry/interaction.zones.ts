export interface PlanarPoint {
  readonly x: number;
  readonly z: number;
}

export type SpatialPoint = readonly [number, number, number];
export type PlanarLike = PlanarPoint | SpatialPoint;
export type IronZone = "stand" | "pad" | "joint" | "insulation" | "other";
export type SolderZone = "joint" | "adjacentPad" | "tip" | "other";

export const WORKBENCH_BOUNDS = {
  minX: -4,
  maxX: 4,
  minZ: -2.5,
  maxZ: 2.5,
} as const;

export const CONTACT_ZONES = {
  joint: { x: -0.64, z: 1.73, radius: 0.42 },
  pad: { x: -0.64, z: 1.48, radius: 0.25 },
  adjacentPad: { x: -0.38, z: 1.73, radius: 0.5 },
  insulation: { x: -0.64, z: 2.68, radius: 0.36 },
  stand: { x: 3.1, z: 1.45, radius: 0.75 },
  boardMount: { x: 0, z: 0, radius: 0.8 },
  tip: { radius: 0.45 },
} as const;

function toPlanar(point: PlanarLike): PlanarPoint {
  return Array.isArray(point) ? { x: point[0], z: point[2] } : point as PlanarPoint;
}

export function distance2D(a: PlanarLike, b: PlanarLike): number {
  const first = toPlanar(a);
  const second = toPlanar(b);
  return Math.hypot(first.x - second.x, first.z - second.z);
}

function inside(point: PlanarLike, zone: { readonly x: number; readonly z: number; readonly radius: number }): boolean {
  return distance2D(point, zone) <= zone.radius;
}

export function clampToWorkbench<T extends PlanarLike>(point: T): T {
  const planar = toPlanar(point);
  const x = Math.min(WORKBENCH_BOUNDS.maxX, Math.max(WORKBENCH_BOUNDS.minX, planar.x));
  const z = Math.min(WORKBENCH_BOUNDS.maxZ, Math.max(WORKBENCH_BOUNDS.minZ, planar.z));
  if (Array.isArray(point)) return [x, point[1], z] as unknown as T;
  return { ...point, x, z };
}

export function getIronZone(point: PlanarLike): IronZone {
  if (inside(point, CONTACT_ZONES.stand)) return "stand";
  if (inside(point, CONTACT_ZONES.joint)) return "joint";
  if (inside(point, CONTACT_ZONES.insulation)) return "insulation";
  if (inside(point, CONTACT_ZONES.pad)) return "pad";
  return "other";
}

export function getSolderZone(point: PlanarLike, ironPoint: PlanarLike): SolderZone {
  if (inside(point, CONTACT_ZONES.joint)) return "joint";
  if (inside(point, CONTACT_ZONES.adjacentPad)) return "adjacentPad";
  if (distance2D(point, ironPoint) <= CONTACT_ZONES.tip.radius) return "tip";
  return "other";
}

export function getWirePositionAccuracy(point: PlanarLike, target: PlanarLike = CONTACT_ZONES.joint): number {
  const distance = distance2D(point, target);
  const perfectRadius = 0.18;
  const maximumRadius = 0.75;
  if (distance <= perfectRadius) return 1;
  if (distance >= maximumRadius) return 0;
  return 1 - (distance - perfectRadius) / (maximumRadius - perfectRadius);
}

export function getBoardPositionAccuracy(point: PlanarLike): number {
  const distance = distance2D(point, CONTACT_ZONES.boardMount);
  const perfectRadius = 0.2;
  const maximumRadius = CONTACT_ZONES.boardMount.radius;
  if (distance <= perfectRadius) return 1;
  if (distance >= maximumRadius) return 0;
  return 1 - (distance - perfectRadius) / (maximumRadius - perfectRadius);
}
