export const BATTERY_TYPES = ["lipo", "lihv", "liion"] as const;
export type BatteryType = (typeof BATTERY_TYPES)[number];

export interface BatteryTypeSpec {
  id: BatteryType;
  label: string;
  fullCellVoltage: number;
  nominalCellVoltage: number;
  storageCellVoltage: number;
  minCellVoltage: number;
  maxChargeRateC: number;
}

export const BATTERY_TYPE_SPECS: Record<BatteryType, BatteryTypeSpec> = {
  lipo: {
    id: "lipo",
    label: "LiPo",
    fullCellVoltage: 4.2,
    nominalCellVoltage: 3.7,
    storageCellVoltage: 3.8,
    minCellVoltage: 3.5,
    maxChargeRateC: 1,
  },
  lihv: {
    id: "lihv",
    label: "LiHV",
    fullCellVoltage: 4.35,
    nominalCellVoltage: 3.8,
    storageCellVoltage: 3.85,
    minCellVoltage: 3.5,
    maxChargeRateC: 1,
  },
  liion: {
    id: "liion",
    label: "Li-ion",
    fullCellVoltage: 4.1,
    nominalCellVoltage: 3.6,
    storageCellVoltage: 3.7,
    minCellVoltage: 3,
    maxChargeRateC: 1,
  },
};

export const BATTERY_MODES = ["charge", "storage"] as const;
export type BatteryMode = (typeof BATTERY_MODES)[number];
export const BATTERY_MODE_LABELS: Record<BatteryMode, string> = {
  charge: "Заряд",
  storage: "Хранение",
};

export const CHARGE_RATES_C = [0.5, 1, 2] as const;
export const BATTERY_CAPACITIES_MAH = [1100, 1300, 1550, 4500] as const;
export const BATTERY_CELL_COUNTS = [3, 4, 6] as const;

export interface BatterySetup {
  type: BatteryType;
  chargerType: BatteryType;
  cells: number;
  capacityMah: number;
  mode: BatteryMode;
  chargeRateC: number;
  balanceConnected: boolean;
  /** Base voltage of one cell before the simulated imbalance is applied. */
  cellVoltage: number;
  /** Difference between the highest and the lowest cell in millivolts. */
  imbalanceMv: number;
  resistanceMOhm: number;
  temperatureC: number;
}

export type BatteryIssueSeverity = "error" | "warning" | "info" | "ok";

export interface BatteryIssue {
  code: string;
  severity: BatteryIssueSeverity;
  text: string;
}

export interface ResistanceStatus {
  label: string;
  tone: "ok" | "warning" | "error";
}

export interface BatteryEvaluation {
  spec: BatteryTypeSpec;
  chargerSpec: BatteryTypeSpec;
  cellVoltages: number[];
  packVoltage: number;
  packFullVoltage: number;
  packStorageVoltage: number;
  packMinVoltage: number;
  maxCellVoltage: number;
  minCellVoltage: number;
  imbalanceMv: number;
  oneCLimitA: number;
  chargeCurrentA: number;
  chargeCurrentLimitA: number;
  estimatedMinutes: number;
  resistanceStatus: ResistanceStatus;
  issues: BatteryIssue[];
  status: "ok" | "warning" | "error";
  chargeAllowed: boolean;
}

export function createDefaultBatterySetup(): BatterySetup {
  return {
    type: "lipo",
    chargerType: "lipo",
    cells: 6,
    capacityMah: 1300,
    mode: "charge",
    chargeRateC: 1,
    balanceConnected: true,
    cellVoltage: 3.8,
    imbalanceMv: 20,
    resistanceMOhm: 8,
    temperatureC: 25,
  };
}

export function getResistanceStatus(resistanceMOhm: number): ResistanceStatus {
  if (resistanceMOhm <= 6) return { label: "Отлично", tone: "ok" };
  if (resistanceMOhm <= 12) return { label: "Хорошо", tone: "ok" };
  if (resistanceMOhm <= 20) return { label: "Удовлетворительно", tone: "warning" };
  return { label: "Неисправна", tone: "error" };
}

