import {
  DRONE_PART_IDS,
  DRONE_WIRE_IDS,
  FLIGHT_CHECK_IDS,
  HARNESS_IDS,
  MOTOR_PART_IDS,
  arePropellersSecured,
  getMissingDroneParts,
  getMissingDroneWires,
  getMissingRoutedWires,
  isDroneFlightReady,
  isFrameClosed,
  type FreeAssemblyState,
} from "./free-assembly.ts";
import {
  ASSEMBLY_MODE_LABELS,
  MISTAKE_LABELS,
  MISTAKE_TYPES,
  countMistakesByType,
  formatDuration,
  getTopMistakes,
  type AssemblyAttempt,
  type AssemblyMode,
  type MistakeEntry,
} from "./mistakes.ts";

export interface PassportStack {
  brand: string;
  model: string;
  fcName: string;
  escName: string;
  mcu: string;
  gyro: string;
  current: string;
  voltage: string;
  vtxProtocol: string;
  blackbox: string;
  dimensions: string;
}

export interface PassportEquipmentItem {
  category: string;
  label: string;
  name: string;
  spec: string;
}

export interface BuildPassportInput {
  stack: PassportStack;
  equipment: readonly PassportEquipmentItem[];
  assembly: FreeAssemblyState;
  mode: AssemblyMode;
  elapsedMs: number;
  mistakes: readonly MistakeEntry[];
  lastAttempt: AssemblyAttempt | null;
  generatedAt?: string;
}

export interface BuildPassport {
  generatedAt: string;
  mode: AssemblyMode;
  modeLabel: string;
  elapsedMs: number;
  elapsedLabel: string;
  mistakesTotal: number;
  mistakesByType: Array<{ type: string; label: string; count: number }>;
  topMistakes: Array<{ type: string; label: string; count: number }>;
  stack: PassportStack;
  equipment: readonly PassportEquipmentItem[];
  progress: {
    partsInstalled: number;
    partsTotal: number;
    wiresSoldered: number;
    wiresTotal: number;
    harnessesTied: number;
    harnessesTotal: number;
    flightChecks: number;
    flightChecksTotal: number;
    motorDirectionsConfirmed: number;
    motorDirectionsTotal: number;
    polarityChecked: boolean;
    continuityChecked: boolean;
    powerTested: boolean;
    poweredOn: boolean;
    limiterFitted: boolean;
    frameClosed: boolean;
    propellersSecured: boolean;
    flightReady: boolean;
    missingParts: number;
    missingWires: number;
    missingRouting: number;
  };
  lastAttempt: { elapsedMs: number; elapsedLabel: string; mistakes: number } | null;
  comparison: { elapsedDeltaMs: number; mistakesDelta: number } | null;
}

export function createBuildPassport(input: BuildPassportInput): BuildPassport {
  const { assembly, mistakes, lastAttempt, elapsedMs } = input;
  const counts = countMistakesByType(mistakes);
  const mistakesByType = MISTAKE_TYPES.filter((type) => counts[type] > 0).map((type) => ({
    type,
    label: MISTAKE_LABELS[type],
    count: counts[type],
  }));
  const topMistakes = getTopMistakes(mistakes).map(({ type, count }) => ({
    type,
    label: MISTAKE_LABELS[type],
    count,
  }));

  return {
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    mode: input.mode,
    modeLabel: ASSEMBLY_MODE_LABELS[input.mode],
    elapsedMs,
    elapsedLabel: formatDuration(elapsedMs),
    mistakesTotal: mistakes.length,
    mistakesByType,
    topMistakes,
    stack: input.stack,
    equipment: input.equipment,
    progress: {
      partsInstalled: DRONE_PART_IDS.filter((id) => assembly.parts[id].installed).length,
      partsTotal: DRONE_PART_IDS.length,
      wiresSoldered: DRONE_WIRE_IDS.filter((id) => assembly.solderedWires[id]).length,
      wiresTotal: DRONE_WIRE_IDS.length,
      harnessesTied: HARNESS_IDS.filter((id) => assembly.harnesses[id].tied).length,
      harnessesTotal: HARNESS_IDS.length,
      flightChecks: FLIGHT_CHECK_IDS.filter((id) => assembly.flightChecks[id]).length,
      flightChecksTotal: FLIGHT_CHECK_IDS.length,
      motorDirectionsConfirmed: MOTOR_PART_IDS.filter((id) => assembly.motorDirectionChecks[id]).length,
      motorDirectionsTotal: MOTOR_PART_IDS.length,
      polarityChecked: assembly.polarityChecked,
      continuityChecked: assembly.continuityChecked,
      powerTested: assembly.powerTested,
      poweredOn: assembly.poweredOn,
      limiterFitted: assembly.limiterFitted,
      frameClosed: isFrameClosed(assembly),
      propellersSecured: arePropellersSecured(assembly),
      flightReady: isDroneFlightReady(assembly),
      missingParts: getMissingDroneParts(assembly).length,
      missingWires: getMissingDroneWires(assembly).length,
      missingRouting: getMissingRoutedWires(assembly).length,
    },
    lastAttempt: lastAttempt
      ? { elapsedMs: lastAttempt.elapsedMs, elapsedLabel: formatDuration(lastAttempt.elapsedMs), mistakes: lastAttempt.mistakes.length }
      : null,
    comparison: lastAttempt
      ? { elapsedDeltaMs: elapsedMs - lastAttempt.elapsedMs, mistakesDelta: mistakes.length - lastAttempt.mistakes.length }
      : null,
  };
}

