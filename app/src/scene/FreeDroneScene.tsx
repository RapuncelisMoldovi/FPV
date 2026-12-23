import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Eye, EyeOff, RotateCw } from "../components/icons";
import { Toggle, ToggleIcon } from "@ui-sdk/react/toggle";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { CatmullRomCurve3, DoubleSide, ExtrudeGeometry, MathUtils, Plane, Raycaster, Shape, TubeGeometry, Vector2, Vector3, type Object3D } from "three";
import {
  ASSEMBLY_TABLE_BOUNDS,
  DRONE_PART_IDS,
  DRONE_PART_LABELS,
  DRONE_PART_LAYOUT,
  FRAME_ARM_IDS,
  MOTOR_PART_IDS,
  type DronePartId,
  type MotorPartId,
  MOTOR_SPIN,
  PROPELLER_PART_IDS,
  PROPELLER_SPIN,
  getHarnessRoute,
  getHarnessWireIds,
  getPropellerOnMotor,
  getWireHarness,
  isDroneWireOwnerInstalled,
  isPropellerPartId,
  isStackInstalled,
  isStackSecured,
  isWireRouted,
  type HarnessId,
  type PropellerPartId,
} from "../../../features/free-assembly/free-assembly.js";
import { evaluateBattery } from "../../../features/battery/battery.js";
import { getProtectionCoatingVisual, type ProtectionCoatingVisual, type ProtectionMask } from "../../../features/free-assembly/protection.js";
import { getEquipmentOption } from "../config/drone-equipment";
import { getFlightStack, type Point3 } from "../config/flight-stacks";
import {
  droneTargetKey,
  getDroneTargetLabel,
  getDroneWireDefinitions,
  getWireTargetChoices,
  solderViewKeepsNode,
  type DroneWireDefinition,
  type SolderablePartId,
} from "../config/drone-wiring";
import { areStackLayersDocked, selectSolderViewClear, useFreeAssemblyStore, type StackLayer } from "../store/free-assembly-store";
import { useBatteryStore } from "../store/battery-store";
import { useProtectionStore } from "../store/protection-store";
import { useComponentStore } from "../store/component-store";
import { useStackStore } from "../store/stack-store";
import { ComponentPanel } from "../components/ComponentPanel";
import { PartOperationCard } from "../components/PartOperationCard";
import { SceneErrorBoundary } from "../components/SceneErrorBoundary";
import { FlightController } from "./FlightController";
import {
  CameraModule,
  CapacitorModule,
  FrameArm,
  FrameBottom,
  FrameSides,
  FrameStandoffs,
  FrameTop,
  MotorUnit,
  ReceiverModule,
  VtxModule,
  Xt60Plug,
} from "./DroneParts";
import { AssemblyDragEvents, AssemblyDropTarget, AssemblyObject } from "./AssemblyObject";
import { getMotorInward, getMotorLeadEnd, MOTOR_LEAD } from "./drone-geometry";
import { HarnessRouteMarkers, HarnessTies, type HarnessEndpoints } from "./HarnessRouting";
import { droneTargetToWorld } from "./esc-layout";
import { PowerIndicators } from "./PowerIndicators";
import { ScenePoster } from "./ScenePoster";
import { SceneHtml } from "./SceneHtml";
import { SceneTextState } from "./SceneTextState";
import { PartLabelProjection, PartLabels, type PartLabelElements } from "./PartLabels";
import { SolderedLabels } from "./SolderedLabels";
import { VtxPreview } from "./VtxPreview";
import { useAssemblyDrag, type AssemblyDragCallbacks, type AssemblyDragState } from "./use-assembly-drag";

export type CameraPreset = "ISO" | "TOP" | "CLOSE" | "SIDE";

const FREE_CAMERAS: Record<CameraPreset, { position: Point3; target: Point3 }> = {
  ISO: { position: [11.8, 10.2, 14.2], target: [0, 0.65, 0.45] },
  TOP: { position: [0, 17.5, 0.01], target: [0, 0.25, 0.4] },
  CLOSE: { position: [6.4, 6.1, 7.8], target: [0, 0.95, 0] },
  SIDE: { position: [12.5, 5.8, 8.5], target: [0, 0.85, 0.4] },
};

const FREE_STACK_SCALE = 0.78;
/** How long a message stays over the scene; errors linger a little longer and are kept in the part card. */
const FEEDBACK_SUCCESS_MS = 4000;
const FEEDBACK_ERROR_MS = 6000;

interface LayerDragState {
  layer: StackLayer;
  startPosition: Point3;
  position: Point3;
  offsetX: number;
  offsetZ: number;
  planeY: number;
}

interface LayerDragCallbacks {
  onBegin: (layer: StackLayer, pointer: { x: number; z: number }, planeY: number) => void;
  onMove: (point: { x: number; z: number }) => void;
  onEnd: () => void;
  onCancel: () => void;
  onHover: (layer: StackLayer | null) => void;
}

function getFreeCameraPosition(preset: CameraPreset, aspect: number): Point3 {
  const { position, target } = FREE_CAMERAS[preset];
  const fitScale = Math.max(1, 1.08 / aspect);
  return position.map((value, axis) => target[axis] + (value - target[axis]) * fitScale) as Point3;
}

function FreeCameraRig({ preset, dragging }: { preset: CameraPreset; dragging: boolean }) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const controls = useRef<OrbitControlsImpl>(null);
  useEffect(() => {
    const next = FREE_CAMERAS[preset];
    camera.position.set(...getFreeCameraPosition(preset, size.width / size.height));
    camera.lookAt(...next.target);
    if (controls.current) {
      controls.current.target.set(...next.target);
      controls.current.update();
    }
  }, [camera, preset, size.height, size.width]);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={!dragging}
      enablePan={false}
      minDistance={5}
      maxDistance={26}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI / 2.05}
      zoomSpeed={0.7}
      rotateSpeed={0.55}
    />
  );
}

function ReadyFrame({ onReady }: { onReady: () => void }) {
  const sent = useRef(false);
  useFrame(() => {
    if (!sent.current) {
      sent.current = true;
      onReady();
    }
  });
  return null;
}

function SceneContextWatcher({ onContextLostChange }: { onContextLostChange: (lost: boolean) => void }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = () => onContextLostChange(true);
    const restored = () => onContextLostChange(false);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [gl, onContextLostChange]);
  return null;
}

function SolderJoint({ position, radius = 0.065 }: { position: Point3; radius?: number }) {
  return (
    <mesh position={position} scale={[1, 0.58, 1]} castShadow>
      <sphereGeometry args={[radius, 16, 12]} />
      <meshStandardMaterial color="#c9d0cb" metalness={0.88} roughness={0.22} />
    </mesh>
  );
}

