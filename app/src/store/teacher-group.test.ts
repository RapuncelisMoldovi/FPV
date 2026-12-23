import { describe, expect, it, vi } from "vitest";
import type { StudentResult } from "../../../features/teacher/teacher.js";
import {
  clearTeacherGroup,
  loadTeacherGroup,
  parseTeacherGroup,
  saveTeacherGroup,
  serializeTeacherGroup,
  TEACHER_GROUP_STORAGE_KEY,
  TEACHER_GROUP_VERSION,
  type TeacherGroupStorage,
} from "./teacher-group";

function createResult(overrides: Partial<StudentResult> = {}): StudentResult {
  return {
    id: "ivanov.json:2026-12-23T10:00:00.000Z",
    fileName: "ivanov.json",
    studentLabel: "ivanov",
    generatedAt: "2026-12-23T10:00:00.000Z",
    mode: "training",
    modeLabel: "Тренировка",
    stack: "SpeedyBee F405 V4",
    elapsedMs: 300_000,
    elapsedLabel: "5:00",
    mistakesTotal: 2,
    flightReady: true,
    partsInstalled: 12,
    partsTotal: 12,
    wiresSoldered: 20,
    wiresTotal: 20,
    ...overrides,
  };
}

function createStorage(initial: Record<string, string> = {}): TeacherGroupStorage & { values: Record<string, string> } {
  const values = { ...initial };
  return {
    values,
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => { values[key] = value; },
    removeItem: (key) => { delete values[key]; },
  };
}

describe("teacher group storage", () => {
  it("round-trips the group", () => {
    const results = [createResult(), createResult({ id: "petrov.json:2026-12-23T10:05:00.000Z", fileName: "petrov.json", studentLabel: "petrov", mode: "exam", modeLabel: "Экзамен" })];
    expect(parseTeacherGroup(serializeTeacherGroup(results))).toEqual(results);
  });

  it("discards another version and broken data", () => {
    const data = JSON.parse(serializeTeacherGroup([createResult()]));
    expect(parseTeacherGroup(JSON.stringify({ ...data, version: TEACHER_GROUP_VERSION + 1 }))).toBeNull();
    expect(parseTeacherGroup("{not json")).toBeNull();
    expect(parseTeacherGroup(null)).toBeNull();
    const broken = JSON.parse(serializeTeacherGroup([createResult()]));
    delete broken.results[0].fileName;
    expect(parseTeacherGroup(JSON.stringify(broken))).toBeNull();
    const negative = JSON.parse(serializeTeacherGroup([createResult()]));
    negative.results[0].elapsedMs = -1;
    expect(parseTeacherGroup(JSON.stringify(negative))).toBeNull();
  });

  it("saves, restores and clears the group", () => {
    const storage = createStorage();
    const results = [createResult()];
    expect(saveTeacherGroup(results, storage)).toBe(true);
    expect(loadTeacherGroup(storage)).toEqual(results);
    expect(saveTeacherGroup([], storage)).toBe(true);
    expect(storage.values[TEACHER_GROUP_STORAGE_KEY]).toBeUndefined();
    expect(loadTeacherGroup(storage)).toEqual([]);
  });

  it("removes corrupted data on load", () => {
    const storage = createStorage({ [TEACHER_GROUP_STORAGE_KEY]: "{broken" });
    expect(loadTeacherGroup(storage)).toEqual([]);
    expect(storage.values[TEACHER_GROUP_STORAGE_KEY]).toBeUndefined();
  });

  it("clears the saved group", () => {
    const storage = createStorage({ [TEACHER_GROUP_STORAGE_KEY]: serializeTeacherGroup([createResult()]) });
    expect(clearTeacherGroup(storage)).toBe(true);
    expect(storage.values[TEACHER_GROUP_STORAGE_KEY]).toBeUndefined();
  });

  it("survives unavailable storage", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const broken: TeacherGroupStorage = {
        getItem: () => { throw new Error("blocked"); },
        setItem: () => { throw new Error("blocked"); },
        removeItem: () => { throw new Error("blocked"); },
      };
      expect(loadTeacherGroup(broken)).toEqual([]);
      expect(saveTeacherGroup([createResult()], broken)).toBe(false);
      expect(clearTeacherGroup(broken)).toBe(false);
      expect(loadTeacherGroup(null)).toEqual([]);
      expect(saveTeacherGroup([createResult()], null)).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });
});
