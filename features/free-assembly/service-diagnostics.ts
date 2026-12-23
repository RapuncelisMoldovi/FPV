import {
  DRONE_PART_LABELS,
  MOTOR_PART_IDS,
  MOTOR_SPIN,
  SPIN_LABELS,
  getMissingDroneParts,
  getMissingDroneWires,
  getMissingRoutedWires,
  getMotorSpin,
  getPowerFault,
  getWrongMotorDirectionReason,
  isDroneFlightReady,
  readProbeContinuity,
  type FreeAssemblyState,
  type MotorPartId,
} from "./free-assembly.js";

export interface ServiceTest {
  id: string;
  label: string;
  result: string;
}

export interface ServiceDiagnosis {
  id: string;
  label: string;
  feedback: string;
  correct?: boolean;
}

export interface ServiceCase {
  id: string;
  title: string;
  context: string;
  ticket: string;
  safety: string;
  tests: readonly ServiceTest[];
  diagnoses: readonly ServiceDiagnosis[];
  resolution: string;
  source?: "manual" | "build";
}

export interface BuildDiagnosticSummary {
  title: string;
  summary: string;
  issues: string[];
  case: ServiceCase | null;
}

export function getBuildDiagnosticSummary(state: FreeAssemblyState, context: string): BuildDiagnosticSummary {
  const issues: string[] = [];
  const fault = getPowerFault(state);
  if (fault === "short") issues.push("Короткое замыкание: контакты XT60 не изолированы.");
  if (fault === "reversed") issues.push("Переполюсовка: провода XT60 перепутаны.");

  const wrongMotors = MOTOR_PART_IDS.filter((id) => state.motorDirectionChecks[id] && getWrongMotorDirectionReason(state, id) !== null);
  for (const id of wrongMotors) {
    const actual = getMotorSpin(state, id);
    const expected = MOTOR_SPIN[id];
    issues.push(`${DRONE_PART_LABELS[id]} вращается ${SPIN_LABELS[actual].toLowerCase()}, а по схеме должен ${SPIN_LABELS[expected].toLowerCase()}.`);
  }

  const missingParts = getMissingDroneParts(state);
  if (missingParts.length > 0) issues.push(`Не установлено деталей: ${missingParts.length}.`);
  const missingWires = getMissingDroneWires(state);
  if (missingWires.length > 0) issues.push(`Не припаяно проводов: ${missingWires.length}.`);
  const missingRouting = getMissingRoutedWires(state);
  if (missingRouting.length > 0) issues.push(`Не уложено и не закреплено проводов: ${missingRouting.length}.`);

  const buildCase = createBuildServiceCase(state, context);
  if (buildCase) {
    return {
      title: "Текущая сборка",
      summary: `Обнаружена неисправность: ${buildCase.title.toLowerCase()}.`,
      issues,
      case: buildCase,
    };
  }
  if (isDroneFlightReady(state)) {
    return {
      title: "Текущая сборка",
      summary: "Сборка готова к предполётной подготовке, неисправностей не обнаружено.",
      issues: ["Сборка готова к предполётной подготовке."],
      case: null,
    };
  }
  return {
    title: "Текущая сборка",
    summary: issues.length > 0 ? `Сборка ещё не завершена: ${issues[0]}` : "Неисправностей не обнаружено.",
    issues,
    case: null,
  };
}

export function createBuildServiceCase(state: FreeAssemblyState, context: string): ServiceCase | null {
  const fault = getPowerFault(state);
  if (fault === "short") return createShortCase(state, context);
  if (fault === "reversed") return createReversedCase(state, context);
  const wrongMotor = MOTOR_PART_IDS.find((id) => state.motorDirectionChecks[id] && getWrongMotorDirectionReason(state, id) !== null);
  if (wrongMotor) return createMotorDirectionCase(state, wrongMotor, context);
  return null;
}