function SingleWire({
  from,
  to,
  color,
  radius = 0.026,
  lift = 0.18,
  joint = true,
  tip = "insulated",
  opacity = 1,
  routed = false,
  via,
}: {
  from: Point3;
  to: Point3;
  color: string;
  radius?: number;
  lift?: number;
  joint?: boolean;
  tip?: "insulated" | "stripped" | "tinned";
  opacity?: number;
  routed?: boolean;
  /** Point of the harness route the wire is laid through. */
  via?: Point3;
}) {
  const [fromX, fromY, fromZ] = from;
  const [toX, toY, toZ] = to;
  const viaX = via?.[0];
  const viaY = via?.[1];
  const viaZ = via?.[2];
  const geometry = useMemo(() => {
    if (viaX !== undefined && viaY !== undefined && viaZ !== undefined) {
      return new TubeGeometry(new CatmullRomCurve3([
        new Vector3(fromX, fromY, fromZ),
        new Vector3(viaX, viaY, viaZ),
        new Vector3(toX, toY + 0.05, toZ),
        new Vector3(toX, toY, toZ),
      ]), 26, radius, 8, false);
    }
    const effectiveLift = routed ? Math.min(lift, 0.035) : lift;
    const midpoint = new Vector3((fromX + toX) / 2, Math.max(fromY, toY) + effectiveLift, (fromZ + toZ) / 2);
    return new TubeGeometry(new CatmullRomCurve3([
      new Vector3(fromX, fromY, fromZ),
      new Vector3(fromX * 0.65 + toX * 0.35, Math.max(fromY, toY) + effectiveLift * 0.75, fromZ * 0.65 + toZ * 0.35),
      midpoint,
      new Vector3(toX, toY + Math.min(0.1, effectiveLift * 0.4), toZ),
      new Vector3(toX, toY, toZ),
    ]), 22, radius, 8, false);
  }, [fromX, fromY, fromZ, toX, toY, toZ, viaX, viaY, viaZ, radius, lift, routed]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial color={color} roughness={0.62} transparent={opacity < 1} opacity={opacity} />
      </mesh>
      {joint && <SolderJoint position={to} radius={radius * 1.85} />}
      {!joint && tip !== "insulated" && (
        <mesh position={to} scale={[1, 0.7, 1]} castShadow>
          <sphereGeometry args={[radius * 1.15, 12, 8]} />
          <meshStandardMaterial
            color={tip === "tinned" ? "#cbd2cf" : "#b97845"}
            metalness={tip === "tinned" ? 0.86 : 0.72}
            roughness={tip === "tinned" ? 0.24 : 0.4}
          />
        </mesh>
      )}
    </group>
  );
}

function wireSource(wire: DroneWireDefinition, peripheralCount: number): Point3 {
  const index = wire.connectionIndex ?? 0;
  // A phase wire is the continuation of the lead drawn on the motor itself.
  if (wire.partId === "motors") return getMotorLeadEnd(wire.motorIndex!, wire.phaseIndex!);
  const offset = (index - (peripheralCount - 1) / 2) * 0.075;
  if (wire.partId === "camera") return [offset, 1.3, -1.34];
  if (wire.partId === "vtx") return [0.35, 1.13 + index * 0.018, 1.25 + offset];
  if (wire.partId === "receiver") return [-0.5, 1.07 + index * 0.018, 1.25 + offset];
  if (wire.partId === "capacitor") return [wire.polarity === "positive" ? -1.1 : -1.3, 0.84, 1.65];
  return [wire.polarity === "positive" ? -0.16 : 0.16, 0.64, 2.02];
}

function looseWireEnd(wire: DroneWireDefinition, from: Point3): Point3 {
  const index = wire.connectionIndex ?? 0;
  if (wire.partId === "motors") {
    const [inwardX, inwardZ] = getMotorInward(wire.motorIndex!);
    return [from[0] + inwardX * 0.16, from[1] + 0.08, from[2] + inwardZ * 0.16];
  }
  if (wire.partId === "camera") return [from[0], from[1] + 0.09, from[2] + 0.28 + index * 0.035];
  if (wire.partId === "vtx" || wire.partId === "receiver") return [from[0] - 0.27 - index * 0.025, from[1] + 0.08, from[2] + 0.12];
  if (wire.partId === "capacitor") return [from[0], from[1] + 0.08, from[2] + 0.27];
  return [from[0], from[1] + 0.05, from[2] - 0.24];
}

function DroneWiring() {
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const selectedWireId = useFreeAssemblyStore((state) => state.selectedWireId);
  const pendingTarget = useFreeAssemblyStore((state) => state.pendingTarget);
  const config = getFlightStack(selectedStackId);
  const wires = useMemo(() => getDroneWireDefinitions(config), [config]);

  return wires.map((wire) => {
    if (!isDroneWireOwnerInstalled(assembly, wire.id)) return null;
    const count = wire.partId === "camera" || wire.partId === "vtx" || wire.partId === "receiver" ? config.wiring[wire.partId].length : 2;
    const from = wireSource(wire, count);
    const soldered = Boolean(assembly.solderedWires[wire.id]);
    const routed = isWireRouted(assembly, wire.id);
    const harnessId = getWireHarness(wire.id);
    const route = soldered ? getHarnessRoute(assembly, harnessId) : null;
    const bundle = getHarnessWireIds(harnessId);
    const spread = (bundle.indexOf(wire.id) - (bundle.length - 1) / 2) * 0.045;
    const preview = selectedWireId === wire.id && pendingTarget && !soldered;
    const to = soldered
      ? droneTargetToWorld(config, wire.target)
      : preview
        ? droneTargetToWorld(config, pendingTarget)
        : looseWireEnd(wire, from);
    const heavy = wire.partId === "capacitor" || wire.partId === "xt60";
    return (
      <SingleWire
        key={wire.id}
        from={from}
        to={to}
        color={wire.color}
        radius={wire.partId === "motors" ? MOTOR_LEAD.radius : heavy ? 0.042 : 0.022}
        lift={heavy ? 0.12 : 0.16}
        joint={soldered}
        tip="stripped"
        opacity={preview ? 0.58 : 1}
        routed={routed}
        via={route ? [route.anchor[0] + spread, route.anchor[1], route.anchor[2]] : undefined}
      />
    );
  });
}

const averagePoint = (points: Point3[]): Point3 => [0, 1, 2].map((axis) => points.reduce((sum, point) => sum + point[axis]!, 0) / points.length) as Point3;

