import { getPowerSpecs } from "../config/drone-equipment";
import { useFreeAssemblyStore } from "../store/free-assembly-store";

const FULL_CELL_VOLTAGE = 4.2;

/** What the goggles would show from the VTX on the bench: camera picture with the Betaflight OSD, drone disarmed. */
export function VtxPreview() {
  const batteryCells = useFreeAssemblyStore((state) => getPowerSpecs(state.equipment).batteryCells);
  const motorSpinChecked = useFreeAssemblyStore((state) => state.assembly.powerTested);
  const voltage = (batteryCells * FULL_CELL_VOLTAGE).toFixed(1);
  return (
    <figure className="vtx-preview" aria-label="Изображение с видеопередатчика">
      <svg viewBox="0 0 320 180" role="img" aria-label={`OSD: ${voltage} В, ${batteryCells}S, DISARMED`}>
        <defs>
          <linearGradient id="vtx-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#5b7a8c" />
            <stop offset="0.55" stopColor="#9fb3b0" />
            <stop offset="0.56" stopColor="#3f4a3c" />
            <stop offset="1" stopColor="#262c24" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#vtx-sky)" />
        <path d="M0 120 60 104 120 112 190 96 250 108 320 100 320 180 0 180Z" fill="#2f382d" opacity="0.8" />
        <g fill="#ffffff" fontFamily="monospace" fontSize="11" stroke="#000000" strokeWidth="0.4" paintOrder="stroke">
          <text x="10" y="18">{`${voltage}V`}</text>
          <text x="10" y="32">{`${batteryCells}S`}</text>
          <text x="310" y="18" textAnchor="end">RSSI 99</text>
          <text x="310" y="32" textAnchor="end">R1 5658</text>
          <text x="160" y="94" textAnchor="middle" fontSize="13">{motorSpinChecked ? "DISARMED" : "MOTOR TEST"}</text>
          <text x="10" y="170">00:00</text>
          <text x="310" y="170" textAnchor="end">25MW</text>
        </g>
        <path d="M146 100h10m8 0h10M160 94v-6" stroke="#ffffff" strokeWidth="1.5" />
      </svg>
      <figcaption>VTX · очки</figcaption>
    </figure>
  );
}
