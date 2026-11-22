export const MISTAKE_TYPES = [
  "order",
  "orientation",
  "fasteners",
  "screw-length",
  "pad",
  "xt60",
  "harness-route",
  "propeller-spin",
  "power-safety",
] as const;
export type MistakeType = (typeof MISTAKE_TYPES)[number];

export const MISTAKE_LABELS: Record<MistakeType, string> = {
  order: "Порядок и место установки",
  orientation: "Ориентация деталей",
  fasteners: "Крепёж",
  "screw-length": "Длина винтов мотора",
  pad: "Площадка при пайке",
  xt60: "Полярность и изоляция XT60",
  "harness-route": "Трасса жгута",
  "propeller-spin": "Направление пропеллера",
  "power-safety": "Питание и безопасность",
};

/** Why the mistake matters, shown next to the most frequent mistakes in the summary. */
export const MISTAKE_EXPLANATIONS: Record<MistakeType, string> = {
  order: "Каждая деталь опирается на предыдущую: без основы её нечем закрепить, а закрытый узел придётся разбирать.",
  orientation: "Луч, мотор и полётный контроллер ставятся только одной стороной: иначе провода не дотянутся, а контроллер перепутает направления.",
  fasteners: "Незакреплённый узел сорвёт вибрацией или тягой мотора; фиксатор резьбы не даёт винтам открутиться в полёте.",
  "screw-length": "Винт мотора длиннее толщины луча и резьбы упирается в обмотку, рвёт изоляцию и сжигает мотор.",
  pad: "У каждой площадки своё назначение: сигнал на чужой площадке не работает, а питание на сигнальной сжигает узел.",
  xt60: "Переполюсовка сжигает ESC, а не закрытые термоусадкой контакты замыкают от любого касания.",
  "harness-route": "Натянутый провод отрывает площадку, а свободный попадает в пропеллер или под крепёж пластины.",
  "propeller-spin": "Пропеллер с чужим направлением толкает воздух вверх: дрон переворачивается сразу на взлёте.",
  "power-safety": "Питание подают только на проверенный дрон без пропеллеров; под напряжением ничего не разбирают.",
};

/**
 * A refused action, split so it can be told in full while training and without the remedy in an exam.
 * A null type marks a state the interface should not even offer, so it is not a mistake.
 */
export interface BlockReason {
  type: MistakeType | null;
  problem: string;
  consequence: string;
  fix: string;
}

export const ASSEMBLY_MODES = ["training", "exam"] as const;
export type AssemblyMode = (typeof ASSEMBLY_MODES)[number];

export const ASSEMBLY_MODE_LABELS: Record<AssemblyMode, string> = { training: "Тренировка", exam: "Экзамен" };

export function blockReason(type: MistakeType | null, problem: string, consequence: string, fix: string): BlockReason {
  return { type, problem, consequence, fix };
}

/** Text of a refusal: the exam version never names the action or the pad that would be right. */
export function describeBlockReason(reason: BlockReason, mode: AssemblyMode = "training"): string {
  return mode === "exam" ? `${reason.problem} ${reason.consequence}` : `${reason.problem} ${reason.consequence} ${reason.fix}`;
}

export interface MistakeEntry {
  type: MistakeType;
  /** Part, wire or harness the refused action was about. */
  subject: string;
  /** Assembly time at which it happened. */
  atMs: number;
  problem: string;
  consequence: string;
  fix: string;
}

/** Adds a refused action to the journal; reasons that are not mistakes leave it unchanged. */
export function recordMistake(journal: readonly MistakeEntry[], reason: BlockReason, subject: string, atMs: number): MistakeEntry[] {
  if (!reason.type) return [...journal];
  return [...journal, { type: reason.type, subject, atMs, problem: reason.problem, consequence: reason.consequence, fix: reason.fix }];
}

export interface AssemblyAttempt {
  finishedAt: number;
  elapsedMs: number;
  mode: AssemblyMode;
  mistakes: MistakeEntry[];
}

export function createAssemblyAttempt(input: { timer: AssemblyTimer; mode: AssemblyMode; mistakes: MistakeEntry[] }, finishedAt = Date.now()): AssemblyAttempt {
  return { finishedAt, elapsedMs: input.timer.elapsedMs, mode: input.mode, mistakes: input.mistakes };
}

export function countMistakesByType(journal: readonly MistakeEntry[]): Record<MistakeType, number> {
  const counts = Object.fromEntries(MISTAKE_TYPES.map((type) => [type, 0])) as Record<MistakeType, number>;
  for (const entry of journal) counts[entry.type] += 1;
  return counts;
}

/** The most frequent mistake types, most frequent first; ties keep the order of MISTAKE_TYPES. */
export function getTopMistakes(journal: readonly MistakeEntry[], limit = 3): Array<{ type: MistakeType; count: number }> {
  const counts = countMistakesByType(journal);
  return MISTAKE_TYPES
    .map((type) => ({ type, count: counts[type] }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Assembly time that only runs while the page is visible, from the first action to the finished checklist. */
export interface AssemblyTimer {
  elapsedMs: number;
  /** Wall-clock moment the current running stretch began; null while paused or not started. */
  runningSince: number | null;
  started: boolean;
  finished: boolean;
}

export function createAssemblyTimer(): AssemblyTimer {
  return { elapsedMs: 0, runningSince: null, started: false, finished: false };
}

export function readAssemblyTimer(timer: AssemblyTimer, now: number): number {
  return timer.elapsedMs + (timer.runningSince === null ? 0 : Math.max(0, now - timer.runningSince));
}

export function startAssemblyTimer(timer: AssemblyTimer, now: number): AssemblyTimer {
  if (timer.started) return timer;
  return { ...timer, started: true, runningSince: now };
}

export function pauseAssemblyTimer(timer: AssemblyTimer, now: number): AssemblyTimer {
  if (timer.runningSince === null) return timer;
  return { ...timer, elapsedMs: readAssemblyTimer(timer, now), runningSince: null };
}

export function resumeAssemblyTimer(timer: AssemblyTimer, now: number): AssemblyTimer {
  if (!timer.started || timer.finished || timer.runningSince !== null) return timer;
  return { ...timer, runningSince: now };
}

export function finishAssemblyTimer(timer: AssemblyTimer, now: number): AssemblyTimer {
  if (timer.finished) return timer;
  return { ...pauseAssemblyTimer(timer, now), started: true, finished: true };
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}
