import { useEffect, useMemo, useRef } from "react";
import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  type Group,
  Path,
  RepeatWrapping,
  Shape,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three";
import { FRAME_ARM_IDS, MOTOR_PART_IDS, SPIN_LABELS, getMotorSpin, isMotorWindingTouched } from "../../../features/free-assembly/free-assembly.js";
import { getEquipmentOption } from "../config/drone-equipment";
import type { Point3 } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { MOTOR_LEAD, MOTOR_POSITIONS } from "./drone-geometry";
import { MOTOR_PHASE_COLORS } from "../config/drone-wiring";
import { SceneHtml } from "./SceneHtml";
import { useReducedMotion } from "./use-reduced-motion";

/** Arm screw positions as fractions of the way from the frame centre to the motor mount. */
const ARM_FASTENER_SPAN = [0.17, 0.3];
/** Battery wires at the back of the XT60, matching the wire sources in the wiring scene. */
const XT60_LEADS = [{ polarity: "positive", x: -0.16 }, { polarity: "negative", x: 0.16 }] as const;

function Screw({ position, rotation = [0, 0, 0], radius = 0.075 }: { position: Point3; rotation?: Point3; radius?: number }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius * 0.9, 0.04, 20]} />
        <meshStandardMaterial color="#a9b1ad" metalness={0.9} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.023, 0]}>
        <cylinderGeometry args={[radius * 0.43, radius * 0.43, 0.008, 6]} />
        <meshStandardMaterial color="#252b29" metalness={0.45} roughness={0.42} />
      </mesh>
    </group>
  );
}

