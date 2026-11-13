import { describe, expect, it } from "vitest";
import { MISTAKE_TYPES } from "../../../features/free-assembly/mistakes.js";
import { FLIGHT_STACKS } from "./flight-stacks";
import { filterQuizByTopics, getComponentQuiz } from "./component-quiz";

describe("component quiz", () => {
  it("has a question for every kind of assembly mistake", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    for (const type of MISTAKE_TYPES) expect(questions.some((question) => question.topic === type), type).toBe(true);
  });

  it("offers the right answer among the options of every question", () => {
    for (const stack of FLIGHT_STACKS) {
      for (const question of getComponentQuiz(stack.id)) {
        expect(question.options, question.id).toContain(question.answer);
        expect(new Set(question.options).size, question.id).toBe(question.options.length);
      }
    }
  });

  it("selects questions by mistake topic", () => {
    const questions = getComponentQuiz(FLIGHT_STACKS[0]!.id);
    expect(filterQuizByTopics(questions, null)).toBe(questions);
    expect(filterQuizByTopics(questions, ["xt60"]).map((question) => question.topic)).toEqual(["xt60"]);
    expect(filterQuizByTopics(questions, ["pad"]).every((question) => question.topic === "pad")).toBe(true);
  });
});
