import { useCallback, useMemo, useRef, useState } from "react";
import { clampToAssemblyTable, type DronePartId } from "../../../features/free-assembly/free-assembly.js";
import type { Point3 } from "../config/flight-stacks";

/** Pointer travel in CSS pixels that turns a press on a part into a drag. */
export const DRAG_START_THRESHOLD_PX = 5;
const DRAG_LIFT = 0.35;

export interface TablePoint {
  x: number;
  z: number;
}

export interface ClientPoint {
  x: number;
  y: number;
}

export interface AssemblyDragState {
  id: DronePartId;
  /** Where the part was lifted; the live position during a drag is only in dragRef. */
  position: Point3;
  offsetX: number;
  offsetZ: number;
  start: ClientPoint;
  /** False while the press has not travelled past the drag threshold yet. */
  moved: boolean;
}

export interface AssemblyDragCallbacks {
  onBegin: (id: DronePartId, position: Point3, pointer: TablePoint, client: ClientPoint) => void;
  onMove: (point: TablePoint, client: ClientPoint) => void;
  onEnd: () => void;
  onCancel: () => void;
}

/** Shared press → drag → drop state for every part on the workbench; a press without travel selects the part. */
export function useAssemblyDrag(onDrop: (id: DronePartId, point: TablePoint) => void, onSelect: (id: DronePartId) => void) {
  const [drag, setDrag] = useState<AssemblyDragState | null>(null);
  const dragRef = useRef<AssemblyDragState | null>(null);

  const update = useCallback((next: AssemblyDragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);
  const finish = useCallback(() => {
    update(null);
    document.body.style.cursor = "default";
  }, [update]);

  const callbacks = useMemo<AssemblyDragCallbacks>(() => ({
    onBegin: (id, position, pointer, client) => {
      update({
        id,
        position: [position[0], position[1] + DRAG_LIFT, position[2]],
        offsetX: position[0] - pointer.x,
        offsetZ: position[2] - pointer.z,
        start: client,
        moved: false,
      });
    },
    onMove: (point, client) => {
      const current = dragRef.current;
      if (!current) return;
      if (!current.moved && Math.hypot(client.x - current.start.x, client.y - current.start.y) < DRAG_START_THRESHOLD_PX) return;
      const { x, z } = clampToAssemblyTable({ x: point.x + current.offsetX, z: point.z + current.offsetZ });
      const next: AssemblyDragState = { ...current, moved: true, position: [x, current.position[1], z] };
      // Re-rendering the scene on every pointer move costs a whole frame; the lifted part follows dragRef in useFrame instead.
      if (current.moved) dragRef.current = next;
      else update(next);
    },
    onEnd: () => {
      const current = dragRef.current;
      if (!current) return;
      if (current.moved) onDrop(current.id, { x: current.position[0], z: current.position[2] });
      else onSelect(current.id);
      finish();
    },
    onCancel: finish,
  }), [finish, onDrop, onSelect, update]);

  return { drag, dragRef, callbacks };
}
