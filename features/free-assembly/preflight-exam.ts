import {
  FRAME_PART_IDS,
  MOTOR_PART_IDS,
  areMotorsSecured,
  arePropellersSecured,
  isFrameClosed,
  type FreeAssemblyState,
} from "./free-assembly.ts";

export const PREFLIGHT_EXAM_STAGES = ["workshop", "site", "takeoff", "storage"] as const;
export type PreflightExamStageId = (typeof PREFLIGHT_EXAM_STAGES)[number];

export const PREFLIGHT_EXAM_STAGE_LABELS: Record<PreflightExamStageId, string> = {
  workshop: "Мастерская",
  site: "Площадка",
  takeoff: "Взлёт",
  storage: "После полёта",
};

export interface PreflightExamStep {
  id: string;
  stage: PreflightExamStageId;
  title: string;
  description: string;
  trainingHint: string;
  examFailure: string;
  isSatisfied: (state: FreeAssemblyState) => boolean;
}

export const PREFLIGHT_EXAM_STEPS: readonly PreflightExamStep[] = [
  {
    id: "frame",
    stage: "workshop",
    title: "Рама и крепёж",
    description: "Все элементы рамы установлены, верхняя пластина закреплена.",
    trainingHint: "Соберите раму полностью и закрепите верхнюю пластину винтами.",
    examFailure: "Рама не готова.",
    isSatisfied: (state) => FRAME_PART_IDS.every((id) => state.parts[id].installed) && isFrameClosed(state),
  },
  {
    id: "motors",
    stage: "workshop",
    title: "Моторы и винты крепления",
    description: "Четыре мотора закреплены, длина винтов не задевает обмотки.",
    trainingHint: "Закрепите все моторы винтами подходящей длины и нанесите фиксатор резьбы.",
    examFailure: "Моторы не готовы.",
    isSatisfied: (state) => areMotorsSecured(state),
  },
  {
    id: "antenna",
    stage: "workshop",
    title: "Антенна видеопередатчика",
    description: "Антенна прикручена к VTX до подачи питания.",
    trainingHint: "Прикрутите антенну к видеопередатчику: без неё включать VTX нельзя.",
    examFailure: "Антенна VTX не готова.",
    isSatisfied: (state) => state.parts.vtx.installed && Boolean(state.parts.vtx.antennaInstalled),
  },
  {
    id: "power",
    stage: "workshop",
    title: "Проверка питания",
    description: "Полярность и КЗ проверены, пробное включение выполнено, АКБ отключена, ограничитель снят.",
    trainingHint: "Прозвоните полярность и КЗ, выполните пробное включение через ограничитель, затем отключите АКБ и снимите ограничитель.",
    examFailure: "Проверка питания не завершена.",
    isSatisfied: (state) => state.polarityChecked && state.continuityChecked && state.powerTested && !state.poweredOn && !state.limiterFitted,
  },
  {
    id: "battery",
    stage: "site",
    title: "Аккумулятор и ремень",
    description: "АКБ установлена, ремень затянут, балансировочный разъём заправлен.",
    trainingHint: "Установите аккумулятор, затяните ремень и заправьте балансировочный разъём под него.",
    examFailure: "Аккумулятор не закреплён.",
    isSatisfied: (state) => state.parts.battery.installed && Boolean(state.parts.battery.fastenersInstalled) && Boolean(state.parts.battery.balanceLeadTucked),
  },
  {
    id: "control",
    stage: "site",
    title: "Управление и failsafe",
    description: "Отклик стиков, видеоканал и failsafe проверены.",
    trainingHint: "Подтвердите пункт «Управление и FPV» в предполётном чек-листе после проверки отклика и failsafe.",
    examFailure: "Управление и failsafe не подтверждены.",
    isSatisfied: (state) => state.flightChecks.control,
  },
  {
    id: "area",
    stage: "site",
    title: "Зона запуска",
    description: "Люди и препятствия удалены, место запуска свободно.",
    trainingHint: "Подтвердите пункт «Зона запуска» в предполётном чек-листе.",
    examFailure: "Зона запуска не подтверждена.",
    isSatisfied: (state) => state.flightChecks.area,
  },
  {
    id: "propellers",
    stage: "takeoff",
    title: "Винты и направление моторов",
    description: "Все винты установлены по диагонали CW/CCW, гайки затянуты, направление каждого мотора подтверждено.",
    trainingHint: "Установите винты по диагонали, затяните гайки и подтвердите направление каждого мотора после проверки без винтов.",
    examFailure: "Винты или направление моторов не готовы.",
    isSatisfied: (state) => arePropellersSecured(state) && MOTOR_PART_IDS.every((id) => state.motorDirectionChecks[id]),
  },
  {
    id: "storage",
    stage: "storage",
    title: "Аккумулятор отключён",
    description: "После полёта АКБ отключена, оборудование выключено.",
    trainingHint: "После пробного включения и полёта отключите АКБ, проверьте её температуру и переведите в режим хранения 3,7–3,8 В/секцию.",
    examFailure: "Аккумулятор не отключён или проверка питания не завершена.",
    isSatisfied: (state) => state.powerTested && !state.poweredOn,
  },
];

export interface PreflightExamResult {
  total: number;
  checked: number;
  passed: number;
  failed: number;
  pending: number;
  complete: boolean;
  results: Array<{ step: PreflightExamStep; passed: boolean }>;
}

export function evaluatePreflightExam(state: FreeAssemblyState, checkedIds: readonly string[]): PreflightExamResult {
  const checked = new Set(checkedIds);
  const results = PREFLIGHT_EXAM_STEPS.filter((step) => checked.has(step.id)).map((step) => ({
    step,
    passed: step.isSatisfied(state),
  }));
  const passed = results.filter((result) => result.passed).length;
  const failed = results.length - passed;
  return {
    total: PREFLIGHT_EXAM_STEPS.length,
    checked: results.length,
    passed,
    failed,
    pending: PREFLIGHT_EXAM_STEPS.length - results.length,
    complete: results.length === PREFLIGHT_EXAM_STEPS.length,
    results,
  };
}