function createShortCase(state: FreeAssemblyState, context: string): ServiceCase {
  const beep = readProbeContinuity(state, "xt60.positive", "xt60.negative") === true;
  return {
    id: "build-short",
    title: "Текущая сборка: короткое замыкание",
    context: `Текущая сборка · ${context}`,
    ticket: "При подключении аккумулятора через ограничитель тока лампа вспыхивает сразу. Питание подавать нельзя.",
    safety: "Не подключайте аккумулятор напрямую. Сначала проверьте цепь прозвонкой на обесточенном дроне.",
    source: "build",
    tests: [
      {
        id: "continuity",
        label: "Прозвонить XT60 «+» и «−»",
        result: beep
          ? "Мультиметр пищит между плюсом и минусом разъёма."
          : "Мультиметр молчит между плюсом и минусом разъёма.",
      },
      {
        id: "xt60",
        label: "Осмотреть контакты XT60",
        result: state.xt60.insulated
          ? "Контакты закрыты термоусадкой, перемычки не видно."
          : "Контакты XT60 не закрыты термоусадкой: оголённые площадки касаются друг друга.",
      },
      {
        id: "esc-pads",
        label: "Осмотреть силовые площадки ESC",
        result: "На площадках BAT+ и BAT− ESC перемычки припоя не видно.",
      },
      {
        id: "capacitor",
        label: "Отключить конденсатор и повторить прозвонку",
        result: "После отключения конденсатора короткое замыкание осталось.",
      },
    ],
    diagnoses: [
      {
        id: "xt60-short",
        label: "Оголённые контакты XT60 замкнуты",
        feedback: "Прозвонка пищит, а контакты XT60 не изолированы: оголённые площадки касаются друг друга. Ограничитель сработал правильно.",
        correct: true,
      },
      {
        id: "esc-short",
        label: "Короткое замыкание на площадках ESC",
        feedback: "На площадках BAT+ и BAT− ESC перемычки не видно. Замыкание находится в разъёме XT60.",
      },
      {
        id: "capacitor-fault",
        label: "Пробой конденсатора",
        feedback: "После отключения конденсатора замыкание осталось, значит дело не в нём.",
      },
      {
        id: "limiter-fault",
        label: "Неисправен ограничитель тока",
        feedback: "Прозвонка подтверждает замыкание. Ограничитель отработал так, как должен.",
      },
    ],
    resolution: "Отключите аккумулятор, наденьте термоусадку на контакты XT60 и снова проверьте отсутствие замыкания. Первое включение — только через ограничитель тока.",
  };
}

function createReversedCase(state: FreeAssemblyState, context: string): ServiceCase {
  const plusToPlus = readProbeContinuity(state, "xt60.positive", "esc.positive") === true;
  const plusToMinus = readProbeContinuity(state, "xt60.positive", "esc.negative") === true;
  const shorted = readProbeContinuity(state, "xt60.positive", "xt60.negative") === true;
  return {
    id: "build-reversed",
    title: "Текущая сборка: переполюсовка XT60",
    context: `Текущая сборка · ${context}`,
    ticket: "После подключения аккумулятора через ограничитель тока плата не запускается, а прозвонка показывает обратную полярность.",
    safety: "Не подавайте питание напрямую. Переполюсовка разрушает ESC и периферию.",
    source: "build",
    tests: [
      {
        id: "plus-to-plus",
        label: "Прозвонить «+» XT60 и «+» ESC",
        result: plusToPlus
          ? "Мультиметр пищит: плюс разъёма приходит на плюс платы."
          : "Мультиметр молчит: плюс разъёма не приходит на плюс платы.",
      },
      {
        id: "plus-to-minus",
        label: "Прозвонить «+» XT60 и «−» ESC",
        result: plusToMinus
          ? "Мультиметр пищит: плюс разъёма приходит на минус платы."
          : "Мультиметр молчит: плюс разъёма не приходит на минус платы.",
      },
      {
        id: "xt60-wires",
        label: "Осмотреть провода в XT60",
        result: "Красный провод припаян к контакту «−», чёрный — к «+».",
      },
      {
        id: "short-check",
        label: "Проверить отсутствие КЗ",
        result: shorted
          ? "Мультиметр пищит между плюсом и минусом XT60."
          : "Между плюсом и минусом XT60 замыкания нет.",
      },
    ],
    diagnoses: [
      {
        id: "xt60-swapped",
        label: "Провода XT60 перепутаны",
        feedback: "Плюс разъёма приходит на минус платы, а провода в XT60 припаяны наоборот. Это переполюсовка.",
        correct: true,
      },
      {
        id: "esc-short",
        label: "Короткое замыкание на площадках ESC",
        feedback: "Между плюсом и минусом XT60 замыкания нет. Проблема в полярности проводов.",
      },
      {
        id: "limiter-fault",
        label: "Неисправен ограничитель тока",
        feedback: "Ограничитель не меняет полярность. Прозвонка показывает переполюсовку.",
      },
      {
        id: "capacitor-fault",
        label: "Сгорел конденсатор",
        feedback: "Конденсатор не влияет на полярность проводов XT60.",
      },
    ],
    resolution: "Отключите аккумулятор, отпаяйте провода от XT60 и припаяйте красный к «+», чёрный — к «−». Проверьте полярность прозвонкой и подайте питание через ограничитель тока.",
  };
}

