import {
  Cable,
  CircleCheck,
  Crosshair,
  Flame,
  Layers3,
  Lightbulb,
  RotateCcw,
  Scan,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { FLIGHT_STACKS, getFlightStack, type StackId } from "../config/flight-stacks";
import { droneTargetKey, getDroneTargetLabel, getFcConnectionTargets } from "../config/drone-wiring";
import { useLessonStore } from "../store/lesson-store";
import { getBoardPositionAccuracy, getWirePositionAccuracy } from "../../../features/lesson-b02-04/geometry/interaction.zones";
import type { LessonStep } from "../../../features/lesson-b02-04/lesson.machine";
import type { CompletionFailure } from "../../../features/lesson-b02-04/lesson.scoring";
import type { DefectCode } from "../../../features/lesson-b02-04/simulation/simulation.types";

const STEP_CONTENT: Record<LessonStep, { title: string; text: string; hint: string }> = {
  S00: { title: "Введение", text: "Установите полётный контроллер, уложите подготовленный провод, запустите пайку и проверьте результат.", hint: "Нажмите «Начать упражнение», когда будете готовы." },
  S01: { title: "Безопасность", text: "Плата обесточена, рабочее место подготовлено, паяльник находится на подставке.", hint: "Перед пайкой убедитесь, что питание платы отключено." },
  S02: { title: "Проверка подготовки", text: "Жало чистое и залужено. Площадка и провод подготовлены к соединению.", hint: "Паяльник и припой остаются частью теории; в практике вы управляете платой и проводом." },
  S03: { title: "Установка полётного контроллера", text: "Перетащите контроллер на четыре монтажные точки, чтобы зафиксировать плату перед пайкой.", hint: "Перетащите плату в центр монтажной зоны или используйте кнопку «Установить контроллер»." },
  S04: { title: "Подготовка площадки", text: "Площадка автоматически подготовлена к монтажу.", hint: "Переходите к позиционированию провода." },
  S05: { title: "Позиционирование", text: "Перетащите жёлтый видеопровод так, чтобы его оголённый конец попал на площадку VO.", hint: "VO — видеовыход. Перетащите провод, используйте стрелки или кнопку точной укладки." },
  S06: { title: "Готово к пайке", text: "Провод установлен. Прогрев, подача припоя и удаление жала выполнятся автоматически.", hint: "Нажмите «Припаять» и дождитесь завершения процесса." },
  S07: { title: "Автоматическая пайка", text: "Соединение прогрето, припой подаётся к стыку в нужном объёме.", hint: "Ничего нажимать не нужно — наблюдайте за параметрами." },
  S08: { title: "Формирование соединения", text: "Подача припоя завершена, соединение формируется.", hint: "Дождитесь автоматического удаления жала." },
  S09: { title: "Завершение нагрева", text: "Нагрев прекращён. Провод остаётся неподвижным.", hint: "Дождитесь начала остывания." },
  S10: { title: "Остывание", text: "Соединение остывает и затвердевает без перемещения провода.", hint: "Дождитесь завершения остывания." },
  S11: { title: "Осмотр соединения", text: "Проверьте покрытие, объём припоя и отсутствие перемычки с двух ракурсов.", hint: "Откройте камеры «Сверху» и «Сбоку», затем нажмите «Оценить результат»." },
  S12: { title: "Результат", text: "Изучите оценку, обнаруженные дефекты и рекомендацию.", hint: "Начните новую попытку, чтобы закрепить навык." },
};

const VISIBLE_STAGE: Record<LessonStep, number> = {
  S00: 1,
  S01: 2,
  S02: 3,
  S03: 4,
  S04: 4,
  S05: 5,
  S06: 6,
  S07: 6,
  S08: 6,
  S09: 6,
  S10: 6,
  S11: 7,
  S12: 8,
};

const FAILURE_TEXT: Record<CompletionFailure, string> = {
  SAFETY: "Не подтверждена безопасность рабочего места",
  BOARD_NOT_FIXED: "Плата не была зафиксирована",
  PAD_NOT_TINNED: "Площадка не была подготовлена",
  WIRE_POSITION: "Провод расположен вне допустимой зоны",
  INSUFFICIENT_WETTING: "Недостаточное смачивание соединения",
  INSUFFICIENT_COVERAGE: "Неполное покрытие соединения",
  VOLUME_OUT_OF_RANGE: "Объём припоя вне допустимого диапазона",
  BRIDGE: "Обнаружена перемычка между контактами",
  BOARD_OVERHEAT: "Превышена допустимая экспозиция нагрева",
  PAD_DAMAGE: "Контактная площадка повреждена",
  INSULATION_DAMAGE: "Повреждена изоляция провода",
  DISTURBED_JOINT: "Провод смещён до затвердевания",
  NOT_SOLID: "Соединение не затвердело",
  INSPECTION_INCOMPLETE: "Осмотр соединения не завершён",
};

const DEFECT_TEXT: Partial<Record<DefectCode, string>> = {
  "HEAT-NOT-READY": "Припой подан до достаточного прогрева",
  "TIP-ONLY-SOLDER": "Припой подан только на жало",
  "JOINT-LITTLE": "Недостаточно припоя",
  "JOINT-EXCESS": "Избыток припоя",
  "JOINT-BRIDGE": "Перемычка с соседней площадкой",
  "COOLING-MOVE": "Смещение во время остывания",
  "PARTIAL-CONTACT": "Жало прогревало только одну часть",
};

export function StackSelector() {
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const selectStack = useLessonStore((state) => state.selectStack);
  const selected = getFlightStack(selectedStackId);

  return (
    <section className="stack-selector" aria-labelledby="stack-selector-title">
      <div className="stack-selector-heading">
        <div>
          <span className="mono-label">ОБОРУДОВАНИЕ</span>
          <h2 id="stack-selector-title">Выберите стек полётного контроллера</h2>
        </div>
        <span className="stack-format"><Layers3 size={15} /> FC + ESC · 30.5 × 30.5</span>
      </div>
      <div className="stack-options" role="group" aria-label="Модель стека">
        {FLIGHT_STACKS.map((stack) => (
          <button
            type="button"
            key={stack.id}
            className={selectedStackId === stack.id ? "stack-option active" : "stack-option"}
            onClick={() => selectStack(stack.id as StackId)}
            aria-pressed={selectedStackId === stack.id}
          >
            <span className="stack-brand">{stack.brand}</span>
            <strong>{stack.model}</strong>
            <span className="stack-esc">{stack.escName}</span>
            <span className="stack-rating">{stack.current} · {stack.voltage}</span>
          </button>
        ))}
      </div>
      <div className="selected-stack-specs" aria-live="polite">
        <span><small>FC</small>{selected.fcName} · {selected.mcu}</span>
        <span><small>Гироскоп</small>{selected.gyro}</span>
        <span><small>Blackbox</small>{selected.blackbox}</span>
        <a href={selected.sourceUrl} target="_blank" rel="noreferrer">Официальная схема</a>
      </div>
    </section>
  );
}

export function StepPanel() {
  const lesson = useLessonStore((state) => state.lesson);
  const simulation = useLessonStore((state) => state.simulation);
  const solderingStarted = useLessonStore((state) => state.solderingStarted);
  const hintVisible = useLessonStore((state) => state.hintVisible);
  const dispatch = useLessonStore((state) => state.dispatch);
  const fixBoard = useLessonStore((state) => state.fixBoard);
  const solderJoint = useLessonStore((state) => state.solderJoint);
  const toggleHint = useLessonStore((state) => state.toggleHint);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const stack = getFlightStack(selectedStackId);
  const baseContent = STEP_CONTENT[lesson.step];
  const content = lesson.step === "S05"
    ? {
        ...baseContent,
        text: `Определите видеовыход контроллера ${stack.fcName} и сами выберите его площадку в 3D или в списке. Затем уложите жёлтый провод.`,
        hint: `${stack.videoPad.label} — видеовыход на этом контроллере. Он передаёт изображение с OSD на VTX. Сверяйте назначение и маркировку контакта.`,
      }
    : lesson.step === "S03"
      ? { ...baseContent, text: `Перетащите стек ${stack.brand} ${stack.model} на четыре монтажные точки. FC расположен над ESC.` }
      : baseContent;
  const stageNumber = VISIBLE_STAGE[lesson.step];

  const primaryAction = () => {
    switch (lesson.step) {
      case "S00": dispatch({ type: "START" }); break;
      case "S01": dispatch({ type: "CONFIRM_SAFETY" }); break;
      case "S02": dispatch({ type: "CONFIRM_PREPARATION" }); break;
      case "S03": fixBoard(); break;
      case "S06": solderJoint(); break;
      case "S11": dispatch({ type: "COMPLETE_INSPECTION" }); break;
      default: break;
    }
  };
  const actionLabels: Partial<Record<LessonStep, string>> = {
    S00: "Начать упражнение",
    S01: "Рабочее место безопасно",
    S02: "Подготовка подтверждена",
    S03: "Установить контроллер",
    S06: "Припаять",
    S11: "Оценить результат",
  };
  const actionLabel = actionLabels[lesson.step];

  return (
    <section className="panel step-panel" aria-labelledby="step-title">
      <div className="panel-heading">
        <span className="mono-label">ЭТАП {stageNumber} / 8</span>
        <span className="phase-label">{lesson.phase}</span>
      </div>
      <div className="progress-track" aria-label={`Прогресс ${stageNumber} из 8`}>
        <span style={{ width: `${(stageNumber / 8) * 100}%` }} />
      </div>
      <h2 id="step-title">{content.title}</h2>
      <p className="step-description">{content.text}</p>

      {actionLabel && (
        <button type="button" className="primary-action" onClick={primaryAction}>
          {lesson.step === "S01" ? <ShieldCheck size={18} /> : lesson.step === "S11" ? <Scan size={18} /> : lesson.step === "S06" ? <Flame size={18} /> : <Crosshair size={18} />}
          {actionLabel}
        </button>
      )}

      {solderingStarted && ["S06", "S07", "S08", "S09", "S10"].includes(lesson.step) && (
        <div className="metrics-grid" aria-label="Параметры автоматической пайки">
          <Metric label="Нагрев" value={Math.round(simulation.thermalState * 100)} unit="усл." />
          <Metric label="Припой" value={Math.round(simulation.solderVolume * 100)} unit="усл." />
          <Metric label="Смачивание" value={Math.round(simulation.wetting * 100)} unit="%" />
        </div>
      )}

      {lesson.mode !== "Assessment" && lesson.step !== "S12" && (
        <button type="button" className="hint-button" onClick={toggleHint} aria-expanded={hintVisible}>
          <Lightbulb size={17} />
          {hintVisible ? "Скрыть подсказку" : "Показать подсказку"}
          <kbd>H</kbd>
        </button>
      )}
      {hintVisible && lesson.mode !== "Assessment" && (
        <p className="hint-text" role="status">{content.hint}</p>
      )}
    </section>
  );
}

function Metric({ label, value, unit }: { label: string; value: number; unit: string }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value}<small>{unit}</small></strong>
    </div>
  );
}

