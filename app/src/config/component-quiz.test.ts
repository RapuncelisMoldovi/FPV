import { describe, expect, it } from "vitest";
import { MISTAKE_TYPES } from "../../../features/free-assembly/mistakes.js";
import { FLIGHT_STACKS } from "./flight-stacks";
import { QUIZ_TESTS, QUIZ_THEORY_TOPICS, filterQuizByTopics, getComponentQuiz, getQuizTestQuestions, shuffleQuizOptions, type QuizTopicId } from "./component-quiz";

describe("component quiz", () => {
  it("has a question for every kind of assembly mistake", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    for (const type of MISTAKE_TYPES) expect(questions.some((question) => question.topic === type), type).toBe(true);
  });

  it("has several questions for every theory topic", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    for (const topic of QUIZ_THEORY_TOPICS) {
      expect(questions.filter((question) => question.topic === topic).length, topic).toBeGreaterThanOrEqual(3);
    }
  });

  it("keeps the first questions stable for the quiz flow", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    expect(questions.slice(0, 3).map((question) => question.id)).toEqual(["gyro", "esc", "video-pad"]);
    expect(questions.length).toBeGreaterThanOrEqual(40);
  });

  it("offers the right answer among the options of every question", () => {
    for (const stack of FLIGHT_STACKS) {
      for (const question of getComponentQuiz(stack.id)) {
        expect(question.options, question.id).toContain(question.answer);
        expect(new Set(question.options).size, question.id).toBe(question.options.length);
      }
    }
  });

  it("shuffles options deterministically without losing the answer", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    expect(shuffleQuizOptions(questions, 42)).toEqual(shuffleQuizOptions(questions, 42));
    for (const question of questions) {
      const shuffled = shuffleQuizOptions([question], 42)[0]!;
      expect(new Set(shuffled.options)).toEqual(new Set(question.options));
      expect(shuffled.options).toContain(question.answer);
      const positions = Array.from({ length: 20 }, (_, seed) => shuffleQuizOptions([question], seed)[0]!.options.indexOf(question.answer));
      expect(new Set(positions).size, question.id).toBeGreaterThan(1);
    }
  });

  it("places the right answer evenly whatever the number of options", () => {
    const base = getComponentQuiz(FLIGHT_STACKS[0]!.id)[0]!;
    const samples = 120_000;
    for (const count of [3, 4, 5, 6, 7, 8]) {
      const options = Array.from({ length: count }, (_, index) => `Вариант ${index + 1}`);
      const question = { ...base, options, answer: options[count - 1]! };
      const positions = new Array<number>(count).fill(0);
      for (let seed = 0; seed < samples; seed += 1) {
        const shuffled = shuffleQuizOptions([question], seed)[0]!;
        positions[shuffled.options.indexOf(question.answer)] += 1;
      }
      for (const [index, total] of positions.entries()) {
        expect(Math.abs(total / samples - 1 / count), `${count} options, position ${index}`).toBeLessThan(0.01);
      }
    }
  });

  it("selects questions by mistake topic", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    expect(filterQuizByTopics(questions, null)).toBe(questions);
    expect(filterQuizByTopics(questions, ["xt60"]).map((question) => question.topic)).toEqual(["xt60"]);
    expect(filterQuizByTopics(questions, ["pad"]).every((question) => question.topic === "pad")).toBe(true);
  });

  it("selects questions by theory topic", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    for (const topic of QUIZ_THEORY_TOPICS) {
      const selected = filterQuizByTopics(questions, [topic]);
      expect(selected.length, topic).toBeGreaterThan(0);
      expect(selected.every((question) => question.topic === topic), topic).toBe(true);
    }
  });

  it("offers four ready-made tests with unique existing questions", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    const questionIds = new Set(questions.map((question) => question.id));
    expect(QUIZ_TESTS).toHaveLength(4);
    expect(new Set(QUIZ_TESTS.map((test) => test.id)).size).toBe(QUIZ_TESTS.length);
    const coveredTopics = new Set<QuizTopicId>();
    for (const test of QUIZ_TESTS) {
      expect(test.questionIds, test.id).toHaveLength(16);
      expect(new Set(test.questionIds).size, test.id).toBe(test.questionIds.length);
      for (const id of test.questionIds) expect(questionIds.has(id), `${test.id}:${id}`).toBe(true);
      const ready = getQuizTestQuestions(FLIGHT_STACKS[0]!.id, test.id);
      expect(ready.map((question) => question.id), test.id).toEqual(test.questionIds);
      for (const question of ready) if (question.topic) coveredTopics.add(question.topic);
    }
    for (const topic of QUIZ_THEORY_TOPICS) expect(coveredTopics.has(topic), topic).toBe(true);
    const usedIds = QUIZ_TESTS.flatMap((test) => test.questionIds);
    expect(usedIds).toHaveLength(questions.length);
    expect(new Set(usedIds).size).toBe(usedIds.length);
  });
});
