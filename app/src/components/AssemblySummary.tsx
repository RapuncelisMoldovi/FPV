import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { TriangleAlert } from "lucide-react";
import { isDroneFlightReady } from "../../../features/free-assembly/free-assembly.js";
import {
  ASSEMBLY_MODE_LABELS,
  MISTAKE_EXPLANATIONS,
  MISTAKE_LABELS,
  MISTAKE_TYPES,
  countMistakesByType,
  formatDuration,
  getTopMistakes,
} from "../../../features/free-assembly/mistakes.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useWorkspaceStore } from "../store/workspace-store";

/** Result of a finished build: time, mistakes by kind and what to read up on. */
export function AssemblySummary() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const timer = useFreeAssemblyStore((state) => state.timer);
  const mistakes = useFreeAssemblyStore((state) => state.mistakes);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const summaryDismissed = useFreeAssemblyStore((state) => state.summaryDismissed);
  const dismissSummary = useFreeAssemblyStore((state) => state.dismissSummary);
  const startAssembly = useFreeAssemblyStore((state) => state.startAssembly);
  const openQuiz = useWorkspaceStore((state) => state.openQuiz);
  const open = timer.finished && !summaryDismissed && isDroneFlightReady(assembly);
  if (!open) return null;

  const counts = countMistakesByType(mistakes);
  const topMistakes = getTopMistakes(mistakes);

  return (
    <AlertDialog open onOpenChange={(nextOpen) => { if (!nextOpen) dismissSummary(); }}>
      <AlertDialogBackdrop className="confirm-overlay" />
      <AlertDialogContent className="confirm-dialog assembly-summary" data-mistake-count={mistakes.length}>
        <AlertDialogTitle className="confirm-title">Дрон собран</AlertDialogTitle>
        <AlertDialogDescription className="confirm-description">
          {ASSEMBLY_MODE_LABELS[mode]} · время сборки {formatDuration(timer.elapsedMs)} · ошибок: {mistakes.length}
        </AlertDialogDescription>
          {mistakes.length === 0 ? (
            <p className="summary-clean">Ни одного отказа: порядок, крепёж и пайка выполнены без ошибок.</p>
          ) : (
            <>
              <ul className="summary-counts" aria-label="Ошибки по видам">
                {MISTAKE_TYPES.filter((type) => counts[type] > 0).map((type) => (
                  <li key={type} data-mistake-type={type}>
                    <span>{MISTAKE_LABELS[type]}</span>
                    <strong>{counts[type]}</strong>
                  </li>
                ))}
              </ul>
              <h3 className="summary-subtitle">Что повторить</h3>
              <ol className="summary-top">
                {topMistakes.map(({ type }) => (
                  <li key={type}>
                    <strong>{MISTAKE_LABELS[type]}</strong>
                    <span>{MISTAKE_EXPLANATIONS[type]}</span>
                    <Button className="secondary-action" onClick={() => openQuiz([type])} data-quiz-topic={type}>Вопросы по теме</Button>
                  </li>
                ))}
              </ol>
            </>
          )}
        <div className="confirm-actions">
          <AlertDialogClose className="secondary-action">Вернуться к дрону</AlertDialogClose>
          {/* Not a Close: closing here would mark the new build's summary as dismissed. */}
          <Button className="secondary-action confirm-primary" onClick={startAssembly} data-agent-confirm="Начать новую сборку и сбросить результаты текущей" data-variant="solid">Собрать ещё раз</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Running tally of refused actions, shown next to the launch checks. */
export function MistakeCounter() {
  const count = useFreeAssemblyStore((state) => state.mistakes.length);
  const mode = useFreeAssemblyStore((state) => state.mode);
  return (
    <p className="mistake-counter" data-mistake-count={count} aria-live="polite">
      <TriangleAlert size={14} aria-hidden="true" />
      <span>{ASSEMBLY_MODE_LABELS[mode]} · ошибок за сборку: {count}</span>
    </p>
  );
}
