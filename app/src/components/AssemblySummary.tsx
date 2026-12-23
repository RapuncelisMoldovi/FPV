import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@ui-sdk/react/alert-dialog";
import { Button } from "@ui-sdk/react/button";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { TriangleAlert } from "./icons";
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
import { formatBuildPassportJson, formatBuildPassportMarkdown } from "../../../features/free-assembly/passport.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useBuildPassport } from "./use-build-passport";

/** Result of a finished build: time, mistakes by kind and what to read up on. */
export function AssemblySummary() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const timer = useFreeAssemblyStore((state) => state.timer);
  const mistakes = useFreeAssemblyStore((state) => state.mistakes);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const summaryDismissed = useFreeAssemblyStore((state) => state.summaryDismissed);
  const lastAttempt = useFreeAssemblyStore((state) => state.lastAttempt);
  const dismissSummary = useFreeAssemblyStore((state) => state.dismissSummary);
  const startAssembly = useFreeAssemblyStore((state) => state.startAssembly);
  const navigate = useNavigate();
  const [passportNotice, setPassportNotice] = useState<string | null>(null);
  const passport = useBuildPassport();
  const passportMarkdown = useMemo(() => formatBuildPassportMarkdown(passport), [passport]);
  const passportJson = useMemo(() => formatBuildPassportJson(passport), [passport]);
  const open = timer.finished && !summaryDismissed && isDroneFlightReady(assembly);
  if (!open) return null;

  const counts = countMistakesByType(mistakes);
  const topMistakes = getTopMistakes(mistakes);
  const passportDate = passport.generatedAt.slice(0, 10);
  const passportFileName = `fpv-passport-${passportDate}.md`;
  const passportJsonFileName = `fpv-passport-${passportDate}.json`;

  const copyPassport = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(passportMarkdown);
      setPassportNotice("Паспорт скопирован в буфер обмена.");
    } catch {
      setPassportNotice("Не удалось скопировать автоматически. Выделите текст паспорта и скопируйте вручную.");
    }
  };

  const downloadPassport = (format: "md" | "json") => {
    try {
      if (typeof URL.createObjectURL !== "function") throw new Error("download unavailable");
      const fileName = format === "md" ? passportFileName : passportJsonFileName;
      const content = format === "md" ? passportMarkdown : passportJson;
      const blob = new Blob([content], { type: format === "md" ? "text/markdown;charset=utf-8" : "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setPassportNotice(`Файл ${fileName} сохранён.`);
    } catch {
      setPassportNotice("Скачивание недоступно в этом браузере. Скопируйте паспорт вручную.");
    }
  };

  return (
    <AlertDialog open onOpenChange={(nextOpen) => { if (!nextOpen) dismissSummary(); }}>
      <AlertDialogBackdrop className="confirm-overlay" />
      <AlertDialogContent className="confirm-dialog assembly-summary" data-mistake-count={mistakes.length}>
        <AlertDialogTitle className="confirm-title">Дрон собран</AlertDialogTitle>
        <AlertDialogDescription className="confirm-description">
          {ASSEMBLY_MODE_LABELS[mode]} · время сборки {formatDuration(timer.elapsedMs)} · ошибок: {mistakes.length}
        </AlertDialogDescription>
        {lastAttempt && (
          <div className="summary-comparison">
            <h3 className="summary-subtitle">Сравнение с предыдущей сборкой</h3>
            <p>
              Время: {formatDuration(timer.elapsedMs)} ({formatSignedDuration(timer.elapsedMs - lastAttempt.elapsedMs)} · было {formatDuration(lastAttempt.elapsedMs)}).
              Ошибок: {mistakes.length} ({formatSignedNumber(mistakes.length - lastAttempt.mistakes.length)} · было {lastAttempt.mistakes.length}).
            </p>
          </div>
        )}
        <details className="summary-passport">
          <summary>Паспорт сборки</summary>
          <p className="summary-passport-note">Комплектация, готовность и ошибки текущей сборки. Можно скопировать в Markdown или скачать файл для проверки, в том числе JSON для преподавателя.</p>
          <div className="summary-passport-actions">
            <Button className="secondary-action" onClick={copyPassport}>Скопировать Markdown</Button>
            <Button className="secondary-action" onClick={() => downloadPassport("md")}>Скачать .md</Button>
            <Button className="secondary-action" onClick={() => downloadPassport("json")}>Скачать .json</Button>
          </div>
          {passportNotice && <p className="summary-passport-notice" role="status">{passportNotice}</p>}
          <pre className="summary-passport-preview" aria-label="Паспорт сборки в Markdown">{passportMarkdown}</pre>
        </details>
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
                    <Button className="secondary-action" onClick={() => navigate(`/quiz?topics=${type}`)} data-quiz-topic={type}>Вопросы по теме</Button>
                  </li>
                ))}
              </ol>
            </>
          )}
        {mistakes.length > 0 && (
          <details className="summary-journal">
            <summary>Хронология ошибок · {mistakes.length}</summary>
            <ol>
              {mistakes.map((entry) => (
                <li key={`${entry.atMs}:${entry.type}:${entry.subject}:${entry.problem}`}>
                  <span className="summary-journal-time">{formatDuration(entry.atMs)}</span>
                  <div>
                    <strong>{entry.subject} · {MISTAKE_LABELS[entry.type]}</strong>
                    <p>{entry.problem}</p>
                    <p>{entry.consequence}</p>
                    <small>Исправление: {entry.fix}</small>
                  </div>
                </li>
              ))}
            </ol>
          </details>
        )}
        <div className="confirm-actions">
          <AlertDialogClose className="secondary-action">Вернуться к дрону</AlertDialogClose>
          {/* Not a Close: closing here would mark the new build's summary as dismissed. */}
          <Button className="secondary-action confirm-primary" onClick={startAssembly} data-agent-confirm="Начать новую сборку и сбросить результаты текущей" data-variant="accent">Собрать ещё раз</Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function formatSignedDuration(deltaMs: number): string {
  if (deltaMs === 0) return "±0:00";
  return `${deltaMs < 0 ? "−" : "+"}${formatDuration(Math.abs(deltaMs))}`;
}

function formatSignedNumber(delta: number): string {
  return delta > 0 ? `+${delta}` : String(delta).replace("-", "−");
}

/** Running tally of refused actions, shown next to the launch checks. */
export function MistakeCounter() {
  const count = useFreeAssemblyStore((state) => state.mistakes.length);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const canReopen = useFreeAssemblyStore((state) => state.timer.finished && state.summaryDismissed && isDroneFlightReady(state.assembly));
  const reopenSummary = useFreeAssemblyStore((state) => state.reopenSummary);
  return (
    <>
      <p className="mistake-counter" data-mistake-count={count} aria-live="polite">
        <TriangleAlert size={14} aria-hidden="true" />
        <span>{ASSEMBLY_MODE_LABELS[mode]} · ошибок за сборку: {count}</span>
      </p>
      {canReopen && <Button className="secondary-action summary-reopen" onClick={reopenSummary}>Показать итог сборки</Button>}
    </>
  );
}
