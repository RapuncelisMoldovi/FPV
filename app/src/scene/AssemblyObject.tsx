import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { BoxGeometry, DoubleSide, EdgesGeometry, Group, MathUtils, Plane, Raycaster, Vector2, Vector3 } from "three";
import { DRONE_PART_LABELS, DRONE_PART_LAYOUT, getInstalledTarget, type DronePartId } from "../../../features/free-assembly/free-assembly.js";
import type { Point3 } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { DRAG_START_THRESHOLD_PX, type AssemblyDragCallbacks, type AssemblyDragState } from "./use-assembly-drag";

function PartReveal({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useFrame((_, delta) => {
    if (!group.current) return;
    if (reducedMotion) {
      group.current.scale.setScalar(1);
      group.current.position.y = 0;
      return;
    }
    const scale = MathUtils.damp(group.current.scale.x, 1, 10, delta);
    group.current.scale.setScalar(scale);
    group.current.position.y = MathUtils.damp(group.current.position.y, 0, 10, delta);
  });
  return <group ref={group} scale={0.86} position={[0, 0.45, 0]}>{children}</group>;
}

export function AssemblyDropTarget({ id }: { id: DronePartId }) {
  const { ghostCenter, ghostSize, ghostRotationY = 0 } = DRONE_PART_LAYOUT[id];
  return (
    <mesh position={ghostCenter} rotation={[0, ghostRotationY, 0]}>
      <boxGeometry args={ghostSize} />
      <meshBasicMaterial color="#c8f57a" transparent opacity={0.24} wireframe depthWrite={false} />
    </mesh>
  );
}

const HOVER_COLOR = "#f0d98a";
const SELECTED_COLOR = "#c8f57a";
const ignoreRaycast = () => null;

/** Outline around a part: thin while the pointer or focus is on it, filled once it is the selected part. */
function PartHighlight({ center, size, rotationY, selected }: { center: Point3; size: Point3; rotationY: number; selected: boolean }) {
  const edges = useMemo(() => {
    const box = new BoxGeometry(size[0] * 1.06, size[1] * 1.06, size[2] * 1.06);
    const geometry = new EdgesGeometry(box);
    box.dispose();
    return geometry;
  }, [size]);
  useEffect(() => () => edges.dispose(), [edges]);
  const color = selected ? SELECTED_COLOR : HOVER_COLOR;
  return (
    <group position={center} rotation={[0, rotationY, 0]} userData={{ partHighlight: selected ? "selected" : "hovered" }}>
      <lineSegments geometry={edges} raycast={ignoreRaycast} renderOrder={5}>
        <lineBasicMaterial color={color} transparent opacity={selected ? 1 : 0.8} depthTest={false} />
      </lineSegments>
      {selected && (
        <mesh raycast={ignoreRaycast}>
          <boxGeometry args={[size[0] * 1.06, size[1] * 1.06, size[2] * 1.06]} />
          <meshBasicMaterial color={color} transparent opacity={0.08} depthWrite={false} side={DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

interface AssemblyObjectProps {
  id: DronePartId;
  drag: AssemblyDragState | null;
  dragRef: { current: AssemblyDragState | null };
  callbacks: AssemblyDragCallbacks;
  /** Lets presses on inspectable board components through instead of grabbing the installed part. */
  yieldToComponents?: boolean;
  /** Called when a locked part, which cannot be grabbed, is clicked. */
  onSelect: (id: DronePartId) => void;
  /** Leaves the part out of the scene, including its hit box and name. */
  concealed?: boolean;
  /** Keeps the mesh, but drops the floating name that would cover the board. */
  quiet?: boolean;
  children: ReactNode;
}

/** A workbench part: rests on the table or its mount, can be grabbed unless installed and locked. */
export function AssemblyObject({ id, drag, dragRef, callbacks, yieldToComponents = false, onSelect, concealed = false, quiet = false, children }: AssemblyObjectProps) {
  const gl = useThree((state) => state.gl);
  const groupRef = useRef<Group>(null);
  const part = useFreeAssemblyStore((state) => state.assembly.parts[id]);
  const { installed, locked, orientation = 0 } = part;
  const hovered = useFreeAssemblyStore((state) => state.hoveredPartId === id);
  const selected = useFreeAssemblyStore((state) => state.activePartId === id);
  const hoverPart = useFreeAssemblyStore((state) => state.hoverPart);
  const layout = DRONE_PART_LAYOUT[id];
  const lifted = drag?.id === id && drag.moved;
  const restPosition = installed ? getInstalledTarget(part, id) : layout.table;
  const position = lifted ? drag.position : restPosition;
  const scale = lifted || installed ? 1 : layout.tableScale;
  const grabbable = !installed || !locked;
  useFrame(() => {
    const live = dragRef.current;
    if (!lifted || !groupRef.current || live?.id !== id) return;
    groupRef.current.position.set(...live.position);
  });
  const hitCenter: Point3 = [
    layout.ghostCenter[0] - layout.target[0],
    layout.ghostCenter[1] - layout.target[1],
    layout.ghostCenter[2] - layout.target[2],
  ];

  const yields = (event: ThreeEvent<MouseEvent>) => yieldToComponents && installed && event.intersections.some((hit) => hit.object.userData.componentId);
  const click = (event: ThreeEvent<MouseEvent>) => {
    if (quiet || grabbable || event.delta > DRAG_START_THRESHOLD_PX || yields(event)) return;
    if (event.intersections.some((hit) => hit.object.userData.wiringTarget || hit.object.userData.harnessHandle || hit.object.userData.harnessMarker)) return;
    event.stopPropagation();
    onSelect(id);
  };
  const pointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (!grabbable || yields(event)) return;
    event.stopPropagation();
    gl.domElement.setPointerCapture(event.pointerId);
    const centerPlane = new Plane(new Vector3(0, 1, 0), -restPosition[1]);
    const planePoint = event.ray.intersectPlane(centerPlane, new Vector3());
    callbacks.onBegin(
      id,
      [...restPosition],
      planePoint ? { x: planePoint.x, z: planePoint.z } : { x: event.point.x, z: event.point.z },
      { x: event.clientX, y: event.clientY },
    );
    document.body.style.cursor = "grabbing";
  };
  if (concealed) return null;
  return (
    <group
      ref={groupRef}
      position={position}
      rotation={[0, MathUtils.degToRad(orientation), 0]}
      scale={scale}
      onClick={click}
      onPointerDown={pointerDown}
      onPointerOver={(event) => {
        if (drag) return;
        // Only the part nearest to the pointer is highlighted, not everything behind it.
        event.stopPropagation();
        hoverPart(id);
        if (grabbable) document.body.style.cursor = "grab";
      }}
      onPointerOut={() => {
        if (useFreeAssemblyStore.getState().hoveredPartId === id) hoverPart(null);
        if (!drag) document.body.style.cursor = "default";
      }}
      userData={{ partId: id, installed, locked }}
    >
      <PartReveal>{children}</PartReveal>
      {!quiet && (hovered || selected) && !lifted && <PartHighlight center={hitCenter} size={layout.ghostSize} rotationY={layout.ghostRotationY ?? 0} selected={selected} />}
      {!quiet && (hovered || selected) && !lifted && (
        <Html position={[hitCenter[0], hitCenter[1] + layout.ghostSize[1] / 2 + 0.3, hitCenter[2]]} center zIndexRange={[4, 0]} style={{ pointerEvents: "none" }}>
          <span className={selected ? "part-label selected" : "part-label"} data-part-label={id}>{DRONE_PART_LABELS[id]}</span>
        </Html>
      )}
      {!installed && (
        <mesh position={hitCenter} rotation={[0, layout.ghostRotationY ?? 0, 0]}>
          <boxGeometry args={layout.ghostSize} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} />
        </mesh>
      )}
    </group>
  );
}

export function AssemblyDragEvents({ active, dragRef, callbacks }: { active: boolean; dragRef: { current: AssemblyDragState | null }; callbacks: AssemblyDragCallbacks }) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const callbacksRef = useRef(callbacks);
  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    if (!active) return;
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const plane = new Plane(new Vector3(0, 1, 0), 0);
    const intersection = new Vector3();
    const move = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      event.preventDefault();
      const bounds = gl.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      plane.constant = -current.position[1];
      if (raycaster.ray.intersectPlane(plane, intersection)) {
        callbacksRef.current.onMove({ x: intersection.x, z: intersection.z }, { x: event.clientX, y: event.clientY });
      }
    };
    const finish = (event: PointerEvent) => {
      callbacksRef.current.onEnd();
      if (gl.domElement.hasPointerCapture(event.pointerId)) gl.domElement.releasePointerCapture(event.pointerId);
    };
    const cancel = (event: PointerEvent) => {
      callbacksRef.current.onCancel();
      if (gl.domElement.hasPointerCapture(event.pointerId)) gl.domElement.releasePointerCapture(event.pointerId);
    };
    gl.domElement.addEventListener("pointermove", move);
    gl.domElement.addEventListener("pointerup", finish);
    gl.domElement.addEventListener("pointercancel", cancel);
    return () => {
      gl.domElement.removeEventListener("pointermove", move);
      gl.domElement.removeEventListener("pointerup", finish);
      gl.domElement.removeEventListener("pointercancel", cancel);
    };
  }, [active, camera, dragRef, gl]);
  return null;
}
