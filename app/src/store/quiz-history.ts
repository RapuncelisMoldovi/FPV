import { z } from "zod";
import { QUIZ_TOPIC_IDS, type QuizTopicId } from "../config/component-quiz";
import { FLIGHT_STACKS, type StackId } from "../config/flight-stacks";

export interface QuizAttempt {
  stackId: StackId;
  topics: QuizTopicId[] | null;
  score: number;
  total: number;
  incorrectQuestionIds: string[];
  completedAt: number;
}

const QUIZ_HISTORY_KEY = "fpv-quiz-history";
const QUIZ_HISTORY_VERSION = 2;
const QUIZ_HISTORY_LIMIT = 10;
const stackIds = FLIGHT_STACKS.map((stack) => stack.id) as [StackId, ...StackId[]];
const quizTopicIds = QUIZ_TOPIC_IDS as [QuizTopicId, ...QuizTopicId[]];
const attemptSchema = z.object({
  stackId: z.enum(stackIds),
  topics: z.array(z.enum(quizTopicIds)).nullable(),
  score: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  incorrectQuestionIds: z.array(z.string()),
  completedAt: z.number().nonnegative(),
});
const historySchema = z.object({ version: z.literal(QUIZ_HISTORY_VERSION), attempts: z.array(attemptSchema) });

export function parseQuizHistory(raw: string | null): QuizAttempt[] {
  if (!raw) return [];
  try {
    const parsed = historySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.attempts : [];
  } catch {
    return [];
  }
}

export function loadLastQuizAttempt(stackId: StackId, topics: readonly QuizTopicId[] | null): QuizAttempt | null {
  const attempts = readHistory();
  const key = topicsKey(topics);
  return attempts.filter((attempt) => attempt.stackId === stackId && topicsKey(attempt.topics) === key).at(-1) ?? null;
}

export function recordQuizAttempt(attempt: QuizAttempt): void {
  if (typeof window === "undefined" || !("localStorage" in window)) return;
  try {
    const attempts = [...readHistory(), attempt].slice(-QUIZ_HISTORY_LIMIT);
    window.localStorage.setItem(QUIZ_HISTORY_KEY, JSON.stringify({ version: QUIZ_HISTORY_VERSION, attempts }));
  } catch (error) {
    console.warn("Quiz result could not be saved", error);
  }
}

function readHistory(): QuizAttempt[] {
  if (typeof window === "undefined" || !("localStorage" in window)) return [];
  try {
    return parseQuizHistory(window.localStorage.getItem(QUIZ_HISTORY_KEY));
  } catch {
    return [];
  }
}

function topicsKey(topics: readonly QuizTopicId[] | null): string {
  return [...(topics ?? [])].sort().join(",");
}
