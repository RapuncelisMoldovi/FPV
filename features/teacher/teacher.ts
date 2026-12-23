import { formatDuration } from "../free-assembly/mistakes.ts";

export interface StudentResult {
  id: string;
  fileName: string;
  studentLabel: string;
  generatedAt: string;
  mode: "training" | "exam";
  modeLabel: string;
  stack: string;
  elapsedMs: number;
  elapsedLabel: string;
  mistakesTotal: number;
  flightReady: boolean;
  partsInstalled: number;
  partsTotal: number;
  wiresSoldered: number;
  wiresTotal: number;
}

export interface TeacherGroupSummary {
  total: number;
  ready: number;
  averageElapsedMs: number;
  averageMistakes: number;
  bestElapsedMs: number | null;
  results: StudentResult[];
}

export interface StudentResultParse {
  result: StudentResult | null;
  error: string | null;
}

export function parseStudentResult(fileName: string, raw: string): StudentResultParse {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { result: null, error: "Файл не является корректным JSON." };
  }
  if (!isRecord(value)) return { result: null, error: "В файле нет объекта паспорта." };
  const mode = value.mode;
  if (mode !== "training" && mode !== "exam") {
    return { result: null, error: "В паспорте не указан режим сборки." };
  }
  const elapsedMs = finiteNumber(value.elapsedMs);
  const mistakesTotal = finiteNumber(value.mistakesTotal);
  if (elapsedMs === null || mistakesTotal === null) {
    return { result: null, error: "В паспорте нет времени или числа ошибок." };
  }
  const stack = isRecord(value.stack) ? value.stack : null;
  const progress = isRecord(value.progress) ? value.progress : null;
  if (!stack || typeof stack.brand !== "string" || typeof stack.model !== "string") {
    return { result: null, error: "В паспорте не указан стек." };
  }
  if (!progress || typeof progress.flightReady !== "boolean") {
    return { result: null, error: "В паспорте не указана готовность сборки." };
  }
  const partsInstalled = finiteNumber(progress.partsInstalled) ?? 0;
  const partsTotal = finiteNumber(progress.partsTotal) ?? 0;
  const wiresSoldered = finiteNumber(progress.wiresSoldered) ?? 0;
  const wiresTotal = finiteNumber(progress.wiresTotal) ?? 0;
  const generatedAt = typeof value.generatedAt === "string" ? value.generatedAt : "";
  const modeLabel = typeof value.modeLabel === "string"
    ? value.modeLabel
    : mode === "training" ? "Тренировка" : "Экзамен";
  const elapsedLabel = typeof value.elapsedLabel === "string" ? value.elapsedLabel : formatDuration(elapsedMs);
  const studentLabel = fileName.replace(/\.json$/i, "") || "Без имени";
  return {
    result: {
      id: `${fileName}:${generatedAt}`,
      fileName,
      studentLabel,
      generatedAt,
      mode,
      modeLabel,
      stack: `${stack.brand} ${stack.model}`.trim(),
      elapsedMs,
      elapsedLabel,
      mistakesTotal,
      flightReady: progress.flightReady,
      partsInstalled,
      partsTotal,
      wiresSoldered,
      wiresTotal,
    },
    error: null,
  };
}

export function summarizeGroup(results: readonly StudentResult[]): TeacherGroupSummary {
  const total = results.length;
  const ready = results.filter((result) => result.flightReady).length;
  const averageElapsedMs = total > 0
    ? Math.round(results.reduce((sum, result) => sum + result.elapsedMs, 0) / total)
    : 0;
  const averageMistakes = total > 0
    ? Math.round((results.reduce((sum, result) => sum + result.mistakesTotal, 0) / total) * 10) / 10
    : 0;
  const bestElapsedMs = total > 0 ? Math.min(...results.map((result) => result.elapsedMs)) : null;
  const sorted = [...results].sort((left, right) =>
    left.mistakesTotal - right.mistakesTotal
    || left.elapsedMs - right.elapsedMs
    || left.fileName.localeCompare(right.fileName, "ru"));
  return { total, ready, averageElapsedMs, averageMistakes, bestElapsedMs, results: sorted };
}

export interface TeacherAssignmentInput {
  mode: "training" | "exam";
  stackBrand: string;
  stackModel: string;
}

export function formatTeacherAssignment(input: TeacherAssignmentInput): string {
  const modeLabel = input.mode === "training" ? "Тренировка" : "Экзамен";
  return [
    "Задание: свободная сборка FPV-дрона",
    `Режим: ${modeLabel}`,
    `Стек: ${input.stackBrand} ${input.stackModel}`.trim(),
    "Цель: собрать дрон, выполнить проверки питания и моторов, подтвердить предполётную готовность.",
    "Результат: скачать JSON-паспорт в итоге сборки и передать преподавателю.",
    input.mode === "exam"
      ? "В экзамене подсказки и готовые исправления скрыты."
      : "В тренировке доступны подсказки и объяснения.",
  ].join("\n");
}

export function formatGroupCsv(results: readonly StudentResult[]): string {
  const header = ["Файл", "Режим", "Стек", "Время, мс", "Время", "Ошибок", "Готовность", "Детали", "Провода", "Дата"];
  const rows = results.map((result) => [
    result.fileName,
    result.modeLabel,
    result.stack,
    String(result.elapsedMs),
    result.elapsedLabel,
    String(result.mistakesTotal),
    result.flightReady ? "да" : "нет",
    `${result.partsInstalled}/${result.partsTotal}`,
    `${result.wiresSoldered}/${result.wiresTotal}`,
    result.generatedAt,
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
