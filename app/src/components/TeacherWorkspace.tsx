import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Button } from "@ui-sdk/react/button";
import { formatDuration } from "../../../features/free-assembly/mistakes.js";
import { formatBuildPassportJson, formatBuildPassportMarkdown } from "../../../features/free-assembly/passport.js";
import {
  formatGroupCsv,
  formatTeacherAssignment,
  parseStudentResult,
  summarizeGroup,
  type StudentResult,
} from "../../../features/teacher/teacher.js";
import { FLIGHT_STACKS } from "../config/flight-stacks";
import { clearTeacherGroup, loadTeacherGroup, saveTeacherGroup } from "../store/teacher-group";
import { ArrowDownToLine, ArrowUpFromLine, Check, GraduationCap, TriangleAlert, UsersThree } from "./icons";
import { ChoiceSelect } from "./choice-select";
import { useBuildPassport } from "./use-build-passport";

export function TeacherWorkspace() {
  const passport = useBuildPassport();
  const [results, setResults] = useState<StudentResult[]>(() => loadTeacherGroup());
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [assignmentMode, setAssignmentMode] = useState<"training" | "exam">("training");
  const [assignmentStackId, setAssignmentStackId] = useState<string>(FLIGHT_STACKS[0]!.id);
  const [assignmentNotice, setAssignmentNotice] = useState<string | null>(null);
  const summary = useMemo(() => summarizeGroup(results), [results]);
  const assignmentStack = FLIGHT_STACKS.find((stack) => stack.id === assignmentStackId) ?? FLIGHT_STACKS[0]!;
  const assignmentText = useMemo(() => formatTeacherAssignment({
    mode: assignmentMode,
    stackBrand: assignmentStack.brand,
    stackModel: assignmentStack.model,
  }), [assignmentMode, assignmentStack.brand, assignmentStack.model]);
  const passportDate = passport.generatedAt.slice(0, 10);

  useEffect(() => {
    saveTeacherGroup(results);
  }, [results]);

  const downloadCurrent = (format: "md" | "json") => {
    const fileName = `fpv-passport-${passportDate}.${format}`;
    const content = format === "md" ? formatBuildPassportMarkdown(passport) : formatBuildPassportJson(passport);
    const type = format === "md" ? "text/markdown;charset=utf-8" : "application/json;charset=utf-8";
    if (downloadTextFile(fileName, content, type)) setNotice(`Файл ${fileName} сохранён.`);
    else setNotice("Скачивание недоступно в этом браузере.");
  };

  const downloadGroup = () => {
    const fileName = `fpv-group-${passportDate}.csv`;
    if (downloadTextFile(fileName, formatGroupCsv(summary.results), "text/csv;charset=utf-8")) setNotice(`Файл ${fileName} сохранён.`);
    else setNotice("Скачивание недоступно в этом браузере.");
  };

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    if (files.length === 0) return;
    const loaded = await Promise.all(files.map(async (file) => ({ fileName: file.name, raw: await file.text() })));
    const nextResults: StudentResult[] = [];
    const nextErrors: string[] = [];
    for (const { fileName, raw } of loaded) {
      const parsed = parseStudentResult(fileName, raw);
      if (parsed.result) nextResults.push(parsed.result);
      else nextErrors.push(`${fileName}: ${parsed.error ?? "Не удалось прочитать файл."}`);
    }
    setResults((current) => {
      const merged = [...current];
      for (const result of nextResults) {
        const index = merged.findIndex((item) => item.id === result.id);
        if (index >= 0) merged[index] = result;
        else merged.push(result);
      }
      return merged;
    });
    setErrors(nextErrors);
    setNotice(nextResults.length > 0 ? `Загружено файлов: ${nextResults.length}.` : null);
    input.value = "";
  };

  const clearGroup = () => {
    clearTeacherGroup();
    setResults([]);
    setErrors([]);
    setNotice(null);
  };

  const copyAssignment = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      await navigator.clipboard.writeText(assignmentText);
      setAssignmentNotice("Задание скопировано в буфер обмена.");
    } catch {
      setAssignmentNotice("Не удалось скопировать автоматически. Выделите текст задания и скопируйте вручную.");
    }
  };

  return (
    <main id="main-content" className="quiz-workspace teacher-workspace" aria-labelledby="teacher-title">
      <header className="quiz-workspace-heading">
        <div className="lesson-code">ПРЕПОДАВАТЕЛЬ · РЕЗУЛЬТАТЫ</div>
        <h1 id="teacher-title" tabIndex={-1}>Режим преподавателя</h1>
        <p>Проверьте текущую сборку и сравните результаты группы по JSON-паспортам. Файлы обрабатываются в браузере и никуда не отправляются.</p>
      </header>

      <div className="teacher-layout">
        <section className="panel teacher-current" aria-labelledby="teacher-current-title" data-teacher-current>
          <div className="panel-heading">
            <h2 id="teacher-current-title">Текущая сборка</h2>
            <GraduationCap size={19} aria-hidden="true" />
          </div>
          <dl className="teacher-facts">
            <div><dt>Режим</dt><dd>{passport.modeLabel}</dd></div>
            <div><dt>Стек</dt><dd>{passport.stack.brand} {passport.stack.model}</dd></div>
            <div><dt>Время</dt><dd>{passport.elapsedLabel}</dd></div>
            <div><dt>Ошибок</dt><dd>{passport.mistakesTotal}</dd></div>
            <div><dt>Готовность</dt><dd>{passport.progress.flightReady ? "Готова к предполётной подготовке" : "Сборка не завершена"}</dd></div>
            <div><dt>Детали и провода</dt><dd>{passport.progress.partsInstalled}/{passport.progress.partsTotal} · {passport.progress.wiresSoldered}/{passport.progress.wiresTotal}</dd></div>
          </dl>
          <div className="teacher-actions">
            <Button className="secondary-action" onClick={() => downloadCurrent("json")}>
              <ArrowDownToLine size={15} aria-hidden="true" /> <span>Скачать паспорт .json</span>
            </Button>
            <Button className="secondary-action" onClick={() => downloadCurrent("md")}>
              <ArrowDownToLine size={15} aria-hidden="true" /> <span>Скачать .md</span>
            </Button>
          </div>
          <p className="teacher-note">Ученик получает такой же JSON в итоге сборки кнопкой «Скачать .json».</p>
        </section>

        <section className="panel teacher-group" aria-labelledby="teacher-group-title" data-teacher-group data-teacher-result-count={summary.total}>
          <div className="panel-heading">
            <h2 id="teacher-group-title">Результаты группы</h2>
            <UsersThree size={19} aria-hidden="true" />
          </div>
          <p className="teacher-intro">Загрузите один или несколько JSON-паспортов учеников. Файл можно переименовать по фамилии ученика — имя файла станет подписью в таблице. Результаты группы сохраняются в этом браузере.</p>
          <label className="teacher-upload">
            <span><ArrowUpFromLine size={16} aria-hidden="true" /> Загрузить JSON-паспорта</span>
            <input type="file" accept=".json,application/json" multiple onChange={handleFiles} aria-label="JSON-паспорта учеников" />
          </label>
          {notice && <p className="teacher-notice" role="status">{notice}</p>}
          {errors.length > 0 && (
            <ul className="teacher-errors" role="alert">
              {errors.map((error) => (
                <li key={error}><TriangleAlert size={15} aria-hidden="true" /> <span>{error}</span></li>
              ))}
            </ul>
          )}
          {summary.total === 0 ? (
            <p className="teacher-empty">Пока нет загруженных результатов. Таблица появится после выбора файлов.</p>
          ) : (
            <>
              <dl className="teacher-facts teacher-group-facts">
                <div><dt>Учеников</dt><dd>{summary.total}</dd></div>
                <div><dt>Готовы</dt><dd>{summary.ready}</dd></div>
                <div><dt>Среднее время</dt><dd>{formatDuration(summary.averageElapsedMs)}</dd></div>
                <div><dt>Среднее ошибок</dt><dd>{String(summary.averageMistakes).replace(".", ",")}</dd></div>
                <div><dt>Лучшее время</dt><dd>{summary.bestElapsedMs === null ? "—" : formatDuration(summary.bestElapsedMs)}</dd></div>
              </dl>
              <div className="teacher-table-wrap">
                <table className="teacher-table">
                  <caption className="sr-only">Сравнение результатов группы</caption>
                  <thead>
                    <tr>
                      <th scope="col">Ученик / файл</th>
                      <th scope="col">Режим</th>
                      <th scope="col">Стек</th>
                      <th scope="col">Время</th>
                      <th scope="col">Ошибок</th>
                      <th scope="col">Готовность</th>
                      <th scope="col">Детали / провода</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.results.map((result) => (
                      <tr key={result.id} data-teacher-result={result.fileName}>
                        <th scope="row">{result.studentLabel}</th>
                        <td>{result.modeLabel}</td>
                        <td>{result.stack}</td>
                        <td>{result.elapsedLabel}</td>
                        <td>{result.mistakesTotal}</td>
                        <td>{result.flightReady ? <span className="teacher-ready"><Check size={14} aria-hidden="true" /> Готова</span> : "Не завершена"}</td>
                        <td>{result.partsInstalled}/{result.partsTotal} · {result.wiresSoldered}/{result.wiresTotal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="teacher-actions">
                <Button className="secondary-action" onClick={downloadGroup}>
                  <ArrowDownToLine size={15} aria-hidden="true" /> <span>Скачать CSV</span>
                </Button>
                <Button className="secondary-action" onClick={clearGroup}>Очистить группу</Button>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="panel teacher-assignment" aria-labelledby="teacher-assignment-title" data-teacher-assignment>
        <div className="panel-heading">
          <h2 id="teacher-assignment-title">Задание для группы</h2>
          <GraduationCap size={19} aria-hidden="true" />
        </div>
        <div className="teacher-assignment-controls">
          <div className="teacher-field">
            <span>Режим</span>
            <ChoiceSelect
              label="Режим задания"
              value={assignmentMode}
              onValueChange={(next) => { if (next === "training" || next === "exam") setAssignmentMode(next); }}
              options={[
                { value: "training", label: "Тренировка" },
                { value: "exam", label: "Экзамен" },
              ]}
            />
          </div>
          <div className="teacher-field">
            <span>Стек</span>
            <ChoiceSelect
              label="Стек задания"
              value={assignmentStackId}
              onValueChange={setAssignmentStackId}
              options={FLIGHT_STACKS.map((stack) => ({ value: stack.id, label: `${stack.brand} ${stack.model}` }))}
            />
          </div>
        </div>
        <pre className="teacher-assignment-text">{assignmentText}</pre>
        <div className="teacher-actions">
          <Button className="secondary-action" onClick={copyAssignment}>Скопировать задание</Button>
        </div>
        {assignmentNotice && <p className="teacher-notice" role="status">{assignmentNotice}</p>}
      </section>
    </main>
  );
}

function downloadTextFile(fileName: string, content: string, type: string): boolean {
  try {
    if (typeof URL.createObjectURL !== "function") return false;
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    return true;
  } catch {
    return false;
  }
}
