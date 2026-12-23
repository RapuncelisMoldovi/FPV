export interface PropulsionInput {
  allUpWeightG: number;
  payloadG: number;
  motors: number;
  thrustPerMotorG: number;
  hoverCurrentPerMotorA: number;
  maxCurrentPerMotorA: number;
  escCurrentA: number;
  batteryCapacityMah: number;
  batteryCells: number;
  propSizeInch: number;
}

export interface PropulsionIssue {
  code: string;
  severity: "error" | "warning" | "info";
  text: string;
}

export interface PropulsionEvaluation {
  totalWeightG: number;
  totalThrustG: number;
  thrustToWeight: number;
  hoverThrustPerMotorG: number;
  hoverThrottlePercent: number;
  hoverCurrentTotalA: number;
  efficiencyGPerW: number;
  escMarginPercent: number;
  flightTimeMinutes: number;
  issues: PropulsionIssue[];
  status: "ok" | "warning" | "error";
}

export const PROPULSION_CELL_COUNTS = [4, 6] as const;
export const PROPULSION_CAPACITIES_MAH = [1100, 1300, 1550, 4500] as const;

export function createDefaultPropulsionInput(): PropulsionInput {
  return {
    allUpWeightG: 650,
    payloadG: 0,
    motors: 4,
    thrustPerMotorG: 1200,
    hoverCurrentPerMotorA: 1.5,
    maxCurrentPerMotorA: 28,
    escCurrentA: 55,
    batteryCapacityMah: 1300,
    batteryCells: 6,
    propSizeInch: 5,
  };
}

export function evaluatePropulsion(input: PropulsionInput): PropulsionEvaluation {
  const totalWeightG = Math.max(1, input.allUpWeightG + input.payloadG);
  const motors = Math.max(1, input.motors);
  const totalThrustG = motors * input.thrustPerMotorG;
  const thrustToWeight = totalThrustG / totalWeightG;
  const hoverThrustPerMotorG = totalWeightG / motors;
  const hoverThrottlePercent = input.thrustPerMotorG > 0 ? (hoverThrustPerMotorG / input.thrustPerMotorG) * 100 : 100;
  const hoverCurrentTotalA = motors * input.hoverCurrentPerMotorA;
  const voltage = input.batteryCells * 3.7;
  const efficiencyGPerW = hoverCurrentTotalA > 0 && voltage > 0 ? totalWeightG / (voltage * hoverCurrentTotalA) : 0;
  const escMarginPercent = input.maxCurrentPerMotorA > 0 ? ((input.escCurrentA / input.maxCurrentPerMotorA) - 1) * 100 : 0;
  const usableCapacityAh = (input.batteryCapacityMah / 1000) * 0.8;
  const flightTimeMinutes = hoverCurrentTotalA > 0 ? (usableCapacityAh / hoverCurrentTotalA) * 60 : 0;
  const issues: PropulsionIssue[] = [];

  if (thrustToWeight < 1.25) {
    issues.push({ code: "tw-low", severity: "error", text: `Тяговооружённость ${formatNumber(thrustToWeight)}: ниже 1,25 дрон не сможет уверенно висеть и маневрировать.` });
  } else if (thrustToWeight < 1.5) {
    issues.push({ code: "tw-warning", severity: "warning", text: `Тяговооружённость ${formatNumber(thrustToWeight)}: запас небольшой, для ветра и манёвров лучше 1,5 и выше.` });
  }
  if (hoverThrottlePercent > 60) {
    issues.push({ code: "hover-throttle-high", severity: "error", text: `Для висения нужно ${formatNumber(hoverThrottlePercent)}% газа: моторы и ESC будут перегружены.` });
  } else if (hoverThrottlePercent > 50) {
    issues.push({ code: "hover-throttle-warning", severity: "warning", text: `Для висения нужно ${formatNumber(hoverThrottlePercent)}% газа: запас по тяге небольшой.` });
  }
  if (efficiencyGPerW < 4) {
    issues.push({ code: "efficiency-low", severity: "error", text: `Эффективность ${formatNumber(efficiencyGPerW)} г/Вт: ниже 4 г/Вт, время полёта будет малым.` });
  } else if (efficiencyGPerW < 4.75) {
    issues.push({ code: "efficiency-warning", severity: "warning", text: `Эффективность ${formatNumber(efficiencyGPerW)} г/Вт: ориентир для 5″ — выше 4,75 г/Вт.` });
  }
  if (escMarginPercent < 20) {
    issues.push({ code: "esc-margin-low", severity: "error", text: `Запас ESC ${formatNumber(escMarginPercent)}%: меньше 20%, регулятор может перегреться.` });
  } else if (escMarginPercent < 35) {
    issues.push({ code: "esc-margin-warning", severity: "warning", text: `Запас ESC ${formatNumber(escMarginPercent)}%: рекомендуется 35–40% сверх максимального тока мотора.` });
  }
  if (flightTimeMinutes < 3) {
    issues.push({ code: "flight-time-low", severity: "warning", text: `Расчётное время ${formatNumber(flightTimeMinutes)} мин: проверьте ёмкость и ток висения.` });
  }
  if (issues.length === 0) {
    issues.push({ code: "ok", severity: "info", text: `Запас по тяге и ESC достаточный: ${formatNumber(thrustToWeight)} к 1, КПД ${formatNumber(efficiencyGPerW)} г/Вт.` });
  }
  const status = issues.some((issue) => issue.severity === "error")
    ? "error"
    : issues.some((issue) => issue.severity === "warning")
      ? "warning"
      : "ok";
  return {
    totalWeightG,
    totalThrustG,
    thrustToWeight,
    hoverThrustPerMotorG,
    hoverThrottlePercent,
    hoverCurrentTotalA,
    efficiencyGPerW,
    escMarginPercent,
    flightTimeMinutes,
    issues,
    status,
  };
}

export function formatNumber(value: number, digits = 2): string {
  const rounded = Number(value.toFixed(digits));
  return String(rounded).replace(".", ",");
}
