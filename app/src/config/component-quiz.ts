import { getFlightStack, type StackId } from "./flight-stacks";

export interface ComponentQuizQuestion {
  id: "gyro" | "esc" | "video-pad";
  prompt: string;
  options: string[];
  answer: string;
  explanation: string;
}

export function getComponentQuiz(stackId: StackId): ComponentQuizQuestion[] {
  const stack = getFlightStack(stackId);
  return [
    {
      id: "gyro",
      prompt: "Какой компонент измеряет вращение дрона по трём осям?",
      options: ["OSD-чип", "Гироскоп", "MOSFET"],
      answer: "Гироскоп",
      explanation: `${stack.gyro} измеряет угловые скорости. Контроллер использует эти данные, чтобы стабилизировать дрон и выполнять команды пилота.`,
    },
    {
      id: "esc",
      prompt: "Какова основная задача платы ESC 4-in-1?",
      options: ["Сохраняет логи Blackbox", "Добавляет текст поверх видео", "Управляет четырьмя моторами"],
      answer: "Управляет четырьмя моторами",
      explanation: `${stack.escName} содержит четыре силовых регулятора. По командам FC они коммутируют обмотки моторов и изменяют их обороты.`,
    },
    {
      id: "video-pad",
      prompt: `На какую площадку укладывается видеопровод на ${stack.fcName}?`,
      options: ["GND", stack.videoPad.label, "5V"],
      answer: stack.videoPad.label,
      explanation: `${stack.videoPad.label} — целевой видеоконтакт в этом упражнении. GND является общим проводом, а 5V — питанием, поэтому маркировку важно проверять перед пайкой.`,
    },
  ];
}
