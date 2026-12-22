import { useEffect, useMemo, useRef, useState } from "react";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import { CatmullRomCurve3, Plane, Raycaster, TubeGeometry, Vector2, Vector3 } from "three";
import {
  HARNESS_IDS,
  HARNESS_MARKER_HEIGHT,
  HARNESS_ROUTES,
  getHarnessBlockReason,
  getHarnessHandleHome,
  getHarnessRoute,
  resolveHarnessDrop,
  type HarnessId,
  type HarnessRoute,
} from "../../../features/free-assembly/free-assembly.js";
import type { Point3 } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { SceneHtml } from "./SceneHtml";
import type { TablePoint } from "./use-assembly-drag";

const MARKER_COLOR = "#d7b75d";
const SELECTED_COLOR = "#c8f57a";

/** Where a harness leaves its part and where it reaches the board, for drawing route previews. */
export interface HarnessEndpoints {
  from: Point3;
  to: Point3;
}

/** Zip ties on every harness that has been fixed to the frame. */
export function HarnessTies() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  return (
    <group userData={{ harnessTies: true }}>
      {HARNESS_IDS.map((id) => {
        const route = assembly.harnesses[id].tied ? getHarnessRoute(assembly, id) : null;
        if (!route) return null;
        return (
          <mesh key={id} position={route.anchor} rotation={[0, Math.atan2(route.anchor[0], route.anchor[2]), 0]}>
            <torusGeometry args={[0.1, 0.022, 8, 20]} />
            <meshStandardMaterial color="#e8ece9" roughness={0.6} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Thin ghost of the path a harness would take along one route. */
function RoutePreview({ endpoints, anchor, selected }: { endpoints: HarnessEndpoints; anchor: Point3; selected: boolean }) {
  const { from, to } = endpoints;
  const geometry = useMemo(() => new TubeGeometry(new CatmullRomCurve3([
    new Vector3(...from),
    new Vector3(...anchor),
    new Vector3(...to),
  ]), 28, selected ? 0.03 : 0.02, 6, false), [anchor, from, selected, to]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color={selected ? SELECTED_COLOR : MARKER_COLOR} transparent opacity={selected ? 0.9 : 0.55} depthWrite={false} />
    </mesh>
  );
}

interface HarnessRouteMarkersProps {
  endpoints: HarnessEndpoints | null;
  onDraggingChange: (id: HarnessId | null) => void;
  /** Reports the numbered route under the pointer so the scene can name it. */
  onHoverChange: (label: string | null) => void;
}

/** Numbered route markers of the active harness and the point that is dragged onto one of them. */
export function HarnessRouteMarkers({ endpoints, onDraggingChange, onHoverChange }: HarnessRouteMarkersProps) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const activeHarnessId = useFreeAssemblyStore((state) => state.activeHarnessId);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const setHarnessRoute = useFreeAssemblyStore((state) => state.setHarnessRoute);
  const [dragPoint, setDragPoint] = useState<TablePoint | null>(null);
  const dragPointRef = useRef<TablePoint | null>(null);
  const dragging = dragPoint !== null;
  const id = activeHarnessId;
  const available = id !== null && !assembly.harnesses[id].tied && getHarnessBlockReason(assembly, id) === null;

  useEffect(() => {
    if (!available) onHoverChange(null);
  }, [available, id, onHoverChange]);

  useEffect(() => {
    if (!dragging || !id) return;
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const plane = new Plane(new Vector3(0, 1, 0), -HARNESS_MARKER_HEIGHT);
    const intersection = new Vector3();
    const move = (event: PointerEvent) => {
      event.preventDefault();
      const bounds = gl.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      if (!raycaster.ray.intersectPlane(plane, intersection)) return;
      dragPointRef.current = { x: intersection.x, z: intersection.z };
      setDragPoint(dragPointRef.current);
    };
    const finish = (event: PointerEvent) => {
      const point = dragPointRef.current;
      if (point && event.type === "pointerup") setHarnessRoute(id, resolveHarnessDrop(id, point));
      dragPointRef.current = null;
      setDragPoint(null);
      onDraggingChange(null);
      document.body.style.cursor = "default";
      if (gl.domElement.hasPointerCapture(event.pointerId)) gl.domElement.releasePointerCapture(event.pointerId);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
    };
  }, [camera, dragging, gl, id, onDraggingChange, setHarnessRoute]);

  if (!id || !available) return null;
  const route = getHarnessRoute(assembly, id);
  const rest = route ? route.anchor : getHarnessHandleHome(id);
  const handle = dragPoint ?? { x: rest[0], z: rest[2] };
  const hovered = dragPoint ? resolveHarnessDrop(id, dragPoint) : null;
  const describe = (option: HarnessRoute, index: number) => `Маршрут ${index + 1} · ${option.label}`;

  const beginDrag = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    gl.domElement.setPointerCapture(event.pointerId);
    dragPointRef.current = handle;
    setDragPoint(handle);
    onDraggingChange(id);
    document.body.style.cursor = "grabbing";
  };

  return (
    <group userData={{ harnessRouting: id }}>
      {HARNESS_ROUTES[id].map((option, index) => {
        const [x, y, z] = option.anchor;
        const selected = route?.id === option.id;
        const color = selected ? SELECTED_COLOR : MARKER_COLOR;
        return (
          <group key={option.id}>
            {endpoints && <RoutePreview endpoints={endpoints} anchor={option.anchor} selected={selected} />}
            <mesh position={[x, (HARNESS_MARKER_HEIGHT + y) / 2, z]}>
              <cylinderGeometry args={[0.014, 0.014, HARNESS_MARKER_HEIGHT - y, 6]} />
              <meshBasicMaterial color={color} transparent opacity={0.6} depthWrite={false} />
            </mesh>
            <mesh position={[x, y, z]}>
              <sphereGeometry args={[0.07, 12, 8]} />
              <meshBasicMaterial color={color} />
            </mesh>
            {/* The drag point rests on the chosen marker, so that marker must not take the press away from it. */}
            <mesh
              position={[x, HARNESS_MARKER_HEIGHT, z]}
              userData={{ harnessMarker: option.id }}
              raycast={selected ? () => null : undefined}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setHarnessRoute(id, option.id);
              }}
              onPointerOver={() => {
                if (dragging) return;
                document.body.style.cursor = "pointer";
                onHoverChange(describe(option, index));
              }}
              onPointerOut={() => {
                if (dragging) return;
                document.body.style.cursor = "default";
                onHoverChange(null);
              }}
            >
              <sphereGeometry args={[0.24, 18, 12]} />
              <meshBasicMaterial color={color} transparent opacity={selected || hovered === option.id ? 0.4 : 0.16} depthWrite={false} />
            </mesh>
            <SceneHtml position={[x, HARNESS_MARKER_HEIGHT, z]} center zIndexRange={[4, 0]} className="harness-marker-label" wrapperClass="harness-marker-layer">
              <span className={selected ? "selected" : hovered === option.id ? "hovered" : undefined} title={describe(option, index)}>{index + 1}</span>
            </SceneHtml>
          </group>
        );
      })}
      <mesh
        position={[handle.x, HARNESS_MARKER_HEIGHT, handle.z]}
        userData={{ harnessHandle: id }}
        onPointerDown={beginDrag}
        onPointerOver={() => { if (!dragging) document.body.style.cursor = "grab"; }}
        onPointerOut={() => { if (!dragging) document.body.style.cursor = "default"; }}
      >
        <octahedronGeometry args={[0.3]} />
        <meshStandardMaterial color="#f2f5f3" emissive={SELECTED_COLOR} emissiveIntensity={0.45} roughness={0.4} />
      </mesh>
    </group>
  );
}
