import { blockReason, type BlockReason } from "./mistakes.ts";

/** The part of the equipment that decides whether the battery may power the drone. */
export interface PowerSpecs {
  batteryName: string;
  batteryCells: number;
  motorName: string;
  /** Lowest and highest LiPo cell count the motors are rated for. */
  motorCells: readonly [number, number];
}

/** Why the chosen battery must not power these motors; null when they match. */
export type VtxProtocol = "smartaudio" | "tramp";

export const VTX_PROTOCOL_LABELS: Record<VtxProtocol, string> = { smartaudio: "SmartAudio", tramp: "IRC Tramp" };

export interface VtxCompatibilitySpecs {
  vtxName: string;
  vtxProtocol: VtxProtocol;
  stackName: string;
  stackProtocol: VtxProtocol;
}

export function getVtxCompatibilityReason(specs: VtxCompatibilitySpecs): BlockReason | null {
  if (specs.vtxProtocol === specs.stackProtocol) return null;
  const vtxProtocol = VTX_PROTOCOL_LABELS[specs.vtxProtocol];
  const stackProtocol = VTX_PROTOCOL_LABELS[specs.stackProtocol];
  return blockReason(
    "pad",
    `${specs.vtxName} использует ${vtxProtocol}, а стек ${specs.stackName} предлагает управление через ${stackProtocol}.`,
    "Видеосигнал и питание работать будут, но канал и мощность передатчика с полётного контроллера изменить не получится.",
    "Выберите стек и видеопередатчик с одинаковым протоколом управления.",
  );
}

export function getPowerCompatibilityReason(specs: PowerSpecs): BlockReason | null {
  const [minCells, maxCells] = specs.motorCells;
  if (specs.batteryCells >= minCells && specs.batteryCells <= maxCells) return null;
  const tooHigh = specs.batteryCells > maxCells;
  return blockReason(
    "power-safety",
    `Аккумулятор ${specs.batteryName} (${specs.batteryCells}S) не подходит моторам ${specs.motorName}: они рассчитаны на ${minCells}–${maxCells}S.`,
    tooHigh
      ? "Перенапряжение раскрутит моторы выше допустимых оборотов: обмотки и регуляторы перегреются и сгорят."
      : "Напряжения не хватит: моторы не дадут нужной тяги, а регуляторы будут работать на пределе.",
    `Вернитесь к комплектации и выберите аккумулятор на ${minCells}–${maxCells}S или другие моторы.`,
  );
}
