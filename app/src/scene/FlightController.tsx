import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  CanvasTexture,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Path,
  Shape,
  SRGBColorSpace,
} from "three";
import { getFlightStack, type BoardEdge, type FlightStackDefinition, type Point3 } from "../config/flight-stacks";
import { useLessonStore } from "../store/lesson-store";
import { MOUNT_HOLES } from "./flight-controller-layout";
import { EscBoard } from "./EscBoard";
import { ComponentTarget, ComponentVisual } from "./ComponentTarget";

export interface FlightControllerDrag {
  onPointerDown: (event: ThreeEvent<PointerEvent>) => void;
  onPointerUp: (event: ThreeEvent<PointerEvent>) => void;
  onPointerOver: () => void;
  onPointerOut: () => void;
}

export interface StackLayerPointerHandlers {
  onPointerOver: () => void;
  onPointerOut: () => void;
}

interface PadDefinition {
  x: number;
  z: number;
  label: string;
  edge: BoardEdge;
}

function createPads(config: FlightStackDefinition): PadDefinition[] {
  return (["top", "right", "bottom", "left"] as BoardEdge[]).flatMap((edge) => {
    const labels = config.padLabels[edge];
    const spacing = labels.length > 9 ? 0.22 : 0.255;
    return labels.map((label, index) => {
      const isVideo = edge === config.videoPad.edge && label === config.videoPad.label;
      const offset = (index - (labels.length - 1) / 2) * spacing;
      const horizontal = edge === "top" || edge === "bottom";
      return {
        x: isVideo ? config.videoPad.x : horizontal ? offset : edge === "right" ? 1.73 : -1.73,
        z: isVideo ? config.videoPad.z : horizontal ? edge === "top" ? -1.73 : 1.73 : offset,
        label,
        edge,
      };
    });
  });
}

const PASSIVES: Array<{ position: Point3; rotated: boolean }> = [
  ...Array.from({ length: 7 }, (_, index) => ({ position: [-0.6 + index * 0.2, 0.09, -0.88] as Point3, rotated: false })),
  ...Array.from({ length: 5 }, (_, index) => ({ position: [0.72, 0.09, -0.52 + index * 0.2] as Point3, rotated: true })),
  ...Array.from({ length: 4 }, (_, index) => ({ position: [-1.28 + index * 0.22, 0.09, 0.08] as Point3, rotated: false })),
  ...Array.from({ length: 4 }, (_, index) => ({ position: [0.12 + index * 0.23, 0.09, 0.42] as Point3, rotated: false })),
  ...Array.from({ length: 3 }, (_, index) => ({ position: [-1.35, 0.09, -1.38 + index * 0.22] as Point3, rotated: true })),
];

