import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { DoubleSide } from "three";
import { getFlightStack, resolveBoardConnection } from "../config/flight-stacks";
import { droneTargetKey, getFcConnectionTargets } from "../config/drone-wiring";
import { getBoardPositionAccuracy } from "../../../features/lesson-b02-04/geometry/interaction.zones";
import {
  useLessonStore,
  type CameraPreset,
  type DraggablePart,
  type Position3,
} from "../store/lesson-store";
import { FlightController } from "./FlightController";
import { MOUNT_HOLES } from "./flight-controller-layout";

const CAMERA_POSITIONS: Record<CameraPreset, { position: Position3; target: Position3 }> = {
  ISO: { position: [6.8, 7.0, 7.4], target: [0, 0.55, 0] },
  TOP: { position: [0, 9.3, 0.41], target: [0, 0.65, 0.4] },
  CLOSE: { position: [2.1, 3.4, 5.1], target: [0, 0.95, 0] },
  SIDE: { position: [4.8, 3.3, 3.3], target: [0, 0.95, 0] },
};

const EXPLODED_CAMERA_POSITIONS: Record<CameraPreset, { position: Position3; target: Position3 }> = {
  ISO: { position: [6.8, 7.2, 7.6], target: [0.4, 1.45, 0] },
  TOP: { position: [0.4, 12.5, 0.41], target: [0.4, 1.1, 0.4] },
  CLOSE: { position: [4.6, 5.4, 6.8], target: [0.4, 1.65, 0] },
  SIDE: { position: [7.5, 4.8, 5.2], target: [0.4, 1.45, 0] },
};

function CameraRig({ preset }: { preset: CameraPreset }) {
  const camera = useThree((state) => state.camera);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const stackAssembly = useLessonStore((state) => state.stackAssembly);
  const controls = useRef<OrbitControlsImpl>(null);

  useEffect(() => {
    const exploded = stackAssembly === "FC_REMOVED";
    const base = exploded ? EXPLODED_CAMERA_POSITIONS[preset] : CAMERA_POSITIONS[preset];
    const pad = getFlightStack(selectedStackId).videoPad;
    const next = !exploded && (preset === "CLOSE" || preset === "SIDE")
      ? { ...base, target: [pad.x, 1.02, pad.z] as Position3 }
      : base;
    camera.position.set(...next.position);
    camera.lookAt(...next.target);
    if (controls.current) {
      controls.current.target.set(...next.target);
      controls.current.update();
    }
  }, [camera, preset, selectedStackId, stackAssembly]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableRotate={false}
      enablePan={false}
      minDistance={3}
      maxDistance={16}
      zoomSpeed={0.65}
    />
  );
}

function SimulationLoop({ onReady }: { onReady: () => void }) {
  const tick = useLessonStore((state) => state.tick);
  const readySent = useRef(false);
  useFrame((_, delta) => {
    if (!readySent.current) {
      readySent.current = true;
      onReady();
    }
    tick(Math.min(delta, 0.1));
  });
  return null;
}

function useDragPart(part: DraggablePart) {
  const gl = useThree((state) => state.gl);
  const setDraggingPart = useLessonStore((state) => state.setDraggingPart);
  const activeStep = part === "board" ? "S03" : "S05";
  return {
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      if (useLessonStore.getState().lesson.step !== activeStep) return;
      setDraggingPart(part);
      gl.domElement.setPointerCapture(event.pointerId);
      document.body.style.cursor = "grabbing";
    },
    onPointerUp: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      setDraggingPart(null);
      if (gl.domElement.hasPointerCapture(event.pointerId)) {
        gl.domElement.releasePointerCapture(event.pointerId);
      }
      document.body.style.cursor = "default";
    },
    onPointerOver: () => {
      if (useLessonStore.getState().lesson.step === activeStep) document.body.style.cursor = "grab";
    },
    onPointerOut: () => {
      if (!useLessonStore.getState().draggingPart) document.body.style.cursor = "default";
    },
  };
}

