import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  CanvasTexture,
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  MathUtils,
  Path,
  Shape,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from "three";
import type { FlightStackDefinition, Point3 } from "../config/flight-stacks";
import { useLessonStore } from "../store/lesson-store";
import { MOUNT_HOLES } from "./flight-controller-layout";
import { ComponentTarget, ComponentVisual } from "./ComponentTarget";
import { ESC_BATTERY_PADS, ESC_MOTOR_PADS, ESC_OFFSET_Y } from "./esc-layout";
import type { StackLayerPointerHandlers } from "./FlightController";

function createEscGeometry() {
  const shape = new Shape();
  const corner = 0.3;
  shape.moveTo(-2 + corner, -2);
  shape.lineTo(2 - corner, -2);
  shape.lineTo(2, -2 + corner);
  shape.lineTo(2, 2 - corner);
  shape.lineTo(2 - corner, 2);
  shape.lineTo(-2 + corner, 2);
  shape.lineTo(-2, 2 - corner);
  shape.lineTo(-2, -2 + corner);
  shape.closePath();
  for (const [x, , z] of MOUNT_HOLES) {
    const hole = new Path();
    hole.absarc(x, -z, 0.205, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.018,
    bevelThickness: 0.015,
    curveSegments: 20,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function makeEscTexture(config: FlightStackDefinition) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1024;
  const context = canvas.getContext("2d");
  if (context) {
    const point = (x: number, z: number) => ({ x: (x + 2) * 256, y: (z + 2) * 256 });
    const label = (text: string, x: number, z: number, size = 30, rotation = 0) => {
      const p = point(x, z);
      context.save();
      context.translate(p.x, p.y);
      context.rotate(rotation);
      context.fillStyle = "#d5d9cd";
      context.font = `600 ${size}px Arial, sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(text, 0, 0);
      context.restore();
    };
    label(config.escName.replace(" 4-in-1", ""), 0, 0.18, 36);
    label(`${config.current} · ${config.voltage}`, 0, 0.52, 25);
    label("4-IN-1 ESC", 0, -0.2, 24);
    label("BAT+", -0.5, 1.55, 26);
    label("BAT−", 0.5, 1.55, 26);
    [-1, 1].forEach((side) => {
      [-0.9, -0.3, 0.3, 0.9].forEach((z, index) => {
        label(`M${side < 0 ? index + 1 : 8 - index}`, side * 1.67, z, 22, side * Math.PI / 2);
      });
    });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function Mosfet({ position, metal }: { position: Point3; metal: boolean }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.4, 0.13, 0.36]} />
        <meshStandardMaterial color={metal ? "#aeb6b0" : "#292e2b"} metalness={metal ? 0.75 : 0.28} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.072, 0]}>
        <boxGeometry args={[0.31, 0.018, 0.27]} />
        <meshStandardMaterial color={metal ? "#c2c8c2" : "#363c38"} metalness={0.55} roughness={0.3} />
      </mesh>
    </group>
  );
}

function EscMotorPads() {
  return (
    <group>
      {ESC_MOTOR_PADS.flatMap((phases, motorIndex) => phases.map((position, phaseIndex) => (
        <mesh key={`${motorIndex}-${phaseIndex}`} position={position}>
          <boxGeometry args={[0.26, 0.035, 0.21]} />
          <meshStandardMaterial color="#d5b359" metalness={0.8} roughness={0.25} />
        </mesh>
      )))}
      {Object.values(ESC_BATTERY_PADS).map((position) => (
        <group key={position[0]} position={position}>
          <mesh>
            <boxGeometry args={[0.62, 0.04, 0.35]} />
            <meshStandardMaterial color="#dfba5b" metalness={0.82} roughness={0.24} />
          </mesh>
          <mesh position={[0, 0.025, 0.05]}>
            <cylinderGeometry args={[0.12, 0.12, 0.025, 24]} />
            <meshStandardMaterial color="#282c27" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function BatteryLeads() {
  const geometries = useMemo(() => [
    new TubeGeometry(new CatmullRomCurve3([
      { x: -0.52, y: 0.1, z: 1.95 },
      { x: -0.52, y: 0.08, z: 2.35 },
      { x: -0.68, y: -0.02, z: 2.8 },
    ].map((p) => new Vector3(p.x, p.y, p.z))), 16, 0.075, 10, false),
    new TubeGeometry(new CatmullRomCurve3([
      { x: 0.52, y: 0.1, z: 1.95 },
      { x: 0.52, y: 0.08, z: 2.35 },
      { x: 0.68, y: -0.02, z: 2.8 },
    ].map((p) => new Vector3(p.x, p.y, p.z))), 16, 0.075, 10, false),
  ], []);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);
  return (
    <group>
      {geometries.map((geometry, index) => (
        <mesh key={index} geometry={geometry} castShadow>
          <meshStandardMaterial color={index === 0 ? "#a43d32" : "#202522"} roughness={0.65} />
        </mesh>
      ))}
    </group>
  );
}

function StackCable({ config, interactive }: { config: FlightStackDefinition; interactive: boolean }) {
  const storeStackAssembly = useLessonStore((state) => state.stackAssembly);
  const stackAssembly = interactive ? storeStackAssembly : "ASSEMBLED";
  const lessonStep = useLessonStore((state) => state.lesson.step);
  const dispatchStackAssembly = useLessonStore((state) => state.dispatchStackAssembly);
  const cableGroup = useRef<Group>(null);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  const connectorX = config.connectors.find((connector) => connector.pins === 8)?.position[0] ?? 0;
  const canRemove = interactive && stackAssembly === "ASSEMBLED" && (lessonStep === "S00" || lessonStep === "S12");
  const geometries = useMemo(() => Array.from({ length: 8 }, (_, index) => {
    const offset = (index - 3.5) * 0.09;
    return new TubeGeometry(new CatmullRomCurve3([
      new Vector3(offset, -0.48, -1.56),
      new Vector3(offset * 0.7 + connectorX * 0.3, -0.22, -1.82),
      new Vector3(connectorX + offset, 0.12, -1.5),
    ]), 12, 0.026, 7, false);
  }), [connectorX]);
  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);

  useFrame((_, delta) => {
    if (!cableGroup.current) return;
    const removed = stackAssembly !== "ASSEMBLED";
    const target: Point3 = removed ? [-2.2, -0.15, 2.5] : [0, 0, 0];
    if (reducedMotion) {
      cableGroup.current.position.set(...target);
      return;
    }
    cableGroup.current.position.x = MathUtils.damp(cableGroup.current.position.x, target[0], 8, delta);
    cableGroup.current.position.y = MathUtils.damp(cableGroup.current.position.y, target[1], 8, delta);
    cableGroup.current.position.z = MathUtils.damp(cableGroup.current.position.z, target[2], 8, delta);
  });

  const removeCable = (event: ThreeEvent<MouseEvent>) => {
    if (!canRemove) return;
    event.stopPropagation();
    dispatchStackAssembly({ type: "REMOVE_CABLE" });
  };

  return (
    <group
      ref={cableGroup}
      onClick={removeCable}
      onPointerOver={() => {
        if (canRemove) document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "default";
      }}
    >
      {geometries.map((geometry, index) => (
        <mesh key={index} geometry={geometry}>
          <meshStandardMaterial color={index === 0 ? "#a94438" : index === 1 ? "#252a27" : "#c5aa59"} roughness={0.65} />
        </mesh>
      ))}
      <mesh position={[0, -0.48, -1.56]} castShadow>
        <boxGeometry args={[0.88, 0.18, 0.28]} />
        <meshStandardMaterial color="#d9d7c7" roughness={0.48} />
      </mesh>
      <mesh position={[connectorX, 0.12, -1.5]} castShadow>
        <boxGeometry args={[0.88, 0.18, 0.28]} />
        <meshStandardMaterial color="#d9d7c7" roughness={0.48} />
      </mesh>
      <mesh position={[connectorX / 2, -0.15, -1.58]}>
        <boxGeometry args={[1.4, 0.95, 0.7]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function EscBoard({
  config,
  interactive = true,
  offsetX = 0,
  offsetY = 0,
  offsetZ = 0,
  separated = false,
  targetsDisabled = false,
  layerDrag,
}: {
  config: FlightStackDefinition;
  interactive?: boolean;
  offsetX?: number;
  offsetY?: number;
  offsetZ?: number;
  separated?: boolean;
  targetsDisabled?: boolean;
  layerDrag?: StackLayerPointerHandlers;
}) {
  const geometry = useMemo(() => createEscGeometry(), []);
  const texture = useMemo(() => makeEscTexture(config), [config]);
  const boardGroup = useRef<Group>(null);
  useEffect(() => () => {
    geometry.dispose();
    texture.dispose();
  }, [geometry, texture]);

  useFrame((_, delta) => {
    if (!boardGroup.current) return;
    boardGroup.current.position.x = MathUtils.damp(boardGroup.current.position.x, offsetX, 10, delta);
    boardGroup.current.position.y = MathUtils.damp(boardGroup.current.position.y, ESC_OFFSET_Y + offsetY, 10, delta);
    boardGroup.current.position.z = MathUtils.damp(boardGroup.current.position.z, offsetZ, 10, delta);
  });

  const mosfets = useMemo(() => {
    const perSide = config.escMosfets / 4;
    return [-1, 1].flatMap((side) => [-1, 1].flatMap((zSide) =>
      Array.from({ length: perSide }, (_, index) => ({
        position: [side * (0.62 + index * 0.43), 0.14, zSide * 1.12] as Point3,
      })),
    ));
  }, [config.escMosfets]);

  return (
    <group>
      <group ref={boardGroup} position={[offsetX, ESC_OFFSET_Y + offsetY, offsetZ]} userData={{ stackLayer: "lower" }} {...layerDrag}>
        <ComponentVisual id="esc">
          <mesh geometry={geometry} position={[0, -0.055, 0]} castShadow receiveShadow>
            <meshStandardMaterial color={config.escColor} roughness={0.6} metalness={0.08} />
          </mesh>
          <mesh position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.92, 3.92]} />
            <meshBasicMaterial map={texture} transparent depthWrite={false} side={DoubleSide} />
          </mesh>
          {MOUNT_HOLES.map((hole, index) => (
            <mesh key={index} position={hole} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.24, 0.025, 10, 32]} />
              <meshStandardMaterial color="#d6b65c" metalness={0.82} roughness={0.25} />
            </mesh>
          ))}
          {config.escHeatSink && (
            <group>
              <mesh position={[0, 0.24, 0]} castShadow>
                <boxGeometry args={[1.38, 0.14, 1.5]} />
                <meshStandardMaterial color="#454e49" metalness={0.82} roughness={0.26} />
              </mesh>
              {Array.from({ length: 9 }, (_, index) => (
                <mesh key={index} position={[(index - 4) * 0.145, 0.38, 0]} castShadow>
                  <boxGeometry args={[0.055, 0.2, 1.42]} />
                  <meshStandardMaterial color="#69736e" metalness={0.88} roughness={0.24} />
                </mesh>
              ))}
              {[-0.48, 0.48].map((x) => (
                <mesh key={x} position={[x, 0.495, 0]}>
                  <cylinderGeometry args={[0.075, 0.075, 0.025, 20]} />
                  <meshStandardMaterial color="#b2bab5" metalness={0.9} roughness={0.22} />
                </mesh>
              ))}
            </group>
          )}
        </ComponentVisual>
        <ComponentVisual id="mosfets">
          {mosfets.map(({ position }, index) => (
            <Mosfet key={index} position={position} metal={config.variant === "holybro"} />
          ))}
        </ComponentVisual>
        <ComponentVisual id="pads"><EscMotorPads /></ComponentVisual>
        <ComponentVisual id="power-input"><BatteryLeads /></ComponentVisual>
        <ComponentVisual id="connectors">
          <mesh position={[0, 0.16, -1.58]} castShadow>
            <boxGeometry args={[0.95, 0.24, 0.32]} />
            <meshStandardMaterial color="#d9d7c7" roughness={0.48} />
          </mesh>
        </ComponentVisual>
        <ComponentTarget id="esc" position={[0, 0.28, 1.66]} size={[2.4, 0.3, 0.26]} disabled={targetsDisabled} />
        <ComponentTarget id="power-input" position={[0, 0.08, 2.38]} size={[1.8, 0.38, 1.04]} disabled={targetsDisabled} />
        {mosfets.map(({ position }, index) => (
          <ComponentTarget
            key={`mosfet-target-${index}`}
            id="mosfets"
            position={[position[0], position[1] + 0.04, position[2]]}
            size={[0.48, 0.3, 0.44]}
            disabled={targetsDisabled}
          />
        ))}
      </group>

      {!separated && MOUNT_HOLES.map(([x, , z], index) => (
        <group key={index} position={[x, -0.33, z]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.105, 0.105, 0.58, 16]} />
            <meshStandardMaterial color="#b39850" metalness={0.82} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.08, 20]} />
            <meshStandardMaterial color="#343c37" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {!separated && <ComponentVisual id="connectors"><StackCable config={config} interactive={interactive} /></ComponentVisual>}
      <ComponentTarget id="connectors" position={[-0.75, -0.32, -1.6]} size={[1.2, 0.68, 0.5]} disabled={targetsDisabled || separated} />
    </group>
  );
}
