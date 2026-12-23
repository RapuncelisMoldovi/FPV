import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { SERVICE_CASES } from "../config/service-cases";
import { getEquipmentOption } from "../config/drone-equipment";
import { getFlightStack } from "../config/flight-stacks";
import { getBuildDiagnosticSummary } from "../../../features/free-assembly/service-diagnostics.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { InlineFeedback } from "./InlineFeedback";
import { Check, TriangleAlert, Waves } from "./icons";
import type { WiringFeedback } from "../store/free-assembly-store";

export function ServiceWorkspace() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const equipment = useFreeAssemblyStore((state) => state.equipment);
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const stack = getFlightStack(selectedStackId);
  const battery = getEquipmentOption("battery", equipment.battery);
  const motors = getEquipmentOption("motors", equipment.motors);
  const buildContext = `${stack.brand} ${stack.model} · ${battery.shortName} · ${motors.shortName}`;
  const buildSummary = useMemo(() => getBuildDiagnosticSummary(assembly, buildContext), [assembly, buildContext]);
  const cases = useMemo(() => buildSummary.case ? [...SERVICE_CASES, buildSummary.case] : SERVICE_CASES, [buildSummary.case]);
  const [caseId, setCaseId] = useState(SERVICE_CASES[0]!.id);
  const activeCase = cases.find((item) => item.id === caseId) ?? cases[0]!;
  const [revealed, setRevealed] = useState<string[]>([]);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<string | null>(null);
  const [rejectedDiagnoses, setRejectedDiagnoses] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<WiringFeedback | null>(null);
  const [solved, setSolved] = useState(false);
  const [solvedCases, setSolvedCases] = useState<string[]>([]);
  const caseHeadingRef = useRef<HTMLHeadingElement>(null);
  const resolutionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (solved) resolutionRef.current?.focus();
  }, [solved]);

  const resetCase = () => {
    setRevealed([]);
    setSelectedDiagnosis(null);
    setRejectedDiagnoses([]);
    setFeedback(null);
    setSolved(false);
  };
  const focusCaseHeading = () => {
    requestAnimationFrame(() => caseHeadingRef.current?.focus());
  };
  const chooseCase = (id: string) => {
    if (id === caseId) return;
    setCaseId(id);
    resetCase();
    focusCaseHeading();
  };
  const restartCase = () => {
    resetCase();
    focusCaseHeading();
  };
  const nextCase = () => {
    const index = cases.findIndex((item) => item.id === caseId);
    const next = cases[(index + 1) % cases.length]!;
    setCaseId(next.id);
    resetCase();
    focusCaseHeading();
  };
  const revealTest = (testId: string) => {
    if (solved || revealed.includes(testId)) return;
    setRevealed((current) => [...current, testId]);
  };
  const submitDiagnosis = () => {
    if (!selectedDiagnosis || solved) return;
    const diagnosis = activeCase.diagnoses.find((item) => item.id === selectedDiagnosis);
    if (!diagnosis) return;
    if (diagnosis.correct) {
      setSolved(true);
      setFeedback({ type: "success", text: diagnosis.feedback });
      setSolvedCases((current) => current.includes(caseId) ? current : [...current, caseId]);
      return;
    }
    setRejectedDiagnoses((current) => current.includes(diagnosis.id) ? current : [...current, diagnosis.id]);
    setSelectedDiagnosis(null);
    setFeedback({ type: "error", text: diagnosis.feedback });
  };

  return (
    <main id="main-content" className="quiz-workspace service-workspace" aria-labelledby="service-workspace-title">
      <header className="quiz-workspace-heading">
        <div className="lesson-code">СЕРВИСНЫЙ БОКС · ДИАГНОСТИКА</div>
        <h1 id="service-workspace-title" tabIndex={-1}>Сервисный бокс</h1>
        <p>Девять случаев из мастерской и разбор текущей сборки. Выбирайте проверки, читайте показания и ставьте диагноз до того, как менять детали.</p>
      </header>

      <section className="service-build-context" aria-labelledby="service-build-title" data-build-case={buildSummary.case?.id ?? ""}>
        <div className="panel-heading">
          <h2 id="service-build-title">{buildSummary.title}</h2>
          <span className="mono-label">{stack.brand} {stack.model} · {battery.shortName}</span>
        </div>
        <p>{buildSummary.summary}</p>
        {buildSummary.issues.length > 0 && (
          <ul className="service-build-issues">
            {buildSummary.issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
        )}
        {buildSummary.case && (
          <Button
            className="secondary-action"
            onClick={() => chooseCase(buildSummary.case!.id)}
            disabled={caseId === buildSummary.case.id}
            data-service-build-case
          >
            {caseId === buildSummary.case.id ? "Случай из сборки открыт" : "Разобрать текущую сборку"}
          </Button>
        )}
      </section>

      <section className="service-case-picker" aria-labelledby="service-cases-title">
        <h2 id="service-cases-title">Случаи</h2>
        <div className="service-case-list" role="group" aria-label="Диагностические случаи">
          {cases.map((item) => (
            <Button
              key={item.id}
              className="service-case-button"
              aria-pressed={caseId === item.id}
              data-service-case={item.id}
              data-service-source={item.source ?? "manual"}
              onClick={() => chooseCase(item.id)}
            >
              <span className="service-case-copy">
                <strong>{item.title}</strong>
                <small>{item.context}</small>
              </span>
              {item.source === "build" && <span className="service-case-source">Из сборки</span>}
              {solvedCases.includes(item.id) && <span className="service-case-solved">Решён</span>}
            </Button>
          ))}
        </div>
      </section>

      <div className="service-layout">
        <section className="panel service-case-panel" aria-labelledby="service-case-title">
          <div className="panel-heading">
            <h2 id="service-case-title" ref={caseHeadingRef} tabIndex={-1}>{activeCase.title}</h2>
            <Waves size={19} aria-hidden="true" />
          </div>
          <span className="mono-label">{activeCase.context}</span>
          <div className="service-ticket">
            <span className="mono-label">ЖАЛОБА</span>
            <p>{activeCase.ticket}</p>
          </div>
          <p className="service-safety"><TriangleAlert size={15} aria-hidden="true" /> {activeCase.safety}</p>
          <h3>Проверки</h3>
          <div className="service-test-list" role="group" aria-label="Доступные проверки">
            {activeCase.tests.map((test) => {
              const done = revealed.includes(test.id);
              return (
                <Button
                  key={test.id}
                  className={done ? "service-test done" : "service-test"}
                  disabled={done || solved}
                  onClick={() => revealTest(test.id)}
                  data-service-test={test.id}
                >
                  {done ? <Check size={15} aria-hidden="true" /> : <Waves size={15} aria-hidden="true" />}
                  <span>{test.label}</span>
                </Button>
              );
            })}
          </div>
          {revealed.length > 0 && (
            <div className="service-observation-list" aria-label="Результаты проверок" aria-live="polite">
              {activeCase.tests.filter((test) => revealed.includes(test.id)).map((test) => (
                <div key={test.id} className="service-observation">
                  <strong>{test.label}</strong>
                  <p>{test.result}</p>
                </div>
              ))}
            </div>
          )}
          <p className="service-checks-count">Выполнено проверок: {revealed.length}</p>
        </section>

        <section className="panel service-diagnosis-panel" aria-labelledby="service-diagnosis-title">
          <div className="panel-heading">
            <h2 id="service-diagnosis-title">Диагноз</h2>
          </div>
          <p>Выберите причину, которую подтверждают наблюдения.</p>
          <RadioGroup
            className="service-diagnoses"
            aria-label="Версии диагноза"
            value={selectedDiagnosis}
            disabled={solved}
            onValueChange={(value) => { if (value) setSelectedDiagnosis(value); }}
          >
            {activeCase.diagnoses.map((diagnosis) => {
              const rejected = rejectedDiagnoses.includes(diagnosis.id);
              return (
                <label className={rejected ? "service-diagnosis rejected" : "service-diagnosis"} key={diagnosis.id}>
                  <Radio value={diagnosis.id} disabled={solved || rejected}>
                    <RadioIndicator />
                  </Radio>
                  <span>
                    {diagnosis.label}
                    {rejected && <small>Версия не подтвердилась</small>}
                  </span>
                </label>
              );
            })}
          </RadioGroup>
          <Button
            className="contact-button"
            onClick={submitDiagnosis}
            disabled={!selectedDiagnosis || solved}
            data-variant="accent"
            data-service-diagnose
          >
            Поставить диагноз
          </Button>
          <InlineFeedback feedback={feedback} />
          {solved && (
            <div className="service-resolution" ref={resolutionRef} tabIndex={-1}>
              <h3>Что сделать</h3>
              <p>{activeCase.resolution}</p>
              <p className="service-resolution-score">Проверок до диагноза: {revealed.length}</p>
              <Button className="secondary-action" onClick={nextCase}>
                Следующий случай
              </Button>
              <Button className="secondary-action" onClick={restartCase}>
                Пройти заново
              </Button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
