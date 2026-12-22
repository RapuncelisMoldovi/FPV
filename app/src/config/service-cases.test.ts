import { describe, expect, it } from "vitest";
import { SERVICE_CASES, getServiceCase } from "./service-cases";

describe("service cases", () => {
  it("offers four complete diagnostic cases", () => {
    expect(SERVICE_CASES).toHaveLength(4);
    expect(new Set(SERVICE_CASES.map((item) => item.id)).size).toBe(SERVICE_CASES.length);
    expect(new Set(SERVICE_CASES.map((item) => item.title)).size).toBe(SERVICE_CASES.length);
  });

  it("gives every case observations, one correct diagnosis and a resolution", () => {
    for (const item of SERVICE_CASES) {
      expect(item.context, item.id).not.toBe("");
      expect(item.ticket, item.id).not.toBe("");
      expect(item.safety, item.id).not.toBe("");
      expect(item.tests.length, item.id).toBeGreaterThanOrEqual(3);
      expect(new Set(item.tests.map((test) => test.id)).size, item.id).toBe(item.tests.length);
      for (const test of item.tests) {
        expect(test.label, test.id).not.toBe("");
        expect(test.result, test.id).not.toBe("");
      }
      expect(item.diagnoses.length, item.id).toBeGreaterThanOrEqual(3);
      expect(item.diagnoses.filter((diagnosis) => diagnosis.correct), item.id).toHaveLength(1);
      for (const diagnosis of item.diagnoses) {
        expect(diagnosis.label, diagnosis.id).not.toBe("");
        expect(diagnosis.feedback, diagnosis.id).not.toBe("");
      }
      expect(item.resolution, item.id).not.toBe("");
      expect(getServiceCase(item.id)).toBe(item);
    }
  });
});