export function getCellVoltages(setup: BatterySetup): number[] {
  const cells = Math.max(1, Math.round(setup.cells));
  const delta = Math.max(0, setup.imbalanceMv) / 1000;
  return Array.from({ length: cells }, (_, index) => {
    if (cells === 1) return roundCellVoltage(setup.cellVoltage);
    if (index === 0) return roundCellVoltage(setup.cellVoltage + delta / 2);
    if (index === cells - 1) return roundCellVoltage(setup.cellVoltage - delta / 2);
    return roundCellVoltage(setup.cellVoltage);
  });
}

export function evaluateBattery(setup: BatterySetup): BatteryEvaluation {
  const spec = BATTERY_TYPE_SPECS[setup.type];
  const chargerSpec = BATTERY_TYPE_SPECS[setup.chargerType];
  const cellVoltages = getCellVoltages(setup);
  const packVoltage = roundVoltage(cellVoltages.reduce((sum, voltage) => sum + voltage, 0));
  const maxCellVoltage = Math.max(...cellVoltages);
  const minCellVoltage = Math.min(...cellVoltages);
  const imbalanceMv = Math.round((maxCellVoltage - minCellVoltage) * 1000);
  const oneCLimitA = setup.capacityMah / 1000;
  const chargeCurrentA = roundVoltage(oneCLimitA * setup.chargeRateC);
  const chargeCurrentLimitA = roundVoltage(oneCLimitA * spec.maxChargeRateC);
  const resistanceStatus = getResistanceStatus(setup.resistanceMOhm);
  const issues: BatteryIssue[] = [];

  if (setup.chargerType !== setup.type) {
    issues.push({
      code: "type-mismatch",
      severity: "error",
      text: `Зарядное устройство настроено на ${chargerSpec.label}, а аккумулятор — ${spec.label}. Проверьте тип до запуска заряда.`,
    });
  }
  if (setup.chargeRateC > spec.maxChargeRateC) {
    issues.push({
      code: "current-too-high",
      severity: "error",
      text: `Ток ${formatNumber(chargeCurrentA)} А (${formatNumber(setup.chargeRateC)}C) превышает 1C для ${setup.capacityMah} мА·ч: допустимо не более ${formatNumber(chargeCurrentLimitA)} А.`,
    });
  }
  if (!setup.balanceConnected) {
    issues.push({
      code: "balance-missing",
      severity: "error",
      text: "Балансировочный разъём не подключён. При зарядке нескольких секций без балансира возможен перезаряд одной из банок.",
    });
  }
  if (maxCellVoltage > spec.fullCellVoltage + 0.01) {
    issues.push({
      code: "overcharge",
      severity: "error",
      text: `Перезаряд: ${formatNumber(maxCellVoltage)} В на банку выше предела ${formatNumber(spec.fullCellVoltage)} В для ${spec.label}.`,
    });
  }
  if (minCellVoltage < spec.minCellVoltage - 0.01) {
    issues.push({
      code: "overdischarge",
      severity: "error",
      text: `Глубокий разряд: ${formatNumber(minCellVoltage)} В на банку ниже предела ${formatNumber(spec.minCellVoltage)} В.`,
    });
  }
  if (imbalanceMv > 50) {
    issues.push({
      code: "imbalance",
      severity: "warning",
      text: `Разброс банок ${imbalanceMv} мВ. Балансир выровняет напряжение, но проверьте аккумулятор и разъёмы.`,
    });
  }
  if (setup.temperatureC > 60) {
    issues.push({
      code: "temperature-high",
      severity: "error",
      text: `Температура ${setup.temperatureC} °C выше 60 °C: заряд и разряд опасны, дайте аккумулятору остыть.`,
    });
  } else if (setup.temperatureC > 45) {
    issues.push({
      code: "temperature-warm",
      severity: "warning",
      text: `Температура ${setup.temperatureC} °C: аккумулятор тёплый, следите за нагревом и не оставляйте заряд без присмотра.`,
    });
  }
  if (resistanceStatus.tone === "error") {
    issues.push({
      code: "resistance-high",
      severity: "error",
      text: `Внутреннее сопротивление ${setup.resistanceMOhm} мОм: аккумулятор неисправен, использовать его нельзя.`,
    });
  } else if (resistanceStatus.tone === "warning") {
    issues.push({
      code: "resistance-warning",
      severity: "warning",
      text: `Внутреннее сопротивление ${setup.resistanceMOhm} мОм: состояние удовлетворительное, следите за нагревом и просадкой.`,
    });
  }

  if (setup.mode === "storage") {
    if (setup.cellVoltage > spec.storageCellVoltage + 0.05) {
      issues.push({
        code: "storage-discharge",
        severity: "info",
        text: `Режим хранения разрядит аккумулятор до ${formatNumber(spec.storageCellVoltage)} В на банку (${formatNumber(spec.storageCellVoltage * setup.cells)} В на сборку).`,
      });
    } else if (setup.cellVoltage < spec.storageCellVoltage - 0.05) {
      issues.push({
        code: "storage-charge",
        severity: "info",
        text: `Режим хранения зарядит аккумулятор до ${formatNumber(spec.storageCellVoltage)} В на банку (${formatNumber(spec.storageCellVoltage * setup.cells)} В на сборку).`,
      });
    } else {
      issues.push({
        code: "storage-ok",
        severity: "ok",
        text: `Напряжение хранения в норме: ${formatNumber(spec.storageCellVoltage)} В на банку.`,
      });
    }
  } else if (setup.cellVoltage >= spec.fullCellVoltage - 0.01) {
    issues.push({
      code: "charged",
      severity: "info",
      text: "Аккумулятор заряжен. Если не используете его более 3 суток, переведите в режим хранения.",
    });
  } else if (setup.cellVoltage > spec.storageCellVoltage + 0.1) {
    issues.push({
      code: "storage-reminder",
      severity: "warning",
      text: "После зарядки не храните аккумулятор заряженным дольше 5 суток: переведите его в режим хранения 3,7–3,8 В на банку.",
    });
  }

  if (issues.length === 0) {
    issues.push({
      code: "ok",
      severity: "ok",
      text: `Параметры в норме: ${spec.label}, ${setup.cells}S, ток ${formatNumber(chargeCurrentA)} А (не более 1C).`,
    });
  }

  const status = issues.some((issue) => issue.severity === "error")
    ? "error"
    : issues.some((issue) => issue.severity === "warning")
      ? "warning"
      : "ok";

  return {
    spec,
    chargerSpec,
    cellVoltages,
    packVoltage,
    packFullVoltage: roundVoltage(spec.fullCellVoltage * setup.cells),
    packStorageVoltage: roundVoltage(spec.storageCellVoltage * setup.cells),
    packMinVoltage: roundVoltage(spec.minCellVoltage * setup.cells),
    maxCellVoltage,
    minCellVoltage,
    imbalanceMv,
    oneCLimitA,
    chargeCurrentA,
    chargeCurrentLimitA,
    estimatedMinutes: estimateMinutes(setup, spec, chargeCurrentA),
    resistanceStatus,
    issues,
    status,
    chargeAllowed: !issues.some((issue) => issue.severity === "error"),
  };
}

function estimateMinutes(setup: BatterySetup, spec: BatteryTypeSpec, chargeCurrentA: number): number {
  if (chargeCurrentA <= 0) return 0;
  const span = Math.max(0.1, spec.fullCellVoltage - spec.nominalCellVoltage);
  const delta = setup.mode === "storage"
    ? Math.abs(setup.cellVoltage - spec.storageCellVoltage)
    : Math.max(0, spec.fullCellVoltage - setup.cellVoltage);
  const hours = (setup.capacityMah * (delta / span)) / (chargeCurrentA * 1000);
  return Math.max(0, Math.round(hours * 60));
}

function roundVoltage(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundCellVoltage(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function formatNumber(value: number, digits = 2): string {
  const rounded = Number(value.toFixed(digits));
  return String(rounded).replace(".", ",");
}

export function formatBatteryVoltage(value: number): string {
  return `${formatNumber(value, 2)} В`;
}