function createBoardGeometry(variant: FlightStackDefinition["variant"]) {
  const shape = new Shape();
  const cut = variant === "speedybee" ? 0.38 : variant === "holybro" ? 0.24 : 0.12;
  shape.moveTo(-1.9 + cut, -1.9);
  shape.lineTo(1.9 - cut, -1.9);
  shape.lineTo(1.9, -1.9 + cut);
  shape.lineTo(1.9, 1.9 - cut);
  shape.lineTo(1.9 - cut, 1.9);
  shape.lineTo(-1.9 + cut, 1.9);
  shape.lineTo(-1.9, 1.9 - cut);
  shape.lineTo(-1.9, -1.9 + cut);
  shape.closePath();
  for (const [x, , z] of MOUNT_HOLES) {
    const hole = new Path();
    hole.absarc(x, -z, 0.205, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    curveSegments: 24,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function makeSilkscreenTexture(config: FlightStackDefinition, pads: PadDefinition[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 1536;
  const context = canvas.getContext("2d");
  if (!context) return new CanvasTexture(canvas);
  const scale = canvas.width / 3.8;
  const point = (x: number, z: number) => ({ x: (x + 1.9) * scale, y: (z + 1.9) * scale });
  const label = (text: string, x: number, z: number, size = 27, rotation = 0) => {
    const position = point(x, z);
    context.save();
    context.translate(position.x, position.y);
    context.rotate(rotation);
    context.fillStyle = "#d8d9cf";
    context.font = `600 ${size}px Arial, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 0, 0);
    context.restore();
  };

  for (const pad of pads) {
    if (pad.edge === "top") label(pad.label, pad.x, -1.49, 23);
    if (pad.edge === "bottom") label(pad.label, pad.x, 1.49, 23);
    if (pad.edge === "right") label(pad.label, 1.48, pad.z, 22, -Math.PI / 2);
    if (pad.edge === "left") label(pad.label, -1.47, pad.z, 22, Math.PI / 2);
  }

  label(config.brand.toUpperCase(), 0.25, -1.16, config.variant === "speedybee" ? 35 : 31);
  label(config.fcName.toUpperCase(), 0.25, -1.02, 20);
  label("30.5 × 30.5", -0.62, 1.29, 20);
  label("BOOT", 1.22, -1.36, 20);
  label("USB", config.usb.edge === "left" ? -1.47 : config.usb.edge === "right" ? 1.47 : config.usb.offset, config.usb.offset, 21, config.usb.edge === "left" ? Math.PI / 2 : config.usb.edge === "right" ? -Math.PI / 2 : 0);
  label("OSD", 1.1, 0.2, 20);
  label(config.blackbox, -0.92, 1.15, 18);

  const arrow = point(0.95, -0.35);
  context.fillStyle = "#e2e3d8";
  context.beginPath();
  context.moveTo(arrow.x, arrow.y - 34);
  context.lineTo(arrow.x - 25, arrow.y + 20);
  context.lineTo(arrow.x, arrow.y + 8);
  context.lineTo(arrow.x + 25, arrow.y + 20);
  context.closePath();
  context.fill();
  label("FRONT", 0.95, -0.05, 18);

  const mcuOutline = point(config.mcuPosition[0], config.mcuPosition[2]);
  const outlineSize = (config.mcuSize + 0.25) * scale;
  context.strokeStyle = "#bfc4b9";
  context.lineWidth = 3;
  context.strokeRect(mcuOutline.x - outlineSize / 2, mcuOutline.y - outlineSize / 2, outlineSize, outlineSize);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeChipTexture(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 384;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#aeb4ac";
    context.font = "500 50px Arial, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "middle";
    text.split("\n").forEach((line, index, lines) => {
      context.fillText(line, 192, 192 + (index - (lines.length - 1) / 2) * 60);
    });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function ChipMarking({ text, y, size }: { text: string; y: number; size: number }) {
  const texture = useMemo(() => makeChipTexture(text), [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}

function QfpChip({ position, size, pins, marking }: { position: Point3; size: number; pins: number; marking: string }) {
  const bodyHeight = size * 0.16;
  const offsets = Array.from({ length: pins }, (_, index) => (index - (pins - 1) / 2) * (size * 0.82 / pins));
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[size, bodyHeight, size]} />
        <meshStandardMaterial color="#171a19" roughness={0.58} />
      </mesh>
      <mesh position={[-size * 0.31, bodyHeight / 2 + 0.004, -size * 0.31]}>
        <cylinderGeometry args={[size * 0.035, size * 0.035, 0.008, 12]} />
        <meshStandardMaterial color="#727a73" />
      </mesh>
      {offsets.map((offset) => (
        <group key={offset}>
          {[-1, 1].map((side) => (
            <mesh key={`x-${side}`} position={[side * size * 0.55, -bodyHeight * 0.25, offset]}>
              <boxGeometry args={[size * 0.18, bodyHeight * 0.22, size * 0.045]} />
              <meshStandardMaterial color="#c3c7bf" metalness={0.82} roughness={0.28} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={`z-${side}`} position={[offset, -bodyHeight * 0.25, side * size * 0.55]}>
              <boxGeometry args={[size * 0.045, bodyHeight * 0.22, size * 0.18]} />
              <meshStandardMaterial color="#c3c7bf" metalness={0.82} roughness={0.28} />
            </mesh>
          ))}
        </group>
      ))}
      <ChipMarking text={marking} y={bodyHeight / 2 + 0.006} size={size * 0.76} />
    </group>
  );
}

function SolderPad({ pad }: { pad: PadDefinition }) {
  const horizontal = pad.edge === "top" || pad.edge === "bottom";
  return (
    <group position={[pad.x, 0.065, pad.z]}>
      <mesh receiveShadow>
        <boxGeometry args={horizontal ? [0.17, 0.025, 0.23] : [0.23, 0.025, 0.17]} />
        <meshStandardMaterial color="#d2ad51" metalness={0.78} roughness={0.27} />
      </mesh>
      <mesh position={[0, 0.016, 0]}>
        <cylinderGeometry args={[0.034, 0.034, 0.012, 14]} />
        <meshStandardMaterial color="#38372c" metalness={0.25} roughness={0.6} />
      </mesh>
    </group>
  );
}

function JstConnector({ position, pins, width, rotation = 0 }: { position: Point3; pins: number; width: number; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow>
        <boxGeometry args={[width, 0.24, 0.34]} />
        <meshStandardMaterial color="#d9d7c7" roughness={0.48} />
      </mesh>
      <mesh position={[0, 0.125, 0]}>
        <boxGeometry args={[width * 0.82, 0.025, 0.19]} />
        <meshStandardMaterial color="#494d46" roughness={0.65} />
      </mesh>
      {Array.from({ length: pins }, (_, index) => (index - (pins - 1) / 2) * (width * 0.76 / pins)).map((x) => (
        <mesh key={x} position={[x, -0.035, 0.18]}>
          <boxGeometry args={[0.045, 0.06, 0.08]} />
          <meshStandardMaterial color="#c8a450" metalness={0.75} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

function UsbC({ edge, offset }: FlightStackDefinition["usb"]) {
  const position: Point3 = edge === "left" ? [-1.88, 0.13, offset]
    : edge === "right" ? [1.88, 0.13, offset]
      : [offset, 0.13, edge === "top" ? -1.88 : 1.88];
  const rotation = edge === "right" ? Math.PI : edge === "top" ? -Math.PI / 2 : edge === "bottom" ? Math.PI / 2 : 0;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh castShadow>
        <boxGeometry args={[0.44, 0.22, 0.65]} />
        <meshStandardMaterial color="#b8bfba" metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh position={[-0.225, 0, 0]}>
        <boxGeometry args={[0.018, 0.1, 0.47]} />
        <meshStandardMaterial color="#151a18" roughness={0.7} />
      </mesh>
      <mesh position={[-0.238, 0, 0]}>
        <boxGeometry args={[0.012, 0.035, 0.33]} />
        <meshStandardMaterial color="#4b514d" roughness={0.55} />
      </mesh>
    </group>
  );
}

function PassiveComponents() {
  return (
    <group>
      {PASSIVES.map(({ position, rotated }, index) => (
        <group key={index} position={position} rotation={[0, rotated ? Math.PI / 2 : 0, 0]}>
          <mesh>
            <boxGeometry args={[0.12, 0.065, 0.065]} />
            <meshStandardMaterial color={index % 3 === 0 ? "#8a7042" : "#252a27"} roughness={0.58} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.065, -0.005, 0]}>
              <boxGeometry args={[0.025, 0.055, 0.07]} />
              <meshStandardMaterial color="#b7b9ac" metalness={0.65} roughness={0.35} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

function VariantDetails({ config }: { config: FlightStackDefinition }) {
  return (
    <group>
      <ComponentVisual id="blackbox">
        {config.variant === "speedybee" && (
          <group position={[0.86, 0.15, 0.3]}>
            <mesh castShadow><boxGeometry args={[0.78, 0.18, 1.02]} /><meshStandardMaterial color="#aeb5b0" metalness={0.78} roughness={0.34} /></mesh>
            <mesh position={[0, 0.095, -0.08]}><boxGeometry args={[0.58, 0.015, 0.09]} /><meshStandardMaterial color="#353b37" /></mesh>
          </group>
        )}
        {config.variant === "holybro" && (
          <group position={[0.48, 0.15, 0.35]}>
            <mesh castShadow><boxGeometry args={[0.94, 0.17, 0.94]} /><meshStandardMaterial color="#aeb5b0" metalness={0.72} roughness={0.4} /></mesh>
            {Array.from({ length: 7 }, (_, index) => (
              <mesh key={index} position={[-0.36 + index * 0.12, 0.091, 0]}><boxGeometry args={[0.018, 0.012, 0.8]} /><meshStandardMaterial color="#727b75" /></mesh>
            ))}
          </group>
        )}
        <group position={[-1.02, 0.15, -0.72]}>
          <mesh castShadow><boxGeometry args={[0.6, 0.18, 0.7]} /><meshStandardMaterial color="#161b19" roughness={0.6} /></mesh>
          <mesh position={[0, 0.1, 0]}><boxGeometry args={[0.5, 0.025, 0.55]} /><meshStandardMaterial color="#343a36" metalness={0.45} roughness={0.42} /></mesh>
        </group>
      </ComponentVisual>
      <ComponentVisual id="regulator">
        {(config.variant === "tmotor" || config.variant === "geprc") && [-0.78, 0.78].map((x) => (
          <group key={x} position={[x, 0.17, -0.78]}>
            <mesh castShadow><boxGeometry args={[0.55, 0.25, 0.55]} /><meshStandardMaterial color="#3c4340" roughness={0.5} metalness={0.22} /></mesh>
            <ChipMarking text="4R7" y={0.13} size={0.34} />
          </group>
        ))}
        <group position={[0.98, 0.14, -0.88]}>
          <mesh castShadow><boxGeometry args={[0.34, 0.16, 0.3]} /><meshStandardMaterial color="#b6bcb5" metalness={0.72} roughness={0.3} /></mesh>
          <mesh position={[0, 0.085, 0]}><cylinderGeometry args={[0.035, 0.035, 0.012, 14]} /><meshStandardMaterial color="#303632" /></mesh>
        </group>
        <group position={[1.2, 0.13, -1.17]}>
          <mesh><boxGeometry args={[0.28, 0.13, 0.24]} /><meshStandardMaterial color="#252a27" roughness={0.6} /></mesh>
          <mesh position={[0, 0.09, 0]}><boxGeometry args={[0.15, 0.08, 0.13]} /><meshStandardMaterial color="#6e7770" metalness={0.4} roughness={0.35} /></mesh>
        </group>
      </ComponentVisual>
      <ComponentVisual id="osd">
        <group position={[1.08, 0.13, 0.05]}>
          <mesh castShadow><boxGeometry args={[0.46, 0.14, 0.3]} /><meshStandardMaterial color="#202522" roughness={0.55} /></mesh>
          <ChipMarking text="AT7456" y={0.075} size={0.3} />
        </group>
      </ComponentVisual>
    </group>
  );
}

interface FlightControllerProps {
  drag?: FlightControllerDrag;
  position?: Point3;
  scale?: number;
  interactive?: boolean;
  upperOffset?: Point3;
  lowerOffset?: Point3;
  componentsDisabled?: boolean;
  layerDrag?: StackLayerPointerHandlers;
  lowerLayerDrag?: StackLayerPointerHandlers;
  /** Which boards to draw; free assembly renders the ESC and the FC as separate parts. */
  layers?: "both" | "esc" | "fc";
  /** False while the other board of the stack is not installed, so nothing links the two. */
  paired?: boolean;
}

export function FlightController({
  drag,
  position: positionOverride,
  scale = 1,
  interactive = true,
  upperOffset = [0, 0, 0],
  lowerOffset = [0, 0, 0],
  componentsDisabled = false,
  layerDrag,
  lowerLayerDrag,
  layers = "both",
  paired = true,
}: FlightControllerProps) {
  const storePosition = useLessonStore((state) => state.boardPosition);
  const storeFixed = useLessonStore((state) => state.lesson.boardFixed);
  const storeBridge = useLessonStore((state) => state.simulation.bridgeDetected);
  const position = positionOverride ?? storePosition;
  const fixed = interactive ? storeFixed : false;
  const bridge = interactive ? storeBridge : false;
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const config = getFlightStack(selectedStackId);
  const pads = useMemo(() => createPads(config), [config]);
  const geometry = useMemo(() => createBoardGeometry(config.variant), [config.variant]);
  const silkscreen = useMemo(() => makeSilkscreenTexture(config, pads), [config, pads]);
  useEffect(() => () => {
    geometry.dispose();
    silkscreen.dispose();
  }, [geometry, silkscreen]);

  const storeStackAssembly = useLessonStore((state) => state.stackAssembly);
  const stackAssembly = interactive ? storeStackAssembly : "ASSEMBLED";
  const freelySeparated = [...upperOffset, ...lowerOffset].some((value) => value !== 0);
  const lessonStep = useLessonStore((state) => state.lesson.step);
  const dispatchStackAssembly = useLessonStore((state) => state.dispatchStackAssembly);
  const fcGroup = useRef<Group>(null);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const canRemoveFc = interactive && stackAssembly === "CABLE_REMOVED" && (lessonStep === "S00" || lessonStep === "S12");
  const gyroPosition: Point3 = config.variant === "holybro" ? [-0.82, 0.125, -0.55] : [0.78, 0.125, 0.72];

  useFrame((_, delta) => {
    if (!fcGroup.current) return;
    const target: Point3 = stackAssembly === "FC_REMOVED" ? [0.85, 1.7, 0.25] : upperOffset;
    if (reducedMotion) {
      fcGroup.current.position.set(target[0], target[1], target[2]);
      return;
    }
    fcGroup.current.position.x = MathUtils.damp(fcGroup.current.position.x, target[0], 8, delta);
    fcGroup.current.position.y = MathUtils.damp(fcGroup.current.position.y, target[1], 8, delta);
    fcGroup.current.position.z = MathUtils.damp(fcGroup.current.position.z, target[2], 8, delta);
  });

  return (
    <group position={position} scale={scale} {...(interactive && drag ? drag : {})}>
      {layers !== "fc" && <EscBoard
        config={config}
        interactive={interactive}
        offsetX={lowerOffset[0]}
        offsetY={lowerOffset[1]}
        offsetZ={lowerOffset[2]}
        separated={!interactive && (freelySeparated || !paired)}
        targetsDisabled={interactive ? stackAssembly !== "FC_REMOVED" : !freelySeparated && paired}
        layerDrag={lowerLayerDrag}
      />}
      {layers !== "esc" && <group
        ref={fcGroup}
        userData={{ stackLayer: "upper" }}
        onClick={(event) => {
          if (!canRemoveFc) return;
          event.stopPropagation();
          dispatchStackAssembly({ type: "REMOVE_FC" });
        }}
        onPointerOver={() => {
          if (canRemoveFc) document.body.style.cursor = "pointer";
          layerDrag?.onPointerOver();
        }}
        onPointerOut={layerDrag?.onPointerOut}
      >
      <mesh geometry={geometry} position={[0, -0.05, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={config.boardColor} roughness={0.62} metalness={0.08} />
      </mesh>
      <mesh position={[0, 0.071, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.77, 3.77]} />
        <meshBasicMaterial map={silkscreen} transparent depthWrite={false} side={DoubleSide} />
      </mesh>

      {MOUNT_HOLES.map((hole, index) => (
        <group key={index} position={hole}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.245, 0.028, 12, 36]} /><meshStandardMaterial color="#d6b65c" metalness={0.82} roughness={0.25} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.025, 0]}><torusGeometry args={[0.2, 0.055, 12, 32]} /><meshStandardMaterial color="#3a403b" roughness={0.8} /></mesh>
        </group>
      ))}

      <ComponentVisual id="pads">{pads.map((pad, index) => <SolderPad key={`${pad.edge}-${index}`} pad={pad} />)}</ComponentVisual>
      <PassiveComponents />
      <ComponentVisual id="mcu"><QfpChip position={config.mcuPosition} size={config.mcuSize} pins={16} marking={config.mcu.replace("STM32", "STM32\n")} /></ComponentVisual>
      <ComponentVisual id="gyro"><QfpChip position={gyroPosition} size={0.4} pins={5} marking={config.gyro.replace("P", "\nP")} /></ComponentVisual>
      <VariantDetails config={config} />
      <ComponentVisual id="usb"><UsbC {...config.usb} /></ComponentVisual>
      <ComponentVisual id="connectors">{config.connectors.map((connector, index) => <JstConnector key={index} {...connector} />)}</ComponentVisual>

      <>
        <ComponentTarget
          id="mcu"
          position={[config.mcuPosition[0], config.mcuPosition[1] + 0.04, config.mcuPosition[2]]}
          size={[config.mcuSize * 1.18, 0.34, config.mcuSize * 1.18]}
          disabled={componentsDisabled}
        />
        <ComponentTarget id="gyro" position={[gyroPosition[0], gyroPosition[1] + 0.04, gyroPosition[2]]} size={[0.54, 0.3, 0.54]} disabled={componentsDisabled} />
        <ComponentTarget id="osd" position={[1.08, 0.19, 0.05]} size={[0.58, 0.32, 0.42]} disabled={componentsDisabled} />
        <ComponentTarget
          id="blackbox"
          position={config.variant === "speedybee" ? [0.86, 0.23, 0.3] : config.variant === "holybro" ? [0.48, 0.23, 0.35] : [-1.02, 0.22, -0.72]}
          size={config.variant === "speedybee" ? [0.9, 0.4, 1.14] : config.variant === "holybro" ? [1.04, 0.4, 1.04] : [0.72, 0.38, 0.82]}
          disabled={componentsDisabled}
        />
        <ComponentTarget id="regulator" position={[0.98, 0.22, -0.88]} size={[0.46, 0.36, 0.42]} disabled={componentsDisabled} />
        <ComponentTarget
          id="usb"
          position={config.usb.edge === "left" ? [-1.88, 0.18, config.usb.offset] : config.usb.edge === "right" ? [1.88, 0.18, config.usb.offset] : [config.usb.offset, 0.18, config.usb.edge === "top" ? -1.88 : 1.88]}
          size={[0.66, 0.42, 0.82]}
          disabled={componentsDisabled}
        />
        <ComponentTarget id="pads" position={[config.videoPad.x, 0.14, config.videoPad.z]} size={[0.36, 0.24, 0.36]} disabled={componentsDisabled} />
        {config.connectors.map((connector, index) => {
          const cableInteraction = interactive && connector.pins === 8 && stackAssembly === "ASSEMBLED" && (lessonStep === "S00" || lessonStep === "S12");
          if (cableInteraction) return null;
          return (
            <ComponentTarget
              key={`connector-target-${index}`}
              id="connectors"
              position={[connector.position[0], connector.position[1] + 0.04, connector.position[2]]}
              size={connector.rotation ? [0.56, 0.44, connector.width + 0.18] : [connector.width + 0.18, 0.44, 0.56]}
              disabled={componentsDisabled}
            />
          );
        })}
      </>

      {[
        { z: -0.82, color: "#d95745" },
        { z: -0.65, color: "#c8f57a" },
        { z: -0.48, color: "#5e92d8" },
      ].map(({ z, color }) => (
        <mesh key={z} position={[1.38, 0.1, z]}>
          <boxGeometry args={[0.1, 0.07, 0.07]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
        </mesh>
      ))}

      {fixed && (
        <group>
          <mesh position={[-2.08, 0.16, -0.25]} castShadow><boxGeometry args={[0.25, 0.36, 1.05]} /><meshStandardMaterial color="#6d7d76" metalness={0.55} roughness={0.35} /></mesh>
          <mesh position={[2.08, 0.16, -0.25]} castShadow><boxGeometry args={[0.25, 0.36, 1.05]} /><meshStandardMaterial color="#6d7d76" metalness={0.55} roughness={0.35} /></mesh>
        </group>
      )}
      {bridge && (
        <mesh position={[config.videoPad.x + (config.videoPad.edge === "left" ? -0.12 : config.videoPad.edge === "right" ? 0.12 : 0), 0.12, config.videoPad.z]}>
          <boxGeometry args={[0.38, 0.08, 0.13]} />
          <meshStandardMaterial color="#d4dfda" metalness={0.85} roughness={0.22} />
        </mesh>
      )}
      </group>}
    </group>
  );
}
