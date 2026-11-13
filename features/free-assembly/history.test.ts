import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, popHistory, pushHistory } from "./history.js";

describe("undo history", () => {
  it("keeps the newest steps within the limit", () => {
    let history: number[] = [];
    for (let step = 0; step < HISTORY_LIMIT + 5; step += 1) history = pushHistory(history, step);
    expect(history).toHaveLength(HISTORY_LIMIT);
    expect(history[0]).toBe(5);
    expect(history.at(-1)).toBe(HISTORY_LIMIT + 4);
  });

  it("keeps at least twenty steps", () => {
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(20);
  });

  it("pops the latest step without mutating the original", () => {
    const history = pushHistory(pushHistory([], "a"), "b");
    const popped = popHistory(history);
    expect(popped).toEqual({ entry: "b", history: ["a"] });
    expect(history).toEqual(["a", "b"]);
  });

  it("returns null on an empty history", () => {
    expect(popHistory([])).toBeNull();
  });
});
