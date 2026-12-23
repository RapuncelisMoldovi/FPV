import { useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { Check, RotateCcw, ShieldCheck, TriangleAlert } from "./icons";
import {
  PREFLIGHT_EXAM_STAGES,
  PREFLIGHT_EXAM_STAGE_LABELS,
  PREFLIGHT_EXAM_STEPS,
  evaluatePreflightExam,
} from "../../../features/free-assembly/preflight-exam.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";

export function PreflightExamPanel() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const [checked, setChecked] = useState<string[]>([]);
  const result = evaluatePreflightExam(assembly, checked);
  const checkedResults = new Map(result.results.map((item) => [item.step.id, item.passed]));

  const checkStep = (id: string) => {
    setChecked((current) => current.includes(id) ? current : [...current, id]);
  };

  return (
    <details className="preflight-exam" data-preflight-exam data-mode={mode} data-exam-progress={`${result.checked}/${result.total}`}>
      <summary>
        <ShieldCheck size={18} aria-hidden="true" />
        <span>Предполётный экзамен</span>
        <small>{result.checked}/{result.total}</small>
      </summary>
      <div className="preflight-exam-body">
        <p className="preflight-exam-intro">
          Проверьте готовность дрона по этапам. В тренировке показывается подсказка, в экзамене — только результат проверки.
        </p>
        {PREFLIGHT_EXAM_STAGES.map((stage) => {
          const steps = PREFLIGHT_EXAM_STEPS.filter((step) => step.stage === stage);
          return (
            <section key={stage} className="preflight-exam-stage" aria-label={PREFLIGHT_EXAM_STAGE_LABELS[stage]}>
              <h3>{PREFLIGHT_EXAM_STAGE_LABELS[stage]}</h3>
              <ol className="preflight-exam-steps">
                {steps.map((step) => {
                  const passed = checkedResults.get(step.id);
                  const status = passed === undefined ? "pending" : passed ? "passed" : "failed";
                  return (
                    <li key={step.id} className={`preflight-exam-step ${status}`} data-exam-step={step.id} data-passed={status}>
                      <div className="preflight-exam-step-copy">
                        <strong>{step.title}</strong>
                        <small>{step.description}</small>
                      </div>
                      {passed === undefined ? (
                        <Button className="secondary-action preflight-exam-button" onClick={() => checkStep(step.id)}>
                          Проверить
                        </Button>
                      ) : (
                        <div className="preflight-exam-result">
                          <span className="preflight-exam-status">
                            {passed ? <Check size={15} aria-hidden="true" /> : <TriangleAlert size={15} aria-hidden="true" />}
                            {passed ? "Выполнено" : mode === "exam" ? step.examFailure : "Не выполнено"}
                          </span>
                          {!passed && mode === "training" && <p>{step.trainingHint}</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
        <div className="preflight-exam-footer">
          <p className="preflight-exam-summary" role="status">
            {result.complete
              ? result.failed === 0
                ? "Все этапы пройдены: дрон готов к предполётной подготовке."
                : `Проверка завершена. Не пройдено пунктов: ${result.failed}.`
              : `Проверено ${result.checked} из ${result.total}. Осталось проверить: ${result.pending}.`}
          </p>
          {checked.length > 0 && (
            <Button className="secondary-action" onClick={() => setChecked([])}>
              <RotateCcw size={15} aria-hidden="true" /> <span>Сбросить проверку</span>
            </Button>
          )}
        </div>
      </div>
    </details>
  );
}