function createMotorDirectionCase(state: FreeAssemblyState, id: MotorPartId, context: string): ServiceCase {
  const actual = getMotorSpin(state, id);
  const expected = MOTOR_SPIN[id];
  const label = DRONE_PART_LABELS[id];
  return {
    id: "build-motor-direction",
    title: `Текущая сборка: ${label.toLowerCase()} вращается не в ту сторону`,
    context: `Текущая сборка · ${context}`,
    ticket: `При проверке без пропеллеров ${label.toLowerCase()} вращается ${SPIN_LABELS[actual].toLowerCase()}, а по схеме должен ${SPIN_LABELS[expected].toLowerCase()}.`,
    safety: "Проверяйте направление только без пропеллеров и через ограничитель тока.",
    source: "build",
    tests: [
      {
        id: "spin",
        label: "Проверить вращение без пропеллеров",
        result: `${label} вращается ${SPIN_LABELS[actual].toLowerCase()}, по схеме должен ${SPIN_LABELS[expected].toLowerCase()}.`,
      },
      {
        id: "esc",
        label: "Сверить настройки ESC",
        result: `В настройках ESC для ${label.toLowerCase()} указано направление ${SPIN_LABELS[actual].toLowerCase()}, а не ${SPIN_LABELS[expected].toLowerCase()}.`,
      },
      {
        id: "phases",
        label: "Прозвонить фазы мотора",
        result: "Все три фазы звонятся от ESC до мотора, обрыва нет.",
      },
      {
        id: "propellers",
        label: "Осмотреть пропеллеры",
        result: "Пропеллеры сняты, проверка вращения безопасна.",
      },
    ],
    diagnoses: [
      {
        id: "esc-direction",
        label: "Неверное направление в настройках ESC",
        feedback: `В настройках ESC для ${label.toLowerCase()} указано ${SPIN_LABELS[actual].toLowerCase()} вместо ${SPIN_LABELS[expected].toLowerCase()}.`,
        correct: true,
      },
      {
        id: "phase-swap",
        label: "Перепутаны две фазы мотора",
        feedback: "Фазы звонятся, но в модели направление задано настройкой ESC. Проверьте настройку или поменяйте две фазы после отключения питания.",
      },
      {
        id: "phase-open",
        label: "Обрыв фазы мотора",
        feedback: "Все три фазы звонятся, обрыва нет. Мотор вращается, но не в ту сторону.",
      },
      {
        id: "long-screws",
        label: "Слишком длинные винты крепления",
        feedback: "Длинные винты задевают обмотку и мешают вращению, но не меняют его направление.",
      },
    ],
    resolution: `Измените направление ${label.toLowerCase()} в настройках ESC или отключите аккумулятор и поменяйте местами два фазных провода. Повторите проверку без пропеллеров.`,
  };
}
