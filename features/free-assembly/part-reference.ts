import { isFrameArmId, isMotorPartId, isPropellerPartId, type DronePartId } from "./free-assembly.ts";

/** Short reference for a part card: what the part is for and how it is usually mounted wrong. */
export interface PartReference {
  purpose: string;
  typicalMistake: string;
}

const ARM_REFERENCE: PartReference = {
  purpose: "Держит мотор на нужном расстоянии от центра рамы и принимает его тягу.",
  typicalMistake: "Луч ставят площадкой мотора к центру рамы или забывают затянуть его винты до установки мотора.",
};

const MOTOR_REFERENCE: PartReference = {
  purpose: "Создаёт тягу; три фазных провода идут к своим площадкам ESC.",
  typicalMistake: "Берут слишком длинные винты, которые упираются в обмотку, или не наносят фиксатор резьбы.",
};

const PROPELLER_REFERENCE: PartReference = {
  purpose: "Превращает вращение мотора в тягу; направление лопастей должно совпадать с вращением мотора.",
  typicalMistake: "Ставят пропеллер на мотор с противоположным вращением или до пробного включения.",
};

const PART_REFERENCES: Partial<Record<DronePartId, PartReference>> = {
  "frame.bottom": {
    purpose: "Основание рамы: на нём держатся лучи, стойки и стек.",
    typicalMistake: "Начинают ставить электронику до того, как закреплены лучи.",
  },
  "frame.standoffs": {
    purpose: "Задают высоту между пластинами и держат верхнюю пластину.",
    typicalMistake: "Ставят боковины и камеру раньше стоек, хотя те крепятся на них.",
  },
  "frame.sides": {
    purpose: "Держат FPV-камеру под нужным углом и защищают её спереди.",
    typicalMistake: "Пытаются поставить камеру до боковин, когда её не на что закрепить.",
  },
  "frame.top": {
    purpose: "Закрывает раму и служит площадкой для аккумулятора.",
    typicalMistake: "Закрывают раму до того, как припаяны и уложены все провода.",
  },
  "stack.hardware": {
    purpose: "Демпферы гасят вибрацию, изолирующие стойки не дают платам касаться карбона.",
    typicalMistake: "Ставят плату ESC прямо на раму, без демпферов.",
  },
  "stack.esc": {
    purpose: "Четыре регулятора оборотов в одной плате; на неё приходит питание от аккумулятора.",
    typicalMistake: "Паяют силовые провода с переполюсовкой или без термоусадки на XT60.",
  },
  "stack.fc": {
    purpose: "Полётный контроллер: гироскоп, процессор и площадки для периферии.",
    typicalMistake: "Ставят плату стрелкой назад или паяют до установки крепежа стека.",
  },
  camera: {
    purpose: "Снимает изображение для пилота и передаёт его на видеопередатчик.",
    typicalMistake: "Путают видеосигнал и питание камеры на площадках FC.",
  },
  vtx: {
    purpose: "Передаёт видео на очки пилота.",
    typicalMistake: "Подают питание без прикрученной антенны: передатчик перегревается и сгорает.",
  },
  receiver: {
    purpose: "Принимает команды с пульта и передаёт их полётному контроллеру.",
    typicalMistake: "Паяют TX приёмника на TX контроллера: линии нужно перекрещивать.",
  },
  capacitor: {
    purpose: "Гасит всплески напряжения в силовой цепи, защищая ESC и электронику.",
    typicalMistake: "Оставляют выводы без изоляции, и они замыкают на раму.",
  },
  battery: {
    purpose: "Питает весь дрон; подключается только после проверок.",
    typicalMistake: "Не затягивают ремень или оставляют балансировочный разъём свисать в зону винтов.",
  },
};

export function getPartReference(id: DronePartId): PartReference {
  if (isFrameArmId(id)) return ARM_REFERENCE;
  if (isMotorPartId(id)) return MOTOR_REFERENCE;
  if (isPropellerPartId(id)) return PROPELLER_REFERENCE;
  return PART_REFERENCES[id] ?? { purpose: "", typicalMistake: "" };
}
