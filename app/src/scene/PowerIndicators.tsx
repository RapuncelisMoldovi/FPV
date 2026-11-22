import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { MeshStandardMaterial } from "three";
import type { Point3 } from "../config/flight-stacks";
import { MOTOR_PART_IDS, type MotorPartId } from "../../../features/free-assembly/free-assembly.js";
import { ESC_MOTOR_PADS, escPointToWorld, fcPointToWorld } from "./esc-layout";

const FC_LED: Point3 = [1.25, 0.12, -1.25];
const ESC_LED: Point3 = [1.25, 0.1, -1.55];
const ESC_ARMING_PERIOD = 1.6;

/** Board LEDs with the battery connected; the ESC LED pulses like its start-up tones until the motor spin is checked. */
export function PowerIndicators({ escSignalling, testingMotorId }: { escSignalling: boolean; testingMotorId: MotorPartId | null }) {
  const escMaterial = useRef<MeshStandardMaterial>(null);
  const motorMaterials = useRef<Array<MeshStandardMaterial | null>>([]);
  const [reducedMotion, setReducedMotion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(preference.matches);
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  useFrame(({ clock }) => {
    const phase = (clock.elapsedTime % ESC_ARMING_PERIOD) / ESC_ARMING_PERIOD;
    const tone = escSignalling && !reducedMotion ? Math.floor(phase * 4) : -1;
    if (escMaterial.current) escMaterial.current.emissiveIntensity = escSignalling && !reducedMotion ? (tone < 3 ? 2.4 : 0.3) : 1.6;
    motorMaterials.current.forEach((material, index) => {
      if (material) material.opacity = testingMotorId === MOTOR_PART_IDS[index] ? 0.85 : 0;
    });
  });

  return (
    <group userData={{ powerIndicators: true, escSignalling, testingMotorId }}>
      <mesh position={fcPointToWorld(FC_LED)}>
        <sphereGeometry args={[0.05, 12, 8]} />
        <meshStandardMaterial color="#5aa7ff" emissive="#5aa7ff" emissiveIntensity={2} />
      </mesh>
      <mesh position={escPointToWorld(ESC_LED)}>
        <sphereGeometry args={[0.05, 12, 8]} />
        <meshStandardMaterial ref={escMaterial} color="#ff5a4a" emissive="#ff5a4a" emissiveIntensity={1.6} />
      </mesh>
      {ESC_MOTOR_PADS.map((pads, index) => {
        const [x, y, z] = escPointToWorld(pads[1]!);
        return (
          <mesh key={index} position={[x, y + 0.04, z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.2, 0.26, 24]} />
            <meshStandardMaterial
              ref={(material) => { motorMaterials.current[index] = material; }}
              color="#c8f57a"
              emissive="#c8f57a"
              emissiveIntensity={1.2}
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
        );
      })}
    </group>
  );
}
