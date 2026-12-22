import { z } from "zod";
import { FLIGHT_STACKS, type StackId } from "../config/flight-stacks";

/** A question's long-term memory state. Intervals grow only after a correct review. */
export interface QuizReviewEntry {
  stackId: StackId;
  questionId: string;
  dueAt: number;
  intervalDays: number;
  /** Consecutive correct reviews. */
  streak: number;
  lapses: number;
  lastReviewedAt: number;
  lastCorrect: boolean;
}

const QUIZ_REVIEW_KEY = "fpv-quiz-review";
const QUIZ_REVIEW_VERSION = 1;
const DAY_MS = 86_400_000;
const FIRST_CORRECT_DAYS = 3;
const GROWTH_FACTOR = 2.4;
const MAX_INTERVAL_DAYS = 180;
export const QUIZ_REVIEW_SESSION_SIZE = 10;
const stackIds = FLIGHT_STACKS.map((stack) => stack.id) as [StackId, ...StackId[]];
const entrySchema = z.object({
  stackId: z.enum(stackIds),
  questionId: z.string().min(1),
  dueAt: z.number().nonnegative(),
  intervalDays: z.number().positive(),
  streak: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  lastReviewedAt: z.number().nonnegative(),
  lastCorrect: z.boolean(),
});
const storeSchema = z.object({ version: z.literal(QUIZ_REVIEW_VERSION), entries: z.array(entrySchema) });

export function parseQuizReviews(raw: string | null): QuizReviewEntry[] {
  if (!raw) return [];
  try {
    const parsed = storeSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.entries : [];
  } catch {
    return [];
  }
}

/** Interval in days for the next review after a correct or an incorrect answer. */
export function nextReviewIntervalDays(previous: Pick<QuizReviewEntry, "intervalDays" | "lastCorrect" | "streak"> | undefined, correct: boolean): number {
  if (!correct) return 1;
  if (previous?.lastCorrect && previous.streak > 0) {
    return Math.min(MAX_INTERVAL_DAYS, Math.round(previous.intervalDays * GROWTH_FACTOR));
  }
  return FIRST_CORRECT_DAYS;
}

export function scheduleQuizReview(input: {
  stackId: StackId;
  questionId: string;
  previous?: QuizReviewEntry;
  correct: boolean;
  now: number;
}): QuizReviewEntry {
  const { stackId, questionId, previous, correct, now } = input;
  const intervalDays = nextReviewIntervalDays(previous, correct);
  return {
    stackId,
    questionId,
    intervalDays,
    dueAt: now + intervalDays * DAY_MS,
    streak: correct ? (previous?.lastCorrect ? previous.streak + 1 : 1) : 0,
    lapses: (previous?.lapses ?? 0) + (correct ? 0 : 1),
    lastReviewedAt: now,
    lastCorrect: correct,
  };
}

/** Saves the result of every answered question from one completed quiz. */
export function recordQuizReviews(input: {
  stackId: StackId;
  questionIds: readonly string[];
  incorrectQuestionIds: readonly string[];
  completedAt: number;
}): void {
  if (typeof window === "undefined" || !("localStorage" in window)) return;
  const incorrect = new Set(input.incorrectQuestionIds);
  const entries = readReviews();
  const byKey = new Map(entries.map((entry) => [`${entry.stackId}:${entry.questionId}`, entry]));
  for (const questionId of new Set(input.questionIds)) {
    const key = `${input.stackId}:${questionId}`;
    byKey.set(key, scheduleQuizReview({
      stackId: input.stackId,
      questionId,
      previous: byKey.get(key),
      correct: !incorrect.has(questionId),
      now: input.completedAt,
    }));
  }
  writeReviews([...byKey.values()]);
}

/** Due cards for a stack, oldest due first. The caller decides whether to cap the session. */
export function getDueQuizReviews(stackId: StackId, now = Date.now()): QuizReviewEntry[] {
  return readReviews()
    .filter((entry) => entry.stackId === stackId && entry.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt || a.questionId.localeCompare(b.questionId));
}

function readReviews(): QuizReviewEntry[] {
  if (typeof window === "undefined" || !("localStorage" in window)) return [];
  try {
    return parseQuizReviews(window.localStorage.getItem(QUIZ_REVIEW_KEY));
  } catch {
    return [];
  }
}

function writeReviews(entries: QuizReviewEntry[]): void {
  try {
    window.localStorage.setItem(QUIZ_REVIEW_KEY, JSON.stringify({ version: QUIZ_REVIEW_VERSION, entries }));
  } catch (error) {
    console.warn("Quiz review schedule could not be saved", error);
  }
}
