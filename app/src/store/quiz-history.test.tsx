import { beforeEach, describe, expect, it } from "vitest";
import { loadLastQuizAttempt, parseQuizHistory, recordQuizAttempt, type QuizAttempt } from "./quiz-history";

const attempt: QuizAttempt = {
  stackId: "speedybee-f405-v4",
  topics: ["xt60"],
  score: 1,
  total: 2,
  incorrectQuestionIds: ["xt60-polarity"],
  completedAt: 1000,
};

describe("quiz history", () => {
  beforeEach(() => localStorage.clear());

  it("discards broken and unsupported data", () => {
    expect(parseQuizHistory(null)).toEqual([]);
    expect(parseQuizHistory("not json")).toEqual([]);
    expect(parseQuizHistory(JSON.stringify({ version: 3, attempts: [attempt] }))).toEqual([]);
  });

  it("restores the latest result for the same stack and topics", () => {
    recordQuizAttempt(attempt);
    recordQuizAttempt({ ...attempt, score: 2, incorrectQuestionIds: [], completedAt: 2000 });
    recordQuizAttempt({ ...attempt, stackId: "tmotor-f7-se", completedAt: 3000 });
    expect(loadLastQuizAttempt("speedybee-f405-v4", ["xt60"])).toMatchObject({ score: 2, completedAt: 2000 });
    expect(loadLastQuizAttempt("speedybee-f405-v4", null)).toBeNull();
  });

  it("keeps only the ten most recent attempts", () => {
    for (let index = 0; index < 12; index += 1) recordQuizAttempt({ ...attempt, completedAt: index + 1 });
    expect(parseQuizHistory(localStorage.getItem("fpv-quiz-history"))).toHaveLength(10);
    expect(loadLastQuizAttempt(attempt.stackId, attempt.topics)?.completedAt).toBe(12);
  });

  it("restores a result filtered by a theory topic", () => {
    recordQuizAttempt({ ...attempt, topics: ["soldering"], score: 4, total: 5, completedAt: 4000 });
    expect(loadLastQuizAttempt("speedybee-f405-v4", ["soldering"])).toMatchObject({ score: 4, total: 5 });
    expect(loadLastQuizAttempt("speedybee-f405-v4", ["xt60"])).toBeNull();
  });
});
