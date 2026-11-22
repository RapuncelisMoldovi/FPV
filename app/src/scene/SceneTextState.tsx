import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { PerspectiveCamera, Raycaster, Vector2, Vector3, type Camera, type Object3D } from "three";
import { DRONE_PART_IDS, DRONE_PART_LAYOUT, type DronePartId } from "../../../features/free-assembly/free-assembly.js";
import type { Point3 } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";

interface ScreenPoint {
  x: number;
  y: number;
}

interface PartScreenState {
  installed: boolean;
  locked: boolean;
  mount: string | null;
  point: ScreenPoint;
  onScreen: boolean;
  /** Overlay element under the point, or null when the canvas receives the pointer there. */
  coveredBy: string | null;
  /** Nearest part hit by a ray through the point; another id means that part would be grabbed instead. */
  topPart: DronePartId | null;
}

declare global {
  interface Window {
    render_scene_to_text?: () => string;
    project_scene_point?: (point: Point3) => ScreenPoint;
  }
}

/** Exposes the scene as text for automated checks: where each part is on screen and what would receive a pointer there. */
export function SceneTextState() {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const canvas = useThree((state) => state.gl.domElement);

  useEffect(() => {
    const project = (point: Point3): ScreenPoint => projectToClient(new Vector3(...point), camera, canvas);
    window.project_scene_point = project;
    window.render_scene_to_text = () => {
      const { assembly, activePartId, selectedWireId } = useFreeAssemblyStore.getState();
      const groups = collectPartGroups(scene);
      const parts = Object.fromEntries(DRONE_PART_IDS.map((id) => {
        const part = assembly.parts[id];
        const group = groups.get(id);
        const point = group ? projectToClient(group.localToWorld(partHitCenter(id)), camera, canvas) : { x: Number.NaN, y: Number.NaN };
        const state: PartScreenState = {
          installed: part.installed,
          locked: Boolean(part.installed && part.locked),
          mount: part.mountId ?? null,
          point,
          onScreen: isInside(point, canvas.getBoundingClientRect()),
          coveredBy: describeCover(point, canvas),
          topPart: findTopPart(point, camera, scene, canvas),
        };
        return [id, state];
      }));
      return JSON.stringify({
        coordinates: "point — пиксели окна (clientX/clientY), начало в левом верхнем углу, y вниз",
        camera: describeCamera(camera),
        poweredOn: assembly.poweredOn,
        testingMotorId: assembly.testingMotorId,
        motorDirections: assembly.motorDirections,
        motorDirectionChecks: assembly.motorDirectionChecks,
        activePartId,
        selectedWireId,
        parts,
      });
    };
    return () => {
      delete window.render_scene_to_text;
      delete window.project_scene_point;
    };
  }, [camera, scene, canvas]);

  return null;
}

function describeCamera(camera: Camera) {
  const perspective = camera instanceof PerspectiveCamera ? camera : null;
  return {
    position: camera.position.toArray(),
    quaternion: camera.quaternion.toArray(),
    fov: perspective?.fov ?? null,
    near: perspective?.near ?? null,
    far: perspective?.far ?? null,
  };
}

function partHitCenter(id: DronePartId): Vector3 {
  const { ghostCenter, target } = DRONE_PART_LAYOUT[id];
  return new Vector3(ghostCenter[0] - target[0], ghostCenter[1] - target[1], ghostCenter[2] - target[2]);
}

function collectPartGroups(scene: Object3D): Map<DronePartId, Object3D> {
  const groups = new Map<DronePartId, Object3D>();
  scene.traverse((object) => {
    const id = object.userData.partId as DronePartId | undefined;
    if (id && !groups.has(id)) groups.set(id, object);
  });
  return groups;
}

function projectToClient(world: Vector3, camera: Camera, canvas: HTMLCanvasElement): ScreenPoint {
  const ndc = world.clone().project(camera);
  const bounds = canvas.getBoundingClientRect();
  return {
    x: Math.round((bounds.left + ((ndc.x + 1) / 2) * bounds.width) * 10) / 10,
    y: Math.round((bounds.top + ((1 - ndc.y) / 2) * bounds.height) * 10) / 10,
  };
}

function isInside(point: ScreenPoint, bounds: DOMRect): boolean {
  return point.x >= bounds.left && point.x <= bounds.right && point.y >= bounds.top && point.y <= bounds.bottom;
}

function describeCover(point: ScreenPoint, canvas: HTMLCanvasElement): string | null {
  if (!Number.isFinite(point.x)) return null;
  const element = document.elementFromPoint(point.x, point.y);
  if (!element || element === canvas) return null;
  const owner = element.closest("[id], [class]") ?? element;
  return owner.id ? `#${owner.id}` : `.${String(owner.getAttribute("class")).trim().split(/\s+/).join(".")}`;
}

function findTopPart(point: ScreenPoint, camera: Camera, scene: Object3D, canvas: HTMLCanvasElement): DronePartId | null {
  if (!Number.isFinite(point.x)) return null;
  const bounds = canvas.getBoundingClientRect();
  const ndc = new Vector2(((point.x - bounds.left) / bounds.width) * 2 - 1, -((point.y - bounds.top) / bounds.height) * 2 + 1);
  const raycaster = new Raycaster();
  raycaster.setFromCamera(ndc, camera);
  for (const hit of raycaster.intersectObjects(scene.children, true)) {
    let object: Object3D | null = hit.object;
    while (object && !object.userData.partId) object = object.parent;
    if (object) return object.userData.partId as DronePartId;
  }
  return null;
}
