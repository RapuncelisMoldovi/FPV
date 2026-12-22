import { beforeEach, describe, expect, it } from "vitest";
import {
  QUIZ_REVIEW_SESSION_SIZE,
  getDueQuizReviews,
  nextReviewIntervalDays,
  parseQuizReviews,
  recordQuizReviews,
  scheduleQuizReview,
} from "./quiz-review";

const STACK = "speedybee-f405-v4" as const;
const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

beforeEach(() => {
  window.localStorage.clear();
});

describe("quiz review schedule", () => {
  it("grows intervals only after correct reviews", () => {
    expect(nextReviewIntervalDays(undefined, true)).toBe(3);
    expect(nextReviewIntervalDays(undefined, false)).toBe(1);
    expect(nextReviewIntervalDays({ intervalDays: 3, lastCorrect: true, streak: 1 }, true)).toBe(7);
    expect(nextReviewIntervalDays({ intervalDays: 3, lastCorrect: true, streak: 1 }, false)).toBe(1);
    expect(nextReviewIntervalDays({ intervalDays: 3, lastCorrect: false, streak: 0 }, true)).toBe(3);
    expect(nextReviewIntervalDays({ intervalDays: 170, lastCorrect: true, streak: 4 }, true)).toBe(180);
  });

  it("tracks due dates, streak and lapses", () => {
    const first = scheduleQuizReview({ stackId: STACK, questionId: "gyro", correct: false, now: NOW });
    expect(first).toMatchObject({ intervalDays: 1, dueAt: NOW + DAY, streak: 0, lapses: 1, lastCorrect: false });
    const second = scheduleQuizReview({ stackId: STACK, questionId: "gyro", previous: first, correct: true, now: NOW + DAY });
    expect(second).toMatchObject({ intervalDays: 3, dueAt: NOW + 4 * DAY, streak: 1, lapses: 1, lastCorrect: true });
    const third = scheduleQuizReview({ stackId: STACK, questionId: "gyro", previous: second, correct: true, now: NOW + 4 * DAY });
    expect(third).toMatchObject({ intervalDays: 7, dueAt: NOW + 11 * DAY, streak: 2, lapses: 1 });
  });

  it("records a completed quiz and returns due questions oldest first", () => {
    recordQuizReviews({ stackId: STACK, questionIds: ["gyro", "esc", "vtx-role"], incorrectQuestionIds: ["esc"], completedAt: NOW });
    expect(getDueQuizReviews(STACK, NOW)).toEqual([]);
    expect(getDueQuizReviews(STACK, NOW + DAY).map((entry) => entry.questionId)).toEqual(["esc"]);
    expect(getDueQuizReviews(STACK, NOW + 3 * DAY - 1).map((entry) => entry.questionId)).toEqual(["esc"]);
    expect(getDueQuizReviews(STACK, NOW + 3 * DAY).map((entry) => entry.questionId)).toEqual(["esc", "gyro", "vtx-role"]);
    expect(getDueQuizReviews("tmotor-f7-se", NOW + 30 * DAY)).toEqual([]);
  });

  it("reschedules a repeated question instead of duplicating it", () => {
    recordQuizReviews({ stackId: STACK, questionIds: ["gyro"], incorrectQuestionIds: [], completedAt: NOW });
    recordQuizReviews({ stackId: STACK, questionIds: ["gyro"], incorrectQuestionIds: ["gyro"], completedAt: NOW + DAY });
    const due = getDueQuizReviews(STACK, NOW + 2 * DAY);
    expect(due).toHaveLength(1);
    expect(due[0]).toMatchObject({ questionId: "gyro", intervalDays: 1, lapses: 1 });
  });

  it("discards an unknown review-store version", () => {
    expect(parseQuizReviews(JSON.stringify({ version: 2, entries: [] }))).toEqual([]);
    expect(parseQuizReviews("not json")).toEqual([]);
  });

  it("keeps sessions short", () => {
    expect(QUIZ_REVIEW_SESSION_SIZE).toBeLessThanOrEqual(10);
  });
});