function WorkPlane() {
  const moveBoard = useLessonStore((state) => state.moveBoard);
  const moveWire = useLessonStore((state) => state.moveWire);
  const setDraggingPart = useLessonStore((state) => state.setDraggingPart);

  const move = (event: ThreeEvent<PointerEvent>) => {
    const part = useLessonStore.getState().draggingPart;
    if (!part) return;
    event.stopPropagation();
    const { x, z } = event.point;
    if (part === "board") moveBoard([x, 0.95, z]);
    else moveWire([x, 1.08, z]);
  };

  return (
    <mesh
      position={[0, 1.0, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerMove={move}
      onPointerUp={() => {
        setDraggingPart(null);
        document.body.style.cursor = "default";
      }}
    >
      <planeGeometry args={[9, 6]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} side={DoubleSide} />
    </mesh>
  );
}

function Workbench() {
  return (
    <group>
      <mesh receiveShadow position={[0, -0.18, 0]}>
        <boxGeometry args={[9, 0.3, 6]} />
        <meshStandardMaterial color="#151d1c" roughness={0.86} />
      </mesh>
      <gridHelper args={[10, 24, "#31433d", "#202c28"]} position={[0, -0.02, 0]} />
    </group>
  );
}

function ZoneMarkers() {
  const step = useLessonStore((state) => state.lesson.step);
  const boardPosition = useLessonStore((state) => state.boardPosition);
  if (step === "S03") {
    const active = getBoardPositionAccuracy(boardPosition) >= 0.8;
    return (
      <group>
        {MOUNT_HOLES.map(([x, , z], index) => (
          <mesh key={index} position={[x, 1.08, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.28, 32]} />
            <meshBasicMaterial color={active ? "#c8f57a" : "#d7b75d"} transparent opacity={0.9} depthWrite={false} side={DoubleSide} />
          </mesh>
        ))}
      </group>
    );
  }
  return null;
}

function LessonPadTargets() {
  const step = useLessonStore((state) => state.lesson.step);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const attemptWirePad = useLessonStore((state) => state.attemptWirePad);
  const config = getFlightStack(selectedStackId);
  if (step !== "S05") return null;
  return (
    <group>
      {getFcConnectionTargets(config).map((target) => {
        const point = resolveBoardConnection(config, target);
        return (
          <mesh
            key={droneTargetKey(target)}
            position={[point[0], point[1] + 0.99, point[2]]}
            userData={{ lessonPad: droneTargetKey(target) }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              attemptWirePad(target);
            }}
          >
            <boxGeometry args={[0.2, 0.1, 0.2]} />
            <meshBasicMaterial color="#d7b75d" transparent opacity={0.38} wireframe depthWrite={false} />
          </mesh>
        );
      })}
    </group>
  );
}

function Wire() {
  const position = useLessonStore((state) => state.wirePosition);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const drag = useDragPart("wire");
  const edge = getFlightStack(selectedStackId).videoPad.edge;
  const rotation = edge === "bottom" ? Math.PI / 2 : edge === "right" ? Math.PI : edge === "top" ? -Math.PI / 2 : 0;
  return (
    <group position={position} rotation={[0, rotation, 0]} {...drag}>
      <mesh position={[-1.085, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.095, 0.095, 1.45, 24]} />
        <meshStandardMaterial color="#d2a72e" roughness={0.65} />
      </mesh>
      <mesh position={[-0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 0.36, 20]} />
        <meshStandardMaterial color="#c8d0ca" metalness={0.82} roughness={0.3} />
      </mesh>
    </group>
  );
}

function Joint() {
  const simulation = useLessonStore((state) => state.simulation);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const pad = getFlightStack(selectedStackId).videoPad;
  const rotation = pad.edge === "bottom" ? Math.PI / 2 : pad.edge === "right" ? Math.PI : pad.edge === "top" ? -Math.PI / 2 : 0;
  const scale = Math.max(0.025, Math.min(1.45, simulation.solderVolume));
  return (
    <group position={[pad.x, 1.075, pad.z]} rotation={[0, rotation, 0]} visible={simulation.solderVolume > 0.02}>
      <mesh position={[-0.045, 0, 0]} scale={[scale * 0.13, scale * 0.08, scale * 0.1]}>
        <sphereGeometry args={[1, 32, 20]} />
        <meshStandardMaterial
          color={simulation.wetting > 0.75 ? "#d5e0da" : "#8f8875"}
          metalness={0.82}
          roughness={simulation.wetting > 0.75 ? 0.24 : 0.55}
        />
      </mesh>
    </group>
  );
}

function SceneContent({ onReady }: { onReady: () => void }) {
  const camera = useLessonStore((state) => state.camera);
  const setDraggingPart = useLessonStore((state) => state.setDraggingPart);
  const stackAssembly = useLessonStore((state) => state.stackAssembly);
  const boardDrag = useDragPart("board");
  return (
    <>
      <color attach="background" args={["#0e1514"]} />
      <fog attach="fog" args={["#0e1514", 10, 20]} />
      <ambientLight intensity={1.2} />
      <directionalLight position={[4, 7, 5]} intensity={2.6} castShadow />
      <directionalLight position={[-4, 3, -2]} intensity={0.8} color="#8fb9a8" />
      <CameraRig preset={camera} />
      <SimulationLoop onReady={onReady} />
      <Workbench />
      <WorkPlane />
      <FlightController drag={boardDrag} />
      <ZoneMarkers />
      <LessonPadTargets />
      {stackAssembly === "ASSEMBLED" && <Wire />}
      {stackAssembly === "ASSEMBLED" && <Joint />}
      <group onPointerUp={() => setDraggingPart(null)} />
    </>
  );
}

export function LessonScene() {
  const [ready, setReady] = useState(false);
  const step = useLessonStore((state) => state.lesson.step);
  const camera = useLessonStore((state) => state.camera);
  const solderingStarted = useLessonStore((state) => state.solderingStarted);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const stackAssembly = useLessonStore((state) => state.stackAssembly);
  const stack = getFlightStack(selectedStackId);
  const sceneHelp = stackAssembly === "FC_REMOVED"
    ? "FC снят · осмотрите ESC, MOSFET и силовые площадки"
    : stackAssembly === "CABLE_REMOVED"
      ? "Жгут отсоединён · нажмите на FC или кнопку «Снять полётный контроллер»"
      : (step === "S00" || step === "S12")
        ? "Нажмите на 8-pin жгут, чтобы начать разборку стека"
        : step === "S03"
          ? "Перетащите собранный стек FC + ESC на четыре монтажные точки"
          : step === "S05"
            ? `Выберите видеовыход на ${stack.fcName} по маркировке или перетащите жёлтый провод вручную`
            : solderingStarted && ["S06", "S07", "S08", "S09", "S10"].includes(step)
              ? "Пайка выполняется автоматически · провод зафиксирован"
              : step === "S06"
                ? "Провод уложен · нажмите «Припаять» на панели шага"
                : "Рабочая сцена · колёсико — масштаб";
  return (
    <div className="scene-shell" aria-label="Интерактивная 3D-сцена сборки полётного контроллера и пайки провода">
      <div className={ready ? "scene-poster ready" : "scene-poster"} aria-hidden="true">
        <svg viewBox="0 0 800 480" role="presentation">
          <path d="M170 285 425 150 650 260 390 405Z" fill="#173c32" stroke="#426255" strokeWidth="3" />
          <path d="m325 278 92-48 70 38-94 50Z" fill="#c69d49" />
          <path d="m425 318 64-34 62 34-66 36Z" fill="#b98c42" />
          <path d="m280 290 120 20" stroke="#b4483f" strokeWidth="18" strokeLinecap="round" />
          <path d="m395 310 35 5" stroke="#d8c9a4" strokeWidth="10" strokeLinecap="round" />
          <ellipse cx="420" cy="305" rx="35" ry="17" fill="#d5e0da" opacity="0.9" />
        </svg>
        <span>Инициализация рабочей сцены…</span>
      </div>
      <Canvas
        shadows
        dpr={[1, 1.5]}
        camera={{ position: CAMERA_POSITIONS.ISO.position, fov: 42, near: 0.1, far: 60 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        fallback={<div className="scene-fallback">3D недоступно. Используйте кнопки управления справа.</div>}
        onPointerMissed={() => useLessonStore.getState().setDraggingPart(null)}
      >
        <SceneContent onReady={() => setReady(true)} />
      </Canvas>
      <div className="scene-readout" aria-live="polite">
        <span className="readout-dot" />
        РАБОЧАЯ СЦЕНА · {step} · {camera}
      </div>
      <div className="scene-help">{sceneHelp}</div>
    </div>
  );
}
