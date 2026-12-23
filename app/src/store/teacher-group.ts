import { z } from "zod";
import type { StudentResult } from "../../../features/teacher/teacher.js";

export const TEACHER_GROUP_STORAGE_KEY = "fpv-teacher-group";
/** Bumped whenever the saved shape or its meaning changes; other versions are discarded. */
export const TEACHER_GROUP_VERSION = 1;

export interface TeacherGroupStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

const nonNegativeNumber = z.number().nonnegative().refine((value) => Number.isFinite(value), "finite");
const studentResultSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1),
  studentLabel: z.string(),
  generatedAt: z.string(),
  mode: z.enum(["training", "exam"]),
  modeLabel: z.string(),
  stack: z.string(),
  elapsedMs: nonNegativeNumber,
  elapsedLabel: z.string(),
  mistakesTotal: nonNegativeNumber,
  flightReady: z.boolean(),
  partsInstalled: nonNegativeNumber,
  partsTotal: nonNegativeNumber,
  wiresSoldered: nonNegativeNumber,
  wiresTotal: nonNegativeNumber,
});
const teacherGroupSchema = z.object({
  version: z.literal(TEACHER_GROUP_VERSION),
  results: z.array(studentResultSchema),
});

export function parseTeacherGroup(raw: string | null): StudentResult[] | null {
  if (!raw) return null;
  try {
    const parsed = teacherGroupSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.results : null;
  } catch {
    return null;
  }
}

export function serializeTeacherGroup(results: readonly StudentResult[]): string {
  return JSON.stringify({ version: TEACHER_GROUP_VERSION, results });
}

function defaultStorage(): TeacherGroupStorage | null {
  if (typeof window === "undefined" || !("localStorage" in window)) return null;
  return window.localStorage;
}

export function loadTeacherGroup(storage: TeacherGroupStorage | null = defaultStorage()): StudentResult[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(TEACHER_GROUP_STORAGE_KEY);
    const results = parseTeacherGroup(raw);
    if (raw && results === null) {
      storage.removeItem(TEACHER_GROUP_STORAGE_KEY);
      return [];
    }
    return results ?? [];
  } catch (error) {
    console.warn("Saved teacher group could not be read", error);
    return [];
  }
}

export function saveTeacherGroup(
  results: readonly StudentResult[],
  storage: TeacherGroupStorage | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  try {
    if (results.length === 0) storage.removeItem(TEACHER_GROUP_STORAGE_KEY);
    else storage.setItem(TEACHER_GROUP_STORAGE_KEY, serializeTeacherGroup(results));
    return true;
  } catch (error) {
    console.warn("Teacher group could not be saved", error);
    return false;
  }
}

export function clearTeacherGroup(storage: TeacherGroupStorage | null = defaultStorage()): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(TEACHER_GROUP_STORAGE_KEY);
    return true;
  } catch (error) {
    console.warn("Teacher group could not be cleared", error);
    return false;
  }
}