/** Route markers of the active harness, with previews drawn between its real wire ends. */
function ActiveHarnessRoutes({ onDraggingChange, onHoverChange }: { onDraggingChange: (id: HarnessId | null) => void; onHoverChange: (label: string | null) => void }) {
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const activeHarnessId = useFreeAssemblyStore((state) => state.activeHarnessId);
  const config = getFlightStack(selectedStackId);
  const endpoints = useMemo<HarnessEndpoints | null>(() => {
    if (!activeHarnessId) return null;
    const wires = getDroneWireDefinitions(config).filter((wire) => getWireHarness(wire.id) === activeHarnessId);
    if (wires.length === 0) return null;
    return {
      from: averagePoint(wires.map((wire) => wireSource(wire, wire.partId === "camera" || wire.partId === "vtx" || wire.partId === "receiver" ? config.wiring[wire.partId].length : 2))),
      to: averagePoint(wires.map((wire) => droneTargetToWorld(config, wire.target))),
    };
  }, [activeHarnessId, config]);
  return <HarnessRouteMarkers endpoints={endpoints} onDraggingChange={onDraggingChange} onHoverChange={onHoverChange} />;
}

/** Just above the flight controller, so a pad on the lower board can be read while the stack is fastened. */
const LOWER_PAD_MARKER_Y = 1.34;

function WiringTargets() {
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const selectedWireId = useFreeAssemblyStore((state) => state.selectedWireId);
  const pendingTarget = useFreeAssemblyStore((state) => state.pendingTarget);
  const solderedWires = useFreeAssemblyStore((state) => state.assembly.solderedWires);
  const selectWiringTarget = useFreeAssemblyStore((state) => state.selectWiringTarget);
  const isExam = useFreeAssemblyStore((state) => state.mode === "exam");
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const hideTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
  }, []);
  useEffect(() => {
    document.body.style.cursor = hoveredKey ? "pointer" : "default";
    return () => { document.body.style.cursor = "default"; };
  }, [hoveredKey]);
  const config = getFlightStack(selectedStackId);
  const wire = getDroneWireDefinitions(config).find((item) => item.id === selectedWireId);
  if (!wire || solderedWires[wire.id]) return null;
  const targets = getWireTargetChoices(config, wire, !isExam);
  const hovered = targets.find((target) => droneTargetKey(target) === hoveredKey) ?? null;
  const hoveredPoint = hovered ? droneTargetToWorld(config, hovered) : null;
  const showMarker = (key: string) => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = null;
    setHoveredKey(key);
  };
  const hideMarker = (key: string) => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      hideTimer.current = null;
      setHoveredKey((current) => (current === key ? null : current));
    }, 180);
  };
  return (
    <group>
      {targets.map((target) => {
        const key = droneTargetKey(target);
        const point = droneTargetToWorld(config, target);
        const selected = pendingTarget ? droneTargetKey(pendingTarget) === key : false;
        const size = target.board === "esc" && target.kind === "battery" ? 0.25 : 0.18;
        const onPad = {
          onPointerDown: (event: ThreeEvent<PointerEvent>) => {
            event.stopPropagation();
            showMarker(key);
          },
          onPointerOver: (event: ThreeEvent<PointerEvent>) => {
            event.stopPropagation();
            showMarker(key);
          },
          onPointerOut: () => hideMarker(key),
          onClick: (event: ThreeEvent<MouseEvent>) => {
            event.stopPropagation();
            selectWiringTarget(target);
          },
        };
        return (
          <group key={key}>
            <mesh position={[point[0], point[1] + 0.045, point[2]]} userData={{ wiringTarget: key }} {...onPad}>
              <boxGeometry args={[size, 0.1, size]} />
              <meshBasicMaterial color={selected ? "#c8f57a" : "#d7b75d"} transparent opacity={selected ? 0.85 : 0.38} wireframe depthWrite={false} />
            </mesh>
            {target.board === "esc" && (
              <mesh position={[point[0], LOWER_PAD_MARKER_Y, point[2]]} userData={{ wiringTarget: key }} {...onPad}>
                <boxGeometry args={[size, 0.08, size]} />
                <meshBasicMaterial color={selected ? "#c8f57a" : "#d7b75d"} transparent opacity={hoveredKey === key ? 0.9 : 0.55} wireframe depthWrite={false} />
              </mesh>
            )}
          </group>
        );
      })}
      {hovered && hoveredPoint && (
        <SceneHtml
          position={[hoveredPoint[0], hovered.board === "esc" ? LOWER_PAD_MARKER_Y + 0.16 : hoveredPoint[1] + 0.22, hoveredPoint[2]]}
          center
          zIndexRange={[5, 0]}
          className="pad-hover-label"
          style={{ pointerEvents: "none" }}
        >
          <span>{getDroneTargetLabel(hovered)}</span>
        </SceneHtml>
      )}
    </group>
  );
}

function BatteryPack({ connected }: { connected: boolean }) {
  const battery = useFreeAssemblyStore((state) => getEquipmentOption("battery", state.equipment.battery));
  const strapped = useFreeAssemblyStore((state) => Boolean(state.assembly.parts.battery.fastenersInstalled));
  const balanceTucked = useFreeAssemblyStore((state) => Boolean(state.assembly.parts.battery.balanceLeadTucked));
  const [length, height, width] = battery.visual.batterySize ?? [2.4, 0.82, 1.5];
  const batterySetup = useBatteryStore((state) => state.setup);
  const batteryEvaluation = useMemo(() => evaluateBattery(batterySetup), [batterySetup]);
  const cellVoltages = batteryEvaluation.cellVoltages;
  const cellCount = cellVoltages.length;
  const cellWidth = Math.min(0.26, (length - 0.5) / cellCount);
  const cellStartX = -((cellCount - 1) * cellWidth) / 2;
  const cellColor = (voltage: number) => voltage > batteryEvaluation.spec.fullCellVoltage + 0.01 || voltage < batteryEvaluation.spec.minCellVoltage - 0.01
    ? "#f1a08e"
    : batteryEvaluation.status === "warning" ? "#e0b36a" : "#7fd4c1";
  return (
    <group userData={{ batteryConnected: connected, batteryStrapped: strapped, balanceTucked }}>
      <mesh castShadow>
        <boxGeometry args={[length, height, width]} />
        <meshStandardMaterial color={battery.visual.bodyColor ?? "#3a4134"} roughness={0.65} />
      </mesh>
      <group position={[0, height / 2 + 0.035, -width * 0.28]} userData={{ batteryCells: true, cells: cellCount, status: batteryEvaluation.status }}>
        {cellVoltages.map((voltage, index) => {
          const color = cellColor(voltage);
          return (
            <mesh key={index} position={[cellStartX + index * cellWidth, 0, 0]} raycast={() => null}>
              <boxGeometry args={[cellWidth * 0.78, 0.03, width * 0.36]} />
              <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.4} />
            </mesh>
          );
        })}
      </group>
      {strapped && (
        <group userData={{ batteryStrap: true }}>
          <mesh position={[0, height / 2 + 0.02, 0]} castShadow>
            <boxGeometry args={[0.48, 0.07, width + 0.08]} />
            <meshStandardMaterial color="#171d1a" roughness={0.82} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[0, -0.02, side * (width / 2 + 0.02)]}>
              <boxGeometry args={[0.48, height + 0.06, 0.045]} />
              <meshStandardMaterial color="#171d1a" roughness={0.82} />
            </mesh>
          ))}
        </group>
      )}
      <group position={balanceTucked ? [-0.5, height / 2 + 0.07, 0] : [-length / 2 - 0.12, -height / 2 + 0.1, 0.42]} rotation={balanceTucked ? [0, 0, 0] : [0, 0, 0.9]}>
        <mesh>
          <boxGeometry args={[0.3, 0.07, 0.34]} />
          <meshStandardMaterial color="#e9ebe4" roughness={0.6} />
        </mesh>
        <mesh position={[0.24, 0, 0]}>
          <boxGeometry args={[0.2, 0.035, 0.26]} />
          <meshStandardMaterial color="#3c4a5a" roughness={0.7} />
        </mesh>
      </group>
      <mesh position={[0.65, height / 2 + 0.015, 0]}>
        <boxGeometry args={[0.55, 0.025, 0.82]} />
        <meshStandardMaterial color={battery.visual.accentColor ?? "#a6ad91"} roughness={0.7} />
      </mesh>
      {[-0.22, 0, 0.22].map((z) => (
        <mesh key={z} position={[0.65, 0.445, z]}>
          <boxGeometry args={[0.34, 0.012, 0.055]} />
          <meshStandardMaterial color="#333a31" roughness={0.7} />
        </mesh>
      ))}
      <SingleWire
        from={[0.18, 0.02, 0.83]}
        to={connected ? [0.17, -1.73, 2.715] : [0.42, -0.65, 1.6]}
        color="#a84438"
        radius={0.068}
        lift={connected ? 0.12 : 0.2}
        joint={false}
      />
      <SingleWire
        from={[-0.18, 0.02, 0.83]}
        to={connected ? [-0.17, -1.73, 2.715] : [-0.42, -0.65, 1.6]}
        color="#222825"
        radius={0.068}
        lift={connected ? 0.1 : 0.18}
        joint={false}
      />
      {connected && <pointLight position={[0, -0.1, -0.25]} color="#c8f57a" intensity={1.4} distance={4} />}
    </group>
  );
}

