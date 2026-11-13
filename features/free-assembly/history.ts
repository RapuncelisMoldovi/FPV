/** Undo steps kept for one assembly; older steps are dropped first. */
export const HISTORY_LIMIT = 30;

export function pushHistory<T>(history: readonly T[], entry: T, limit = HISTORY_LIMIT): T[] {
  const next = [...history, entry];
  return next.length > limit ? next.slice(next.length - limit) : next;
}

export function popHistory<T>(history: readonly T[]): { entry: T; history: T[] } | null {
  if (history.length === 0) return null;
  return { entry: history[history.length - 1] as T, history: history.slice(0, -1) };
}
