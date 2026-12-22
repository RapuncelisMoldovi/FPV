import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Object3D } from "three";
import { DRONE_PART_LABELS, DRONE_PART_LAYOUT, type DronePartId } from "../../../features/free-assembly/free-assembly.js";
import { selectSolderViewClear, useFreeAssemblyStore } from "../store/free-assembly-store";
import type { AssemblyDragState } from "./use-assembly-drag";

export interface PartLabelElements {
  selected: HTMLSpanElement | null;
  hovered: HTMLSpanElement | null;
}

type SetPartLabelElement = (selected: boolean, element: HTMLSpanElement | null) => void;
type GetPartLabelElement = (selected: boolean) => HTMLSpanElement | null;

export function PartLabels({ setElement }: { setElement: SetPartLabelElement }) {
  const activePartId = useFreeAssemblyStore((state) => state.activePartId);
  return (
    <>
      <PartLabel selected setElement={setElement} />
      <PartLabel selected={false} setElement={setElement} />
      <span className="sr-only" role="status">{activePartId ? `Выбрана деталь: ${DRONE_PART_LABELS[activePartId]}` : ""}</span>
    </>
  );
}

function PartLabel({ selected, setElement }: { selected: boolean; setElement: SetPartLabelElement }) {
  const activePartId = useFreeAssemblyStore((state) => state.activePartId);
  const hoveredPartId = useFreeAssemblyStore((state) => state.hoveredPartId);
  const id = selected ? activePartId : hoveredPartId && hoveredPartId !== activePartId ? hoveredPartId : null;
  return (
    <span
      ref={(element) => setElement(selected, element)}
      aria-hidden="true"
      hidden
      className={selected ? "part-label selected" : "part-label"}
      data-part-label={id ?? undefined}
    >
      {id ? DRONE_PART_LABELS[id] : ""}
    </span>
  );
}

interface SceneBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function PartLabelProjection({ drag, getElement }: { drag: AssemblyDragState | null; getElement: GetPartLabelElement }) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const groups = useRef(new Map<DronePartId, Object3D | null>());
  const bounds = useRef<SceneBounds>({ x: 0, y: 0, width: 1, height: 1 });
  const transforms = useRef(new WeakMap<HTMLElement, string>());
  const parts = useFreeAssemblyStore((state) => state.assembly.parts);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const solderView = useFreeAssemblyStore(selectSolderViewClear);

  useEffect(() => { groups.current.clear(); }, [parts, stackLayers, solderView]);

  useEffect(() => {
    const canvas = gl.domElement;
    const sceneElement = canvas.closest(".free-drone-scene");
    if (!sceneElement) return;
    const updateBounds = () => {
      const canvasBounds = canvas.getBoundingClientRect();
      const sceneBounds = sceneElement.getBoundingClientRect();
      bounds.current = {
        x: canvasBounds.left - sceneBounds.left,
        y: canvasBounds.top - sceneBounds.top,
        width: canvasBounds.width,
        height: canvasBounds.height,
      };
    };
    updateBounds();
    const observer = new ResizeObserver(updateBounds);
    observer.observe(canvas);
    observer.observe(sceneElement);
    return () => observer.disconnect();
  }, [gl]);

  useFrame(() => {
    const state = useFreeAssemblyStore.getState();
    const currentSolderView = selectSolderViewClear(state);
    const ids = [state.activePartId, state.hoveredPartId && state.hoveredPartId !== state.activePartId ? state.hoveredPartId : null] as const;
    for (const [index, id] of ids.entries()) {
      const element = getElement(index === 0);
      if (!element) continue;
      if (!id) {
        element.hidden = true;
        continue;
      }
      if (!groups.current.has(id)) groups.current.set(id, findPartGroup(scene, id));
      const group = groups.current.get(id);
      const lifted = drag?.id === id && drag.moved;
      const quiet = (id === "stack.fc" || id === "stack.esc") && currentSolderView;
      const hidden = !group || Boolean(lifted) || quiet;
      element.hidden = hidden;
      if (hidden || !group) continue;
      const part = state.assembly.parts[id];
      const layout = DRONE_PART_LAYOUT[id];
      const point = labelPosition(group, layout, part.installed ? 1 : layout.tableScale).project(camera);
      const { x, y, width, height } = bounds.current;
      const transform = `translate(${x + ((point.x + 1) / 2) * width}px, ${y + ((1 - point.y) / 2) * height}px) translate(-50%, -50%)`;
      if (transforms.current.get(element) !== transform) {
        element.style.transform = transform;
        transforms.current.set(element, transform);
      }
    }
  });

  return null;
}

function findPartGroup(scene: Object3D, id: DronePartId): Object3D | null {
  let found: Object3D | null = null;
  scene.traverse((object) => {
    if (!found && object.userData.partId === id) found = object;
  });
  return found;
}

function labelPosition(group: Object3D, layout: (typeof DRONE_PART_LAYOUT)[DronePartId], scale: number): Vector3 {
  const { ghostCenter, target, ghostSize } = layout;
  group.updateWorldMatrix(true, false);
  const point = group.localToWorld(new Vector3(ghostCenter[0] - target[0], ghostCenter[1] - target[1], ghostCenter[2] - target[2]));
  point.y += ghostSize[1] / 2 * scale + 0.3;
  return point;
}