/** One propeller; clockwise and counter-clockwise blades are mirror images of each other. */
function PropellerUnit({ id }: { id: PropellerPartId }) {
  const nutTightened = useFreeAssemblyStore((state) => Boolean(state.assembly.parts[id].fastenersInstalled));
  const clockwise = PROPELLER_SPIN[id] === "cw";
  const blade = useMemo(() => {
    const shape = new Shape();
    shape.moveTo(0.1, -0.08);
    shape.bezierCurveTo(0.42, -0.18, 1.15, -0.2, 1.38, -0.02);
    shape.bezierCurveTo(1.45, 0.08, 0.85, 0.2, 0.28, 0.13);
    shape.quadraticCurveTo(0.12, 0.1, 0.1, -0.08);
    return new ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12 });
  }, []);
  useEffect(() => () => blade.dispose(), [blade]);
  return (
    <group userData={{ propeller: id, spin: PROPELLER_SPIN[id] }}>
      <group scale={[clockwise ? 1 : -1, 1, 1]}>
        {[0, 1, 2].map((index) => (
          <group key={index} rotation={[0, index * Math.PI * 2 / 3, 0]}>
            <mesh geometry={blade} rotation={[-Math.PI / 2 + 0.22, 0, 0]} castShadow>
              <meshStandardMaterial color={clockwise ? "#54675d" : "#6b5a48"} metalness={0.12} roughness={0.42} side={DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.19, 0.12, 24]} />
        <meshStandardMaterial color="#242c28" metalness={0.72} roughness={0.3} />
      </mesh>
      {nutTightened && (
        <mesh position={[0, 0.12, 0]} castShadow userData={{ propellerNut: true }}>
          <cylinderGeometry args={[0.105, 0.105, 0.09, 6]} />
          <meshStandardMaterial color="#9da8a1" metalness={0.86} roughness={0.25} />
        </mesh>
      )}
    </group>
  );
}

/** Seen from above, a clockwise arrow is the counter-clockwise one mirrored. */
function SpinArrow({ clockwise, color }: { clockwise: boolean; color: string }) {
  return (
    <group scale={[clockwise ? -1 : 1, 1, 1]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[0.62, 0.035, 8, 32, Math.PI * 1.4]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0.62, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
        <coneGeometry args={[0.11, 0.26, 12]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

/** While a propeller is carried: a drop zone on every free motor and an arrow showing which way that motor spins. */
/** Free motors a dragged propeller can go on; the spin arrows are a training hint. */
function PropellerMounts({ showSpin }: { showSpin: boolean }) {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  return (
    <group userData={{ propellerMounts: true }}>
      {MOTOR_PART_IDS.map((motorId, index) => {
        if (getPropellerOnMotor(assembly, motorId)) return null;
        const [x, y, z] = DRONE_PART_LAYOUT[PROPELLER_PART_IDS[index]!].target;
        const clockwise = MOTOR_SPIN[motorId] === "cw";
        return (
          <group key={motorId} position={[x, y, z]}>
            <mesh position={[0, 0.05, 0]}>
              <cylinderGeometry args={[1.45, 1.45, 0.3, 32]} />
              <meshBasicMaterial color="#c8f57a" transparent opacity={0.2} wireframe depthWrite={false} />
            </mesh>
            {showSpin && (
              <group position={[0, 0.5, 0]}>
                <SpinArrow clockwise={clockwise} color="#f0d98a" />
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Training hint: spin arrows over installed motors, or over the motor being tested. */
function MotorDirectionHints({ showAll, testingMotorId }: { showAll: boolean; testingMotorId: MotorPartId | null }) {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  if (!showAll && testingMotorId === null) return null;
  return (
    <group userData={{ motorDirectionHints: true }}>
      {MOTOR_PART_IDS.map((motorId, index) => {
        if (!showAll && testingMotorId !== motorId) return null;
        if (!assembly.parts[motorId].installed) return null;
        const [x, y, z] = DRONE_PART_LAYOUT[PROPELLER_PART_IDS[index]!].target;
        const testing = testingMotorId === motorId;
        return (
          <group
            key={motorId}
            position={[x, y + 0.5, z]}
            userData={{ motorDirectionHint: motorId, spin: MOTOR_SPIN[motorId], testing }}
          >
            <SpinArrow clockwise={MOTOR_SPIN[motorId] === "cw"} color={testing ? "#c8f57a" : "#f0d98a"} />
          </group>
        );
      })}
    </group>
  );
}

function ProtectionCoatingOverlay({ visual }: { visual: ProtectionCoatingVisual }) {
  if (!visual.visible) return null;
  return (
    <mesh
      position={[0, 1.25, 0]}
      renderOrder={4}
      raycast={() => null}
      userData={{ protectionCoating: true, ready: visual.ready }}
    >
      <boxGeometry args={[2.45, 0.62, 2.45]} />
      <meshBasicMaterial color={visual.color} transparent opacity={visual.ready ? 0.18 : 0.12} depthWrite={false} depthTest={false} />
    </mesh>
  );
}

const STACK_MASK_MARKERS: Record<Exclude<ProtectionMask, "cameraLens" | "motorBearings">, Point3> = {
  connectors: [-0.72, 1.34, 0.72],
  barometer: [0.55, 1.34, -0.55],
  usb: [-0.95, 1.34, -0.72],
  boot: [0.9, 1.34, 0.72],
  sd: [0.9, 1.34, -0.72],
};

function TapeMaterial() {
  return <meshBasicMaterial color="#f0d98a" transparent opacity={0.88} depthWrite={false} depthTest={false} />;
}

/** Yellow tape markers for the masks selected in the protection panel. */
function ProtectionMaskMarkers({ masks }: { masks: readonly ProtectionMask[] }) {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  if (masks.length === 0) return null;
  const stackInstalled = assembly.parts["stack.fc"].installed || assembly.parts["stack.esc"].installed;
  return (
    <group userData={{ protectionMaskMarkers: true, masks }}>
      {stackInstalled && (Object.entries(STACK_MASK_MARKERS) as Array<[Exclude<ProtectionMask, "cameraLens" | "motorBearings">, Point3]>).map(([mask, position]) => {
        if (!masks.includes(mask)) return null;
        return (
          <mesh key={mask} position={position} renderOrder={6} raycast={() => null} userData={{ protectionMask: mask }}>
            <boxGeometry args={[0.4, 0.03, 0.16]} />
            <TapeMaterial />
          </mesh>
        );
      })}
      {masks.includes("cameraLens") && assembly.parts.camera.installed && (
        <mesh position={[0, 1.28, -2.35]} renderOrder={6} raycast={() => null} userData={{ protectionMask: "cameraLens" }}>
          <torusGeometry args={[0.23, 0.035, 8, 32]} />
          <TapeMaterial />
        </mesh>
      )}
      {masks.includes("motorBearings") && MOTOR_PART_IDS.map((motorId) => {
        if (!assembly.parts[motorId].installed) return null;
        const [x, , z] = DRONE_PART_LAYOUT[motorId].target;
        return (
          <mesh key={motorId} position={[x, 1.31, z]} rotation={[Math.PI / 2, 0, 0]} renderOrder={6} raycast={() => null} userData={{ protectionMask: "motorBearings", motorId }}>
            <torusGeometry args={[0.36, 0.028, 8, 32]} />
            <TapeMaterial />
          </mesh>
        );
      })}
    </group>
  );
}

function LayerPointerPriority({ enabled, onBegin }: { enabled: boolean; onBegin: LayerDragCallbacks["onBegin"] }) {
  const gl = useThree((state) => state.gl);
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const onBeginRef = useRef(onBegin);
  useEffect(() => {
    onBeginRef.current = onBegin;
  }, [onBegin]);

  useEffect(() => {
    if (!enabled) return;
    const raycaster = new Raycaster();
    const pointer = new Vector2();
    const pointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const bounds = gl.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      if (hits.some((hit) => hit.object.userData.wiringTarget || hit.object.userData.harnessHandle || hit.object.userData.harnessMarker)) return;
      for (const hit of hits) {
        if (hit.object.userData.componentId || hit.object.userData.wiringTarget) return;
        let current: Object3D | null = hit.object;
        let layer: StackLayer | null = null;
        let owner: Object3D | null = null;
        while (current && !owner) {
          const candidate = current.userData.stackLayer;
          if (!layer && (candidate === "upper" || candidate === "lower")) layer = candidate;
          if (current.userData.partId) owner = current;
          current = current.parent;
        }
        if (owner && !String(owner.userData.partId).startsWith("stack.")) return;
        // An unlocked board is grabbed as a whole part; only an installed, locked one slides as a stack layer.
        if (layer && owner && (!owner.userData.installed || !owner.userData.locked)) return;
        if (!layer) continue;
        event.preventDefault();
        event.stopImmediatePropagation();
        gl.domElement.setPointerCapture(event.pointerId);
        onBeginRef.current(layer, { x: hit.point.x, z: hit.point.z }, hit.point.y);
        return;
      }
    };
    gl.domElement.addEventListener("pointerdown", pointerDown, { capture: true });
    return () => gl.domElement.removeEventListener("pointerdown", pointerDown, { capture: true });
  }, [camera, enabled, gl, scene]);
  return null;
}

function LayerDragEvents({ active, dragRef, callbacks }: { active: boolean; dragRef: { current: LayerDragState | null }; callbacks: LayerDragCallbacks }) {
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
      plane.constant = -current.planeY;
      if (raycaster.ray.intersectPlane(plane, intersection)) {
        callbacksRef.current.onMove({ x: intersection.x, z: intersection.z });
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
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cancel);
      callbacksRef.current.onCancel();
    };
  }, [active, camera, dragRef, gl]);
  return null;
}

const STACK_MOUNT_HOLES: Array<[number, number]> = [[-1.19, -1.19], [1.19, -1.19], [-1.19, 1.19], [1.19, 1.19]];

/** Insulating standoffs under the ESC with rubber dampers that carry the FC. */
function StackHardware() {
  return (
    <group userData={{ stackHardware: true }}>
      {STACK_MOUNT_HOLES.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <mesh position={[0, 0.58, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.095, 0.2, 16]} />
            <meshStandardMaterial color="#c8c6b1" roughness={0.56} />
          </mesh>
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.045, 0.045, 0.7, 12]} />
            <meshStandardMaterial color="#aab2ad" metalness={0.76} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.93, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 0.36, 16]} />
            <meshStandardMaterial color="#343b37" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Nut set that clamps the FC on its dampers. */
function StackFasteners() {
  return (
    <group userData={{ stackFasteners: true }}>
      {STACK_MOUNT_HOLES.map(([x, z]) => (
        <group key={`${x}:${z}`} position={[x, 0, z]}>
          <mesh position={[0, 1.13, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 0.075, 16]} />
            <meshStandardMaterial color="#59615b" roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.25, 0]} castShadow>
            <cylinderGeometry args={[0.105, 0.105, 0.07, 6]} />
            <meshStandardMaterial color="#aab2ad" metalness={0.76} roughness={0.32} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

interface DroneModelProps {
  drag: AssemblyDragState | null;
  dragRef: { current: AssemblyDragState | null };
  layerDrag: LayerDragState | null;
  layerDragRef: { current: LayerDragState | null };
  callbacks: AssemblyDragCallbacks;
  layerCallbacks: LayerDragCallbacks;
  onHarnessDragChange: (id: HarnessId | null) => void;
  onHarnessHoverChange: (label: string | null) => void;
}

/** Installed parts that stay during soldering: the frame, motors and both boards. The wiring node is added on top. */
const SOLDER_VIEW_LANDMARKS = new Set<DronePartId>(["frame.bottom", ...FRAME_ARM_IDS, ...MOTOR_PART_IDS, "stack.hardware", "stack.esc", "stack.fc"]);

function hiddenBySolderView(id: DronePartId, installed: boolean, active: boolean, node: SolderablePartId): boolean {
  if (!active) return false;
  if (!installed) return true;
  return !SOLDER_VIEW_LANDMARKS.has(id) && !solderViewKeepsNode(id, node);
}

/** The whole drone; memoized so hover and messages in the scene shell do not re-render every part. */
const DroneModel = memo(function DroneModel({ drag, dragRef, layerDrag, layerDragRef, callbacks, layerCallbacks, onHarnessDragChange, onHarnessHoverChange }: DroneModelProps) {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const selectedWireId = useFreeAssemblyStore((state) => state.selectedWireId);
  const isExam = useFreeAssemblyStore((state) => state.mode === "exam");
  const motorDirectionsVisible = useFreeAssemblyStore((state) => state.motorDirectionsVisible);
  const protectionSetup = useProtectionStore((state) => state.setup);
  const coatingVisual = getProtectionCoatingVisual(protectionSetup);
  const { poweredOn } = assembly;
  const stackInstalled = isStackInstalled(assembly);
  const esc = assembly.parts["stack.esc"];
  const fc = assembly.parts["stack.fc"];
  const movingPart = drag?.moved ? drag.id : null;
  const stackDocked = [...stackLayers.upper, ...stackLayers.lower].every((value) => value === 0);
  const wiringVisible = stackInstalled && stackDocked;
  const wiringActive = wiringVisible && Boolean(selectedWireId && !assembly.solderedWires[selectedWireId]);
  const selectPart = useFreeAssemblyStore((state) => state.selectPart);
  const topPlateHidden = useFreeAssemblyStore((state) => state.topPlateHidden);
  const solderView = useFreeAssemblyStore(selectSolderViewClear);
  const wiringPartId = useFreeAssemblyStore((state) => state.wiringPartId);
  const partProps = { drag, dragRef, callbacks, onSelect: selectPart };
  const conceal = (id: DronePartId) => hiddenBySolderView(id, assembly.parts[id].installed, solderView, wiringPartId);
  const layerInteractionEnabled = ((esc.installed && esc.locked) || (fc.installed && fc.locked)) && !isStackSecured(assembly) && !drag;
  const layerHandlers = (layer: StackLayer) => ({
    onPointerOver: () => {
      if (!layerInteractionEnabled) return;
      layerCallbacks.onHover(layer);
      if (!layerDrag) document.body.style.cursor = "grab";
    },
    onPointerOut: () => {
      if (!layerDrag) {
        layerCallbacks.onHover(null);
        document.body.style.cursor = "default";
      }
    },
  });

  return (
    <group>
      <LayerPointerPriority enabled={layerInteractionEnabled && !layerDrag} onBegin={layerCallbacks.onBegin} />
      <AssemblyObject id="frame.bottom" concealed={conceal("frame.bottom")} {...partProps}><FrameBottom /></AssemblyObject>
      {FRAME_ARM_IDS.map((id, index) => <AssemblyObject key={id} id={id} concealed={conceal(id)} {...partProps}><FrameArm index={index} /></AssemblyObject>)}
      <AssemblyObject id="frame.standoffs" concealed={conceal("frame.standoffs")} {...partProps}><FrameStandoffs /></AssemblyObject>
      <AssemblyObject id="frame.sides" concealed={conceal("frame.sides")} {...partProps}><FrameSides /></AssemblyObject>
      <AssemblyObject id="frame.top" concealed={conceal("frame.top")} {...partProps}>{!topPlateHidden && <FrameTop />}</AssemblyObject>
      {MOTOR_PART_IDS.map((id, index) => <AssemblyObject key={id} id={id} concealed={conceal(id)} {...partProps}><MotorUnit index={index} /></AssemblyObject>)}
      <AssemblyObject id="stack.hardware" concealed={conceal("stack.hardware")} {...partProps}><StackHardware /></AssemblyObject>
      <AssemblyObject id="stack.esc" yieldToComponents quiet={solderView} concealed={conceal("stack.esc")} {...partProps}>
        <FlightController
          layers="esc"
          paired={stackInstalled}
          position={[0, 1.18, 0]}
          scale={FREE_STACK_SCALE}
          upperOffset={stackLayers.upper}
          lowerOffset={esc.installed ? stackLayers.lower : [0, 0, 0]}
          liveLayerDrag={layerDragRef}
          lowerLayerDrag={layerInteractionEnabled ? layerHandlers("lower") : undefined}
        />
      </AssemblyObject>
      <AssemblyObject id="stack.fc" yieldToComponents quiet={solderView} concealed={conceal("stack.fc")} {...partProps}>
        <FlightController
          layers="fc"
          position={[0, 1.18, 0]}
          scale={FREE_STACK_SCALE}
          upperOffset={fc.installed ? stackLayers.upper : [0, 0, 0]}
          lowerOffset={stackLayers.lower}
          liveLayerDrag={layerDragRef}
          componentsDisabled={wiringActive}
          layerDrag={layerInteractionEnabled ? layerHandlers("upper") : undefined}
        />
        {fc.fastenersInstalled && !solderView && <StackFasteners />}
      </AssemblyObject>
      <AssemblyObject id="camera" concealed={conceal("camera")} {...partProps}><CameraModule powered={poweredOn} /></AssemblyObject>
      <AssemblyObject id="vtx" concealed={conceal("vtx")} {...partProps}><VtxModule powered={poweredOn} /></AssemblyObject>
      <AssemblyObject id="receiver" concealed={conceal("receiver")} {...partProps}><ReceiverModule powered={poweredOn} /></AssemblyObject>
      <AssemblyObject id="capacitor" concealed={conceal("capacitor")} {...partProps}><CapacitorModule /></AssemblyObject>
      <AssemblyObject id="battery" concealed={conceal("battery")} {...partProps}><BatteryPack connected={poweredOn} /></AssemblyObject>
      {PROPELLER_PART_IDS.map((id) => <AssemblyObject key={id} id={id} concealed={conceal(id)} {...partProps}><PropellerUnit id={id} /></AssemblyObject>)}

      {wiringVisible && !movingPart && <DroneWiring />}
      {wiringVisible && !movingPart && <WiringTargets />}
      {wiringVisible && !movingPart && <SolderedLabels />}
      {poweredOn && <PowerIndicators escSignalling={!assembly.powerTested} testingMotorId={assembly.testingMotorId} />}
      <ProtectionCoatingOverlay visual={coatingVisual} />
      <ProtectionMaskMarkers masks={protectionSetup.masks} />
      <MotorDirectionHints showAll={!isExam && motorDirectionsVisible} testingMotorId={isExam ? null : assembly.testingMotorId} />
      {wiringVisible && !movingPart && !solderView && <HarnessTies />}
      {wiringVisible && !movingPart && !solderView && <ActiveHarnessRoutes onDraggingChange={onHarnessDragChange} onHoverChange={onHarnessHoverChange} />}
      {esc.installed && (!solderView || wiringPartId === "xt60") && <Xt60Plug />}
      {movingPart && !isPropellerPartId(movingPart) && !isExam && <AssemblyDropTarget id={movingPart} />}
      {movingPart && isPropellerPartId(movingPart) && <PropellerMounts showSpin={!isExam} />}
    </group>
  );
});

export function FreeDroneScene({ camera }: { camera: CameraPreset }) {
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [layerDrag, setLayerDrag] = useState<LayerDragState | null>(null);
  const [hoveredLayer, setHoveredLayer] = useState<StackLayer | null>(null);
  const [harnessDrag, setHarnessDrag] = useState<HarnessId | null>(null);
  const hoveredPartId = useFreeAssemblyStore((state) => state.hoveredPartId);
  const dismissAssemblyFeedback = useFreeAssemblyStore((state) => state.dismissAssemblyFeedback);
  const [harnessHover, setHarnessHover] = useState<string | null>(null);
  const topPlateInstalled = useFreeAssemblyStore((state) => state.assembly.parts["frame.top"].installed);
  const topPlateHidden = useFreeAssemblyStore((state) => state.topPlateHidden);
  const toggleTopPlateHidden = useFreeAssemblyStore((state) => state.toggleTopPlateHidden);
  const solderFocus = useFreeAssemblyStore((state) => state.solderFocus);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const motorDirectionsVisible = useFreeAssemblyStore((state) => state.motorDirectionsVisible);
  const toggleMotorDirections = useFreeAssemblyStore((state) => state.toggleMotorDirections);
  const solderView = useFreeAssemblyStore(selectSolderViewClear);
  const wiringBenchReady = useFreeAssemblyStore((state) => state.activeSection === "wiring" && isStackInstalled(state.assembly) && areStackLayersDocked(state.stackLayers));
  const toggleSolderFocus = useFreeAssemblyStore((state) => state.toggleSolderFocus);
  const layerDragRef = useRef<LayerDragState | null>(null);
  const partLabelElements = useRef<PartLabelElements>({ selected: null, hovered: null });
  const setPartLabelElement = useCallback((selected: boolean, element: HTMLSpanElement | null) => {
    partLabelElements.current[selected ? "selected" : "hovered"] = element;
  }, []);
  const getPartLabelElement = useCallback((selected: boolean) => partLabelElements.current[selected ? "selected" : "hovered"], []);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const motorHintsAvailable = mode === "training" && !solderView && MOTOR_PART_IDS.some((id) => assembly.parts[id].installed);
  const assemblyFeedback = useFreeAssemblyStore((state) => state.assemblyFeedback);
  useEffect(() => {
    if (!assemblyFeedback) return;
    const timer = window.setTimeout(dismissAssemblyFeedback, assemblyFeedback.type === "error" ? FEEDBACK_ERROR_MS : FEEDBACK_SUCCESS_MS);
    return () => window.clearTimeout(timer);
  }, [assemblyFeedback, dismissAssemblyFeedback]);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const dropPart = useFreeAssemblyStore((state) => state.dropPart);
  const setStackLayerPosition = useFreeAssemblyStore((state) => state.setStackLayerPosition);
  const beginHistoryGroup = useFreeAssemblyStore((state) => state.beginHistoryGroup);
  const endHistoryGroup = useFreeAssemblyStore((state) => state.endHistoryGroup);
  const selectPart = useFreeAssemblyStore((state) => state.selectPart);
  const { drag, dragRef, callbacks } = useAssemblyDrag(dropPart, selectPart);
  const cancelDrag = callbacks.onCancel;
  const installedCount = DRONE_PART_IDS.filter((id) => assembly.parts[id].installed).length;

  const updateLayerDrag = useCallback((next: LayerDragState | null) => {
    layerDragRef.current = next;
    setLayerDrag(next);
  }, []);
  const beginLayerDrag = useCallback((layer: StackLayer, pointer: { x: number; z: number }, planeY: number) => {
    const startPosition = useFreeAssemblyStore.getState().stackLayers[layer];
    beginHistoryGroup();
    updateLayerDrag({
      layer,
      startPosition,
      position: startPosition,
      offsetX: startPosition[0] - pointer.x / FREE_STACK_SCALE,
      offsetZ: startPosition[2] - pointer.z / FREE_STACK_SCALE,
      planeY,
    });
    document.body.style.cursor = "grabbing";
  }, [beginHistoryGroup, updateLayerDrag]);
  const moveLayerDrag = useCallback((point: { x: number; z: number }) => {
    const current = layerDragRef.current;
    if (!current) return;
    const position: Point3 = [
      MathUtils.clamp(point.x / FREE_STACK_SCALE + current.offsetX, -ASSEMBLY_TABLE_BOUNDS.x / FREE_STACK_SCALE, ASSEMBLY_TABLE_BOUNDS.x / FREE_STACK_SCALE),
      current.startPosition[1],
      MathUtils.clamp(point.z / FREE_STACK_SCALE + current.offsetZ, -ASSEMBLY_TABLE_BOUNDS.z / FREE_STACK_SCALE, ASSEMBLY_TABLE_BOUNDS.z / FREE_STACK_SCALE),
    ];
    layerDragRef.current = { ...current, position };
  }, []);
  const endLayerDrag = useCallback(() => {
    const current = layerDragRef.current;
    if (!current) return;
    const position = current.position;
    const finalPosition: Point3 = Math.hypot(position[0], position[2]) < 0.32 && Math.abs(position[1]) < 0.12
      ? [0, 0, 0]
      : position;
    setStackLayerPosition(current.layer, finalPosition);
    endHistoryGroup();
    updateLayerDrag(null);
    document.body.style.cursor = "default";
  }, [endHistoryGroup, setStackLayerPosition, updateLayerDrag]);
  const cancelLayerDrag = useCallback(() => {
    const current = layerDragRef.current;
    if (current) setStackLayerPosition(current.layer, current.startPosition);
    endHistoryGroup();
    updateLayerDrag(null);
    document.body.style.cursor = "default";
  }, [endHistoryGroup, setStackLayerPosition, updateLayerDrag]);
  const cancelInteractions = useCallback(() => {
    cancelDrag();
    cancelLayerDrag();
  }, [cancelDrag, cancelLayerDrag]);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => { if (event.key === "Escape") cancelInteractions(); };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("blur", cancelInteractions);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("blur", cancelInteractions);
    };
  }, [cancelInteractions]);

  const layerCallbacks = useMemo<LayerDragCallbacks>(() => ({
    onBegin: beginLayerDrag,
    onMove: moveLayerDrag,
    onEnd: endLayerDrag,
    onCancel: cancelLayerDrag,
    onHover: setHoveredLayer,
  }), [beginLayerDrag, moveLayerDrag, endLayerDrag, cancelLayerDrag]);

  return (
    <section
      className="scene-shell free-drone-scene"
      aria-label="Интерактивная 3D-сцена свободной сборки FPV-дрона"
      aria-describedby="scene-help"
      data-dragging-part={drag?.id ?? ""}
      data-drag-offset-x={drag?.offsetX ?? ""}
      data-drag-offset-z={drag?.offsetZ ?? ""}
      data-hovered-part={hoveredPartId ?? ""}
      data-dragging-layer={layerDrag?.layer ?? ""}
      data-dragging-harness={harnessDrag ?? ""}
      data-top-plate-hidden={topPlateHidden}
      data-solder-focus={solderView}
      data-layer-offset-x={layerDrag?.offsetX ?? ""}
      data-layer-offset-z={layerDrag?.offsetZ ?? ""}
      data-layer-plane-y={layerDrag?.planeY ?? ""}
      data-stack-upper={stackLayers.upper.join(",")}
      data-stack-lower={stackLayers.lower.join(",")}
    >
      <ScenePoster ready={ready} />
      <SceneErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 1.5]}
          camera={{ position: FREE_CAMERAS.ISO.position, fov: 43, near: 0.1, far: 80 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
        >
          <color attach="background" args={["#0e1514"]} />
          <fog attach="fog" args={["#0e1514", 19, 34]} />
          <ambientLight intensity={1.25} />
          <directionalLight position={[5, 9, 6]} intensity={2.5} castShadow />
          <directionalLight position={[-5, 4, -4]} intensity={0.8} color="#8fb9a8" />
          <FreeCameraRig preset={camera} dragging={drag !== null || layerDrag !== null || hoveredLayer !== null || harnessDrag !== null} />
          <ReadyFrame onReady={() => setReady(true)} />
          <SceneTextState />
          <SceneContextWatcher onContextLostChange={setContextLost} />
          <mesh receiveShadow position={[0, -0.18, 0]}><boxGeometry args={[17, 0.3, 14]} /><meshStandardMaterial color="#151d1c" roughness={0.86} /></mesh>
          <gridHelper args={[17, 34, "#31433d", "#202c28"]} position={[0, -0.02, 0]} />
          <DroneModel drag={drag} dragRef={dragRef} layerDrag={layerDrag} layerDragRef={layerDragRef} callbacks={callbacks} layerCallbacks={layerCallbacks} onHarnessDragChange={setHarnessDrag} onHarnessHoverChange={setHarnessHover} />
          <PartLabelProjection drag={drag} getElement={getPartLabelElement} />
          <AssemblyDragEvents active={drag !== null} dragRef={dragRef} callbacks={callbacks} />
          <LayerDragEvents active={layerDrag !== null} dragRef={layerDragRef} callbacks={layerCallbacks} />
        </Canvas>
      </SceneErrorBoundary>
      {contextLost && (
        <div className="scene-context-loss" role="status" aria-live="assertive">
          WebGL-контекст потерян. Сцена восстановится автоматически, когда браузер вернёт графический контекст.
        </div>
      )}
      <PartLabels setElement={setPartLabelElement} />
      <ComponentPanel />
      <PartOperationCard />
      {assembly.poweredOn && <VtxPreview />}
      {(wiringBenchReady || (topPlateInstalled && !solderView) || motorHintsAvailable) && (
        <div className="scene-view-toggles">
          {wiringBenchReady && (
            <Toggle
              className="scene-plate-toggle"
              data-variant="accent"
              pressed={solderFocus}
              onPressedChange={() => {
                if (!solderFocus) useComponentStore.getState().selectComponent(null);
                toggleSolderFocus();
              }}
              aria-label="Фокус пайки"
              title={solderFocus ? "Вернуть детали и компоненты на сцену" : "Убрать детали вокруг платы и компоненты, которые закрывают площадки"}
            >
              <ToggleIcon>{solderFocus ? <Eye size={15} /> : <EyeOff size={15} />}</ToggleIcon>
              <span>Фокус пайки</span>
            </Toggle>
          )}
          {topPlateInstalled && !solderView && (
            <Toggle className="scene-plate-toggle" pressed={topPlateHidden} onPressedChange={() => toggleTopPlateHidden()} aria-label="Верхняя пластина">
              <ToggleIcon>{topPlateHidden ? <Eye size={15} /> : <EyeOff size={15} />}</ToggleIcon>
              <span>Верхняя пластина</span>
            </Toggle>
          )}
          {motorHintsAvailable && (
            <Toggle
              className="scene-plate-toggle"
              pressed={motorDirectionsVisible}
              onPressedChange={() => toggleMotorDirections()}
              aria-label="Направления моторов"
              title={motorDirectionsVisible ? "Скрыть стрелки направления вращения" : "Показать стрелки направления вращения моторов"}
            >
              <ToggleIcon><RotateCw size={15} /></ToggleIcon>
              <span>Направления моторов</span>
            </Toggle>
          )}
        </div>
      )}
      {assemblyFeedback && (
        <p
          key={assemblyFeedback.text}
          className={`assembly-feedback ${assemblyFeedback.type}`}
          role={assemblyFeedback.type === "error" ? "alert" : "status"}
          aria-atomic="true"
        >
          {assemblyFeedback.text}
        </p>
      )}
      <div className="scene-readout" aria-live="polite">
        <span className="readout-dot" />
        СВОБОДНАЯ СБОРКА · {installedCount}/{DRONE_PART_IDS.length} · {assembly.poweredOn ? "POWER ON" : "POWER OFF"}
      </div>
      <div id="scene-help" className="scene-help" aria-live="polite">
        {drag?.moved
          ? `Перенесите «${DRONE_PART_LABELS[drag.id]}» на подсвеченное место · Esc — отмена`
          : layerDrag
            ? `${layerDrag.layer === "upper" ? "Верхняя плата FC" : "Нижняя плата ESC"} · свободно двигайте по столу · Esc — отмена`
            : harnessDrag
              ? "Перенесите точку жгута на номер маршрута · отпустите мимо номеров, чтобы снять жгут с маршрута"
              : harnessHover
                ? harnessHover
                : solderView
                  ? "Лишние детали скрыты. Наведите на площадку, чтобы прочитать маркировку, и кликните её."
                  : "Перетаскивайте детали на дрон · платы FC и ESC свободно перемещайте по столу · возле стыка они зафиксируются"}
      </div>
    </section>
  );
}