export function formatBuildPassportJson(passport: BuildPassport): string {
  return JSON.stringify(passport, null, 2);
}

export function formatBuildPassportMarkdown(passport: BuildPassport): string {
  const lines: string[] = [];
  lines.push("# Паспорт сборки FPV-дрона");
  lines.push("");
  lines.push(`- Дата: ${passport.generatedAt}`);
  lines.push(`- Режим: ${passport.modeLabel}`);
  lines.push(`- Время сборки: ${passport.elapsedLabel}`);
  lines.push(`- Ошибок за сборку: ${passport.mistakesTotal}`);
  lines.push(`- Готовность к предполётной подготовке: ${passport.progress.flightReady ? "да" : "нет"}`);
  lines.push("");
  lines.push("## Стек");
  lines.push("");
  lines.push(`- ${passport.stack.brand} ${passport.stack.model}`);
  lines.push(`- Полётный контроллер: ${passport.stack.fcName} (${passport.stack.mcu}, гироскоп ${passport.stack.gyro})`);
  lines.push(`- Регулятор оборотов: ${passport.stack.escName} (${passport.stack.current}, ${passport.stack.voltage})`);
  lines.push(`- Протокол VTX: ${passport.stack.vtxProtocol}`);
  lines.push(`- Чёрный ящик: ${passport.stack.blackbox}`);
  lines.push(`- Размеры: ${passport.stack.dimensions}`);
  lines.push("");
  lines.push("## Комплектация");
  lines.push("");
  lines.push("| Узел | Модель | Характеристики |");
  lines.push("|---|---|---|");
  for (const item of passport.equipment) {
    lines.push(`| ${escapeCell(item.label)} | ${escapeCell(item.name)} | ${escapeCell(item.spec)} |`);
  }
  lines.push("");
  lines.push("## Готовность");
  lines.push("");
  lines.push(`- Детали: ${passport.progress.partsInstalled}/${passport.progress.partsTotal}`);
  lines.push(`- Провода: ${passport.progress.wiresSoldered}/${passport.progress.wiresTotal}`);
  lines.push(`- Жгуты: ${passport.progress.harnessesTied}/${passport.progress.harnessesTotal}`);
  lines.push(`- Направление моторов подтверждено: ${passport.progress.motorDirectionsConfirmed}/${passport.progress.motorDirectionsTotal}`);
  lines.push(`- Полярность проверена: ${yesNo(passport.progress.polarityChecked)}`);
  lines.push(`- Короткое замыкание проверено: ${yesNo(passport.progress.continuityChecked)}`);
  lines.push(`- Пробное включение выполнено: ${yesNo(passport.progress.powerTested)}`);
  lines.push(`- Аккумулятор подключён: ${yesNo(passport.progress.poweredOn)}`);
  lines.push(`- Ограничитель тока установлен: ${yesNo(passport.progress.limiterFitted)}`);
  lines.push(`- Рама закрыта: ${yesNo(passport.progress.frameClosed)}`);
  lines.push(`- Винты закреплены: ${yesNo(passport.progress.propellersSecured)}`);
  lines.push(`- Предполётные пункты: ${passport.progress.flightChecks}/${passport.progress.flightChecksTotal}`);
  lines.push(`- Осталось деталей: ${passport.progress.missingParts}, проводов: ${passport.progress.missingWires}, жгутов: ${passport.progress.missingRouting}`);
  lines.push("");
  lines.push("## Ошибки");
  lines.push("");
  if (passport.mistakesByType.length === 0) {
    lines.push("Ошибок нет.");
  } else {
    lines.push("| Вид | Количество |");
    lines.push("|---|---|");
    for (const item of passport.mistakesByType) {
      lines.push(`| ${escapeCell(item.label)} | ${item.count} |`);
    }
    if (passport.topMistakes.length > 0) {
      lines.push("");
      lines.push("Что повторить: " + passport.topMistakes.map((item) => `${item.label} (${item.count})`).join(", ") + ".");
    }
  }
  if (passport.lastAttempt && passport.comparison) {
    lines.push("");
    lines.push("## Сравнение с предыдущей сборкой");
    lines.push("");
    lines.push(`- Время: ${passport.elapsedLabel} (${formatSignedDuration(passport.comparison.elapsedDeltaMs)}), было ${passport.lastAttempt.elapsedLabel}`);
    lines.push(`- Ошибок: ${passport.mistakesTotal} (${formatSignedNumber(passport.comparison.mistakesDelta)}), было ${passport.lastAttempt.mistakes}`);
  }
  lines.push("");
  return lines.join("\n");
}

function escapeCell(value: string): string {
  return value.replaceAll("|", "\\|").replaceAll("\n", " ");
}

function yesNo(value: boolean): string {
  return value ? "да" : "нет";
}

function formatSignedDuration(deltaMs: number): string {
  if (deltaMs === 0) return "±0:00";
  return `${deltaMs < 0 ? "−" : "+"}${formatDuration(Math.abs(deltaMs))}`;
}

function formatSignedNumber(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta).replace("-", "−");
}