function roundedRectangle(width: number, depth: number, radius: number) {
  const x = -width / 2;
  const y = -depth / 2;
  const shape = new Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + depth - radius);
  shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
  shape.lineTo(x + radius, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

function plateGeometry(width: number, depth: number, thickness: number, holes: Array<[number, number, number]>) {
  const shape = roundedRectangle(width, depth, 0.18);
  holes.forEach(([x, z, radius]) => {
    const hole = new Path();
    hole.absarc(x, -z, radius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.018,
    bevelThickness: 0.012,
    curveSegments: 12,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function armGeometry(width: number, length: number) {
  const half = length / 2;
  const root = width * 0.48;
  const tip = width * 0.78;
  const shape = new Shape();
  shape.moveTo(-root, -half);
  shape.lineTo(root, -half);
  shape.lineTo(tip, half - 0.3);
  shape.quadraticCurveTo(tip, half, tip - 0.18, half);
  shape.lineTo(-tip + 0.18, half);
  shape.quadraticCurveTo(-tip, half, -tip, half - 0.3);
  shape.closePath();
  [-1, 1].forEach((x) => [-1, 1].forEach((z) => {
    const hole = new Path();
    hole.absarc(x * width * 0.32, -(half - 0.25 + z * 0.18), 0.052, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }));
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.014,
    bevelThickness: 0.01,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function makeCarbonTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#b8bdb9";
  context.fillRect(0, 0, 128, 128);
  context.lineWidth = 5;
  for (let offset = -128; offset < 256; offset += 16) {
    context.strokeStyle = "#858d88";
    context.beginPath();
    context.moveTo(offset, 0);
    context.lineTo(offset + 128, 128);
    context.stroke();
    context.strokeStyle = "#d0d4d0";
    context.beginPath();
    context.moveTo(offset + 8, 0);
    context.lineTo(offset + 136, 128);
    context.stroke();
  }
  context.globalAlpha = 0.32;
  for (let offset = -128; offset < 256; offset += 16) {
    context.strokeStyle = "#48504c";
    context.beginPath();
    context.moveTo(offset, 128);
    context.lineTo(offset + 128, 0);
    context.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.anisotropy = 4;
  return texture;
}

function useCarbonTexture() {
  const carbon = useMemo(() => makeCarbonTexture(), []);
  useEffect(() => () => carbon.dispose(), [carbon]);
  return carbon;
}

export function FrameBottom() {
  const frame = useFreeAssemblyStore((state) => getEquipmentOption("frame", state.equipment.frame));
  const carbon = useCarbonTexture();
  const geometry = useMemo(() => {
    const stackHoles: Array<[number, number, number]> = [-1, 1].flatMap((x) => [-1, 1].map((z): [number, number, number] => [x * 1.15, z * 1.15, 0.09]));
    return plateGeometry(3.7, 2.65, 0.16, stackHoles);
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={[0, 0.34, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={frame.visual.bodyColor ?? "#242b29"} map={carbon} metalness={0.22} roughness={0.54} />
    </mesh>
  );
}

export function FrameArm({ index }: { index: number }) {
  const frame = useFreeAssemblyStore((state) => getEquipmentOption("frame", state.equipment.frame));
  const carbon = useCarbonTexture();
  const fastened = useFreeAssemblyStore((state) => Boolean(state.assembly.parts[FRAME_ARM_IDS[index]!].fastenersInstalled));
  const [x, , z] = MOTOR_POSITIONS[index]!;
  const geometry = useMemo(() => armGeometry(frame.visual.armWidth ?? 0.52, Math.hypot(x, z)), [frame.visual.armWidth, x, z]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const rotation = Math.atan2(x, z);
  return (
    <group>
      <mesh geometry={geometry} position={[0, 0.34, 0]} rotation={[0, rotation, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={frame.visual.bodyColor ?? "#242b29"} map={carbon} metalness={0.22} roughness={0.54} />
      </mesh>
      <RoundedBox args={[0.82, 0.17, 0.74]} radius={0.13} smoothness={3} position={[x / 2, 0.34, z / 2]} castShadow>
        <meshStandardMaterial color={frame.visual.accentColor ?? "#b39850"} roughness={0.72} />
      </RoundedBox>
      <group position={[x / 2, 0.525, z / 2]} rotation={[0, rotation, 0]}>
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Screw key={`${sx}-${sz}`} position={[sx * 0.2, 0, sz * 0.2]} radius={0.058} />))}
      </group>
      {fastened && ARM_FASTENER_SPAN.map((span) => (
        <Screw key={span} position={[(span - 0.5) * x, 0.525, (span - 0.5) * z]} radius={0.085} />
      ))}
    </group>
  );
}

export function FrameStandoffs() {
  const frame = useFreeAssemblyStore((state) => getEquipmentOption("frame", state.equipment.frame));
  return (
    <group>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
        <group key={`${x}-${z}`}>
          <mesh position={[x * 1.28, 1.16, z * 0.85]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 1.32, 20]} />
            <meshStandardMaterial color={frame.visual.accentColor ?? "#b39850"} metalness={0.82} roughness={0.28} />
          </mesh>
          <Screw position={[x * 1.28, 1.975, z * 0.85]} radius={0.09} />
        </group>
      )))}
    </group>
  );
}

export function FrameTop() {
  const frame = useFreeAssemblyStore((state) => getEquipmentOption("frame", state.equipment.frame));
  const carbon = useCarbonTexture();
  const isNazgul = frame.id === "iflight-nazgul5";
  const geometry = useMemo(() => {
    const topHoles: Array<[number, number, number]> = [-1, 1].flatMap((x) => [-1, 0, 1].map((z): [number, number, number] => [x * 0.54, z * 0.62, 0.13]));
    return plateGeometry(isNazgul ? 2.35 : 2.95, 2.2, 0.12, topHoles);
  }, [isNazgul]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <group>
      <mesh geometry={geometry} position={[0, 1.84, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={frame.visual.bodyColor ?? "#242b29"} map={carbon} metalness={0.22} roughness={0.54} />
      </mesh>
      <RoundedBox args={[isNazgul ? 1.65 : 2.2, 0.035, 1.6]} radius={0.06} smoothness={2} position={[0, 1.98, 0]}>
        <meshStandardMaterial color="#252c29" roughness={0.94} />
      </RoundedBox>
      {[-0.58, 0.58].map((z) => (
        <group key={z}>
          <mesh position={[0, 2.015, z]} castShadow>
            <boxGeometry args={[isNazgul ? 2.5 : 3.1, 0.045, 0.16]} />
            <meshStandardMaterial color="#171d1b" roughness={0.88} />
          </mesh>
          <mesh position={[isNazgul ? 1.12 : 1.4, 2.045, z]}>
            <boxGeometry args={[0.22, 0.055, 0.24]} />
            <meshStandardMaterial color="#3d4742" metalness={0.35} roughness={0.55} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function FrameSides() {
  const frame = useFreeAssemblyStore((state) => getEquipmentOption("frame", state.equipment.frame));
  const isNazgul = frame.id === "iflight-nazgul5";
  return (
    <group>
      {[-1, 1].map((x) => (
        <RoundedBox key={x} args={[0.18, 0.78, 0.75]} radius={0.07} smoothness={3} position={[x * 1.5, 1.05, -0.92]} castShadow>
          <meshStandardMaterial color={frame.visual.accentColor ?? "#b39850"} metalness={isNazgul ? 0.05 : 0.65} roughness={0.48} />
        </RoundedBox>
      ))}
    </group>
  );
}

export function MotorUnit({ index }: { index: number }) {
  const motors = useFreeAssemblyStore((state) => getEquipmentOption("motors", state.equipment.motors));
  const bellColor = motors.visual.bodyColor ?? "#8d9993";
  const copper = motors.visual.accentColor ?? "#8c542d";
  const id = MOTOR_PART_IDS[index]!;
  const fastened = useFreeAssemblyStore((state) => Boolean(state.assembly.parts[id].fastenersInstalled));
  const windingTouched = useFreeAssemblyStore((state) => isMotorWindingTouched(state.assembly, id));
  const testing = useFreeAssemblyStore((state) => state.assembly.testingMotorId === id);
  const direction = useFreeAssemblyStore((state) => getMotorSpin(state.assembly, id));
  const rotor = useRef<Group>(null);
  const reducedMotion = useReducedMotion();
  useFrame((_, delta) => {
    if (rotor.current && testing && !reducedMotion) rotor.current.rotation.y += delta * 7 * (direction === "cw" ? -1 : 1);
  });
  const [x, , z] = MOTOR_POSITIONS[index]!;
  return (
    <group userData={{ motorIndex: index, windingTouched }}>
      <group rotation={[0, Math.atan2(-x, -z), 0]}>
        <mesh position={[0, 0.02, 0.5]}>
          <boxGeometry args={[0.3, 0.09, 0.16]} />
          <meshStandardMaterial color="#1a201e" roughness={0.9} />
        </mesh>
        {MOTOR_PHASE_COLORS.map((color, lead) => (
          <mesh key={color} position={[(lead - 1) * MOTOR_LEAD.spacing, MOTOR_LEAD.height, (MOTOR_LEAD.start + MOTOR_LEAD.end) / 2]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[MOTOR_LEAD.radius, MOTOR_LEAD.radius, MOTOR_LEAD.end - MOTOR_LEAD.start, 10]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        ))}
      </group>
      {fastened && [-1, 1].flatMap((sx) => [-1, 1].map((sz) => (
        <Screw key={`${sx}-${sz}`} position={[sx * 0.26, 0.1, sz * 0.26]} radius={0.05} />
      )))}
      {windingTouched && (
        <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.028, 8, 40]} />
          <meshBasicMaterial color="#e2553f" />
        </mesh>
      )}
      <mesh castShadow>
        <cylinderGeometry args={[0.46, 0.43, 0.16, 40]} />
        <meshStandardMaterial color="#252c29" metalness={0.72} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.3, 32]} />
        <meshStandardMaterial color="#333a37" metalness={0.7} roughness={0.38} />
      </mesh>
      {Array.from({ length: 12 }, (_, coil) => {
        const angle = coil * Math.PI / 6;
        return (
          <group key={coil} position={[Math.sin(angle) * 0.3, 0.29, Math.cos(angle) * 0.3]} rotation={[0, angle, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.085, 0.026, 7, 14]} />
              <meshStandardMaterial color={copper} metalness={0.78} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.09, 0]}>
              <boxGeometry args={[0.11, 0.16, 0.07]} />
              <meshStandardMaterial color="#424945" metalness={0.72} roughness={0.36} />
            </mesh>
          </group>
        );
      })}
      <group ref={rotor}>
      <mesh position={[0, 0.37, 0]} castShadow>
        <cylinderGeometry args={[0.43, 0.45, 0.34, 48, 1, true]} />
        <meshStandardMaterial color={bellColor} metalness={0.94} roughness={0.19} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0.545, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.055, 10, 48]} />
        <meshStandardMaterial color={bellColor} metalness={0.94} roughness={0.18} />
      </mesh>
      {Array.from({ length: 8 }, (_, spoke) => {
        const angle = spoke * Math.PI / 4;
        return (
          <mesh key={spoke} position={[Math.sin(angle) * 0.25, 0.535, Math.cos(angle) * 0.25]} rotation={[0, angle, 0]} castShadow>
            <boxGeometry args={[0.09, 0.07, 0.3]} />
            <meshStandardMaterial color={bellColor} metalness={0.94} roughness={0.2} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.18, 0.1, 32]} />
        <meshStandardMaterial color={bellColor} metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.74, 0]} castShadow>
        <cylinderGeometry args={[0.072, 0.072, 0.34, 24]} />
        <meshStandardMaterial color="#aab2ae" metalness={0.94} roughness={0.2} />
      </mesh>
      {Array.from({ length: 7 }, (_, thread) => (
        <mesh key={thread} position={[0, 0.64 + thread * 0.035, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.073, 0.009, 5, 20]} />
          <meshStandardMaterial color="#69736e" metalness={0.9} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.915, 0]}>
        <cylinderGeometry args={[0.038, 0.038, 0.012, 20]} />
        <meshStandardMaterial color="#222825" metalness={0.5} roughness={0.4} />
      </mesh>
      </group>
      {testing && reducedMotion && <SceneHtml position={[0, 1.2, 0]} center className="motor-spin-static">{SPIN_LABELS[direction]}</SceneHtml>}
    </group>
  );
}

export function CameraModule({ powered }: { powered: boolean }) {
  const camera = useFreeAssemblyStore((state) => getEquipmentOption("camera", state.equipment.camera));
  const lensColor = camera.visual.accentColor ?? "#29483f";
  return (
    <group>
      <RoundedBox args={[1, 0.72, 0.58]} radius={0.07} smoothness={3} castShadow>
        <meshStandardMaterial color={camera.visual.bodyColor ?? "#252d2a"} metalness={0.72} roughness={0.32} />
      </RoundedBox>
      <mesh position={[0, 0, -0.31]} castShadow>
        <boxGeometry args={[0.84, 0.6, 0.08]} />
        <meshStandardMaterial color="#1b211f" metalness={0.62} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, -0.46]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.34, 0.32, 40]} />
        <meshStandardMaterial color="#151b19" metalness={0.72} roughness={0.24} />
      </mesh>
      <mesh position={[0, 0, -0.63]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.22, 0.035, 10, 40]} />
        <meshStandardMaterial color="#3f4844" metalness={0.86} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0, -0.635]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.205, 0.205, 0.025, 40]} />
        <meshPhysicalMaterial color={lensColor} metalness={0.12} roughness={0.08} clearcoat={1} clearcoatRoughness={0.08} emissive={powered ? lensColor : "#000000"} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[-0.045, 0.045, -0.653]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.008, 32]} />
        <meshPhysicalMaterial color="#799f99" metalness={0.25} roughness={0.06} clearcoat={1} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.515, 0, 0.03]} castShadow>
            <boxGeometry args={[0.055, 0.62, 0.48]} />
            <meshStandardMaterial color="#303835" metalness={0.68} roughness={0.34} />
          </mesh>
          {[-1, 1].map((vertical) => <Screw key={vertical} position={[side * 0.55, vertical * 0.21, -0.12]} rotation={[0, 0, side * Math.PI / 2]} radius={0.055} />)}
        </group>
      ))}
      <mesh position={[0, 0, 0.34]} castShadow>
        <boxGeometry args={[0.48, 0.2, 0.15]} />
        <meshStandardMaterial color="#d6d4c5" roughness={0.5} />
      </mesh>
      {[-0.12, 0, 0.12].map((x) => (
        <mesh key={x} position={[x, 0, 0.425]}>
          <boxGeometry args={[0.055, 0.08, 0.018]} />
          <meshStandardMaterial color="#4a4a42" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

export function VtxModule({ powered }: { powered: boolean }) {
  const vtx = useFreeAssemblyStore((state) => getEquipmentOption("vtx", state.equipment.vtx));
  const antenna = useFreeAssemblyStore((state) => getEquipmentOption("antenna", state.equipment.antenna));
  const antennaHeight = antenna.visual.antennaHeight ?? 1.05;
  const antennaRadius = antenna.visual.antennaRadius ?? 0.12;
  const antennaInstalled = useFreeAssemblyStore((state) => Boolean(state.assembly.parts.vtx.antennaInstalled));
  return (
    <group>
      <RoundedBox args={[0.94, 0.1, 0.82]} radius={0.05} smoothness={2} castShadow>
        <meshStandardMaterial color={vtx.visual.bodyColor ?? "#303a35"} metalness={0.2} roughness={0.58} />
      </RoundedBox>
      <mesh position={[0, 0.1, 0]} castShadow>
        <boxGeometry args={[0.66, 0.12, 0.58]} />
        <meshStandardMaterial color={vtx.visual.accentColor ?? "#9ba8a1"} metalness={0.86} roughness={0.28} />
      </mesh>
      {Array.from({ length: 7 }, (_, index) => (
        <mesh key={index} position={[(index - 3) * 0.09, 0.23, 0]} castShadow>
          <boxGeometry args={[0.035, 0.2, 0.56]} />
          <meshStandardMaterial color="#818d88" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
      <mesh position={[0.35, 0.18, 0.22]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.2, 20]} />
        <meshStandardMaterial color="#c4a052" metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh position={[0.35, 0.3, 0.22]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.09, 0.018, 8, 24]} />
        <meshStandardMaterial color="#e0bd61" metalness={0.9} roughness={0.2} />
      </mesh>
      {antennaInstalled && <group userData={{ vtxAntenna: true }}>
      <mesh position={[0.35, 0.32 + antennaHeight / 2, 0.22]} castShadow>
        <cylinderGeometry args={[0.048, 0.055, antennaHeight, 20]} />
        <meshStandardMaterial color={antenna.visual.accentColor ?? "#b39850"} metalness={0.55} roughness={0.4} />
      </mesh>
      <mesh position={[0.35, 0.39 + antennaHeight, 0.22]} castShadow>
        <cylinderGeometry args={[antennaRadius, antennaRadius * 0.75, 0.22, 28]} />
        <meshStandardMaterial color={antenna.visual.bodyColor ?? "#252c29"} roughness={0.62} />
      </mesh>
      <mesh position={[0.35, 0.51 + antennaHeight, 0.22]} scale={[1, 0.65, 1]}>
        <sphereGeometry args={[antennaRadius, 28, 16]} />
        <meshStandardMaterial color={antenna.visual.bodyColor ?? "#252c29"} roughness={0.62} />
      </mesh>
      </group>}
      {powered && antennaInstalled && (
        <group position={[0.35, 0.51 + antennaHeight, 0.22]} userData={{ antennaPattern: true }}>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.42, 0.025, 8, 40]} />
            <meshBasicMaterial color="#7fd4c1" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
            <torusGeometry args={[0.28, 0.018, 8, 32]} />
            <meshBasicMaterial color="#7fd4c1" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        </group>
      )}
      {powered && !antennaInstalled && (
        <mesh position={[0.35, 0.5 + antennaHeight, 0.22]} raycast={() => null} userData={{ vtxOverheat: true }}>
          <sphereGeometry args={[0.18, 16, 12]} />
          <meshBasicMaterial color="#f1a08e" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
      <mesh position={[-0.48, 0.04, 0]} castShadow>
        <boxGeometry args={[0.16, 0.2, 0.54]} />
        <meshStandardMaterial color="#d6d4c5" roughness={0.5} />
      </mesh>
      {[-0.18, -0.06, 0.06, 0.18].map((z) => (
        <mesh key={z} position={[-0.57, 0.04, z]}>
          <boxGeometry args={[0.025, 0.07, 0.055]} />
          <meshStandardMaterial color="#5b5b4e" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[-0.3, 0.13, -0.3]}>
        <cylinderGeometry args={[0.055, 0.055, 0.04, 20]} />
        <meshStandardMaterial color="#c8f57a" emissive="#c8f57a" emissiveIntensity={powered ? 2 : 0} />
      </mesh>
    </group>
  );
}

export function ReceiverModule({ powered }: { powered: boolean }) {
  const receiver = useFreeAssemblyStore((state) => getEquipmentOption("receiver", state.equipment.receiver));
  const antennas = useMemo(() => [-1, 1].map((side) => new TubeGeometry(new CatmullRomCurve3([
    new Vector3(side * 0.24, 0.1, 0.18),
    new Vector3(side * 0.25, 0.38, 0.2),
    new Vector3(side * 0.25, 0.68, 0.22),
    new Vector3(side * 0.25 - 0.3, 0.72, 0.22),
    new Vector3(side * 0.25 + 0.3, 0.72, 0.22),
  ]), 24, 0.018, 7, false)), []);
  useEffect(() => () => antennas.forEach((geometry) => geometry.dispose()), [antennas]);
  return (
    <group>
      <RoundedBox args={[0.65, 0.075, 0.5]} radius={0.035} smoothness={2} castShadow>
        <meshStandardMaterial color={receiver.id === "happymodel-ep1-dual" ? "#393044" : receiver.visual.bodyColor ?? "#202724"} metalness={0.18} roughness={0.58} />
      </RoundedBox>
      {[-0.13, 0.13].map((x) => (
        <mesh key={x} position={[x, 0.075, -0.04]} castShadow>
          <boxGeometry args={[0.18, 0.075, 0.2]} />
          <meshStandardMaterial color="#242927" metalness={0.3} roughness={0.45} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 0.24, 0.08, 0.18]}>
            <boxGeometry args={[0.12, 0.09, 0.12]} />
            <meshStandardMaterial color="#c8c4ad" metalness={0.72} roughness={0.3} />
          </mesh>
          <mesh position={[side * 0.24, 0.135, 0.18]}>
            <cylinderGeometry args={[0.042, 0.042, 0.025, 20]} />
            <meshStandardMaterial color="#d2ad4e" metalness={0.88} roughness={0.24} />
          </mesh>
          <mesh position={[side * 0.25, 0.7, 0.22]} castShadow>
            <boxGeometry args={[0.13, 0.1, 0.09]} />
            <meshStandardMaterial color="#252b28" roughness={0.78} />
          </mesh>
        </group>
      ))}
      {antennas.map((geometry, index) => (
        <mesh key={index} geometry={geometry} castShadow>
          <meshStandardMaterial color={receiver.visual.accentColor ?? "#303835"} roughness={0.68} />
        </mesh>
      ))}
      {[-0.18, -0.06, 0.06, 0.18].map((x) => (
        <mesh key={x} position={[x, 0.045, -0.25]}>
          <boxGeometry args={[0.07, 0.018, 0.09]} />
          <meshStandardMaterial color="#d3b45e" metalness={0.8} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 0.095, -0.16]}>
        <cylinderGeometry args={[0.035, 0.035, 0.025, 16]} />
        <meshStandardMaterial color="#c8f57a" emissive="#c8f57a" emissiveIntensity={powered ? 2 : 0} />
      </mesh>
    </group>
  );
}

function makeCapacitorLabel(text: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#222927";
  context.fillRect(0, 0, 512, 256);
  context.fillStyle = "#d2d5ca";
  context.fillRect(32, 0, 52, 256);
  context.fillStyle = "#c5ccc5";
  context.textAlign = "center";
  const [value, voltage] = text.split(" · ");
  context.font = "700 54px Arial, sans-serif";
  context.fillText(value, 300, 86);
  context.font = "600 40px Arial, sans-serif";
  context.fillText(voltage ?? "", 300, 137);
  context.font = "600 30px Arial, sans-serif";
  context.fillText("LOW ESR", 300, 190);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function CapacitorModule() {
  const capacitor = useFreeAssemblyStore((state) => getEquipmentOption("capacitor", state.equipment.capacitor));
  const radius = capacitor.visual.capacitorRadius ?? 0.24;
  const height = capacitor.visual.capacitorHeight ?? 0.58;
  const insulated = useFreeAssemblyStore((state) => state.assembly.capacitorInsulated);
  const label = useMemo(() => makeCapacitorLabel(capacitor.shortName), [capacitor.shortName]);
  useEffect(() => () => label.dispose(), [label]);
  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, height, 40]} />
        <meshStandardMaterial map={label} roughness={0.48} metalness={0.18} />
      </mesh>
      {[0.025, height + 0.01].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[radius * 0.9, radius * 0.9, 0.025, 36]} />
          <meshStandardMaterial color="#a8b1ab" metalness={0.82} roughness={0.28} />
        </mesh>
      ))}
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} position={[0, height + 0.027, 0]} rotation={[0, angle, 0]}>
          <boxGeometry args={[radius * 1.15, 0.008, 0.018]} />
          <meshStandardMaterial color="#59625d" metalness={0.72} roughness={0.35} />
        </mesh>
      ))}
      {[0.1, -0.1].map((x, index) => (
        <mesh key={x} position={[x, index === 0 ? -0.03 : 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, index === 0 ? 0.28 : 0.22, 12]} />
          <meshStandardMaterial color={index === 0 ? "#b74338" : "#222825"} roughness={0.55} />
        </mesh>
      ))}
      {insulated && [0.1, -0.1].map((x) => (
        <mesh key={x} position={[x, -0.02, 0]}>
          <cylinderGeometry args={[0.062, 0.062, 0.2, 14]} />
          <meshStandardMaterial color="#161b19" roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}

export function Xt60Plug() {
  const geometry = useMemo(() => {
    const shape = new Shape();
    shape.moveTo(-0.36, -0.19);
    shape.lineTo(0.36, -0.19);
    shape.lineTo(0.36, 0.08);
    shape.lineTo(0.24, 0.19);
    shape.lineTo(-0.24, 0.19);
    shape.lineTo(-0.36, 0.08);
    shape.closePath();
    return new ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 });
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const lead = useFreeAssemblyStore((state) => state.assembly.xt60);
  return (
    <group position={[0, 0.62, 2.3]} userData={{ xt60Insulated: lead.insulated }}>
      <mesh geometry={geometry} castShadow>
        <meshStandardMaterial color="#d5a92e" roughness={0.48} />
      </mesh>
      {XT60_LEADS.map(({ polarity, x }) => {
        const soldered = lead.connector[polarity];
        return (
          <group key={polarity} position={[x, 0.02, 0]}>
            {soldered && !lead.insulated && (
              <mesh position={[0, 0, -0.05]}>
                <sphereGeometry args={[0.07, 14, 10]} />
                <meshStandardMaterial color="#c9d0cb" metalness={0.88} roughness={0.22} />
              </mesh>
            )}
            {lead.heatshrinkFitted && (
              <mesh position={[0, 0, lead.insulated ? -0.09 : -0.42]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={lead.insulated ? [0.085, 0.07, 0.24, 16] : [0.075, 0.075, 0.2, 16]} />
                <meshStandardMaterial color={polarity === "positive" ? "#8f2f28" : "#141917"} roughness={0.85} />
              </mesh>
            )}
          </group>
        );
      })}
      {[-0.17, 0.17].map((x) => (
        <group key={x} position={[x, 0, 0.635]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.1, 0.1, 0.035, 24]} />
            <meshStandardMaterial color="#37392e" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.025, 0]}>
            <torusGeometry args={[0.072, 0.018, 8, 24]} />
            <meshStandardMaterial color="#d8b654" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