export function ToolPanel() {
  const lessonStep = useLessonStore((state) => state.lesson.step);
  const boardPosition = useLessonStore((state) => state.boardPosition);
  const wirePosition = useLessonStore((state) => state.wirePosition);
  const wirePadFeedback = useLessonStore((state) => state.wirePadFeedback);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const fixBoard = useLessonStore((state) => state.fixBoard);
  const attemptWirePad = useLessonStore((state) => state.attemptWirePad);
  const stack = getFlightStack(selectedStackId);
  const padTargets = getFcConnectionTargets(stack);
  const boardActive = lessonStep === "S03";
  const positioningActive = lessonStep === "S05";

  if (boardActive) {
    return (
      <section className="panel tool-panel" aria-labelledby="tool-title">
        <div className="panel-heading">
          <h2 id="tool-title">Стек {stack.brand}</h2>
          <span className="mono-label">МОНТАЖ</span>
        </div>
        <div className="tool-controls">
          <div className="position-readout">
            <span>Точность установки</span>
            <strong>{Math.round(getBoardPositionAccuracy(boardPosition) * 100)}%</strong>
            <small>Совместите отверстия FC и ESC с четырьмя монтажными точками</small>
          </div>
          <p className="control-note">Вверху — {stack.fcName}, внизу — {stack.escName}. Платы соединены 8-pin жгутом.</p>
          <button type="button" className="contact-button" onClick={fixBoard}>
            <Crosshair size={18} /> Установить стек
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel tool-panel" aria-labelledby="tool-title">
      <div className="panel-heading">
        <h2 id="tool-title">Видеопровод → выбор площадки</h2>
        <span className="mono-label">РУЧНОЕ ПОДКЛЮЧЕНИЕ</span>
      </div>
      <div className="tool-controls">
        <div className="position-readout">
          <span>Точность положения</span>
          <strong>{Math.round(getWirePositionAccuracy(wirePosition, stack.videoPad) * 100)}%</strong>
          <small>{positioningActive ? "Выберите контакт по назначению или перетащите провод" : "Подключение доступно на этапе укладки"}</small>
        </div>
        <p className="control-note">Жёлтый провод передаёт видео с OSD на VTX. Автоматической укладки на правильный контакт больше нет.</p>
        <label className="lesson-pad-picker">
          <span><Cable size={16} /> Площадка видеовыхода</span>
          <select
            aria-label="Площадка для видеопровода"
            value=""
            onChange={(event) => {
              const target = padTargets.find((item) => droneTargetKey(item) === event.target.value);
              if (target) attemptWirePad(target);
            }}
            disabled={!positioningActive}
          >
            <option value="">Выберите самостоятельно</option>
            {padTargets.map((target) => <option key={droneTargetKey(target)} value={droneTargetKey(target)}>{getDroneTargetLabel(target)}</option>)}
          </select>
        </label>
        {wirePadFeedback && <p className="lesson-pad-feedback" role="status">{wirePadFeedback}</p>}
      </div>
    </section>
  );
}

export function ResultPanel() {
  const score = useLessonStore((state) => state.score);
  const lesson = useLessonStore((state) => state.lesson);
  const restart = useLessonStore((state) => state.restart);
  if (!score) return null;

  return (
    <section className="panel result-panel" aria-labelledby="result-title" aria-live="polite">
      <div className={score.passed ? "result-status passed" : "result-status failed"}>
        {score.passed ? <CircleCheck size={22} /> : <TriangleAlert size={22} />}
        {score.passed ? "Зачтено" : score.status === "attempt-ended" ? "Попытка завершена" : "Требуется доработка"}
      </div>
      <div className="score-layout">
        <div className="score-ring"><strong>{score.totalScore}</strong><span>/ 100</span></div>
        <div>
          <h2 id="result-title">Результат соединения</h2>
          <p>Балл — игровая обратная связь, а не сертификация практического навыка.</p>
        </div>
      </div>
      <div className="score-breakdown">
        <span>Подготовка <strong>{score.preparationScore}</strong></span>
        <span>Процесс <strong>{score.processScore}</strong></span>
        <span>Соединение <strong>{score.jointScore}</strong></span>
        <span>Осмотр <strong>{score.inspectionScore}</strong></span>
      </div>
      {score.failures.length > 0 && (
        <div className="failure-list">
          <h3>Что нужно исправить</h3>
          <ul>{score.failures.map((failure) => <li key={failure}>{FAILURE_TEXT[failure]}</li>)}</ul>
        </div>
      )}
      {lesson.defects.length > 0 && (
        <div className="defect-tags" aria-label="Зарегистрированные ошибки">
          {lesson.defects.map((defect) => <span key={defect}>{DEFECT_TEXT[defect] ?? defect}</span>)}
        </div>
      )}
      <button type="button" className="primary-action" onClick={restart}>
        <RotateCcw size={18} /> Новая попытка
      </button>
    </section>
  );
}
