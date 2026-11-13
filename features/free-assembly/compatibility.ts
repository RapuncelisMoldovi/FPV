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
