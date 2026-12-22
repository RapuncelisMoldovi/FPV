import { describe, expect, it } from "vitest";
import { DRONE_PART_IDS } from "./free-assembly.js";
import { getPartReference } from "./part-reference.js";

describe("part reference", () => {
  it("explains the purpose and a typical mistake of every part", () => {
    for (const id of DRONE_PART_IDS) {
      const reference = getPartReference(id);
      expect(reference.purpose, id).not.toBe("");
      expect(reference.typicalMistake, id).not.toBe("");
      expect(reference.checkpoint, id).not.toBe("");
    }
  });
});
