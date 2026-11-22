import { useFrame, useThree } from "@react-three/fiber";
import { Vector3, type Object3D } from "three";
import { DRONE_PART_LABELS, DRONE_PART_LAYOUT, type DronePartId } from "../../../features/free-assembly/free-assembly.js";
import { selectSolderViewClear, useFreeAssemblyStore } from "../store/free-assembly-store";
import type { AssemblyDragState } from "./use-assembly-drag";

export function PartLabels() {
  return (
    <>
      <PartLabel selected />
      <PartLabel selected={false} />
    </>
  );
}

function PartLabel({ selected }: { selected: boolean }) {
  const activePartId = useFreeAssemblyStore((state) => state.activePartId);
  const hoveredPartId = useFreeAssemblyStore((state) => state.hoveredPartId);
  const id = selected ? activePartId : hoveredPartId && hoveredPartId !== activePartId ? hoveredPartId : null;
  return (
    <span hidden className={selected ? "part-label selected" : "part-label"} data-part-label={id ?? undefined}>
      {id ? DRONE_PART_LABELS[id] : ""}
    </span>
  );
}

export function PartLabelProjection({ drag }: { drag: AssemblyDragState | null }) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);

  useFrame(() => {
    const state = useFreeAssemblyStore.getState();
    const solderView = selectSolderViewClear(state);
    const ids = [state.activePartId, state.hoveredPartId && state.hoveredPartId !== state.activePartId ? state.hoveredPartId : null];
    for (const id of ids) {
      if (!id) continue;
      const element = document.querySelector<HTMLElement>(`.part-label[data-part-label="${id}"]`);
      if (!element) continue;
      const group = findPartGroup(scene, id);
      const lifted = drag?.id === id && drag.moved;
      const quiet = (id === "stack.fc" || id === "stack.esc") && solderView;
      element.hidden = !group || Boolean(lifted) || quiet;
      if (!group || lifted || quiet) continue;
      const part = state.assembly.parts[id];
      const layout = DRONE_PART_LAYOUT[id];
      const point = labelPosition(group, layout, part.installed ? 1 : layout.tableScale).project(camera);
      const bounds = gl.domElement.getBoundingClientRect();
      const sceneBounds = gl.domElement.closest(".free-drone-scene")!.getBoundingClientRect();
      element.style.left = `${bounds.left + ((point.x + 1) / 2) * bounds.width - sceneBounds.left}px`;
      element.style.top = `${bounds.top + ((1 - point.y) / 2) * bounds.height - sceneBounds.top}px`;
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
