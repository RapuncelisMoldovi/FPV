import { getFlightStack, type StackId } from "./flight-stacks";

export type BoardComponentId =
  | "mcu"
  | "gyro"
  | "osd"
  | "blackbox"
  | "usb"
  | "regulator"
  | "connectors"
  | "pads"
  | "esc"
  | "mosfets"
  | "power-input";

export interface BoardComponentInfo {
  id: BoardComponentId;
  label: string;
  category: string;
  description: string;
}

export function getBoardComponents(stackId: StackId): BoardComponentInfo[] {
  const stack = getFlightStack(stackId);
  return [
    {
      id: "mcu",
      label: `Процессор ${stack.mcu}`,
      category: "FC · УПРАВЛЕНИЕ",
      description: `Выполняет прошивку полётного контроллера: обрабатывает данные датчиков, рассчитывает управление и формирует команды для ESC. В этом стеке установлен ${stack.mcu}.`,
    },
    {
      id: "gyro",
      label: `Гироскоп ${stack.gyro}`,
      category: "FC · ДАТЧИК",
      description: `Измеряет угловые скорости и помогает контроллеру определять вращение дрона. Здесь используется ${stack.gyro}; вибрации рамы могут ухудшать его показания.`,
    },
    {
      id: "osd",
      label: "OSD AT7456",
      category: "FC · ВИДЕО",
      description: "Формирует текстовую телеметрию поверх аналогового видеосигнала: напряжение, ток, режим полёта и другие данные. Цифровым видеосистемам отдельный OSD-чип обычно не требуется.",
    },
    {
      id: "blackbox",
      label: stack.blackbox === "microSD" ? "Память Blackbox · microSD" : `Память Blackbox · ${stack.blackbox}`,
      category: "FC · ДИАГНОСТИКА",
      description: stack.blackbox === "microSD"
        ? "Сохраняет логи Blackbox на карту microSD. По ним анализируют работу PID, фильтров, моторов и источники вибраций."
        : `Встроенная Flash-память ${stack.blackbox} хранит логи Blackbox для анализа настроек, вибраций и работы контура управления.`,
    },
    {
      id: "usb",
      label: "Разъём USB-C",
      category: "FC · НАСТРОЙКА",
      description: "Подключает контроллер к конфигуратору для настройки и обновления прошивки. Перед подключением USB снимите пропеллеры и соблюдайте порядок подачи силового питания.",
    },
    {
      id: "regulator",
      label: "Стабилизаторы и BEC",
      category: "FC · ПИТАНИЕ",
      description: "Преобразуют напряжение аккумулятора в уровни, необходимые электронике: например, 5 В для периферии и 9 В для видеооборудования. Конкретные выходы зависят от модели.",
    },
    {
      id: "connectors",
      label: "Разъёмы и жгут FC–ESC",
      category: "СТЕК · СОЕДИНЕНИЯ",
      description: "Передают питание, команды моторам, UART и другие сигналы без отдельной пайки каждого провода. Перед установкой сверьте распиновку и полностью посадите разъём.",
    },
    {
      id: "pads",
      label: `Площадки · ${stack.videoPad.label}`,
      category: "FC · ПАЙКА",
      description: `Контактные площадки соединяют провода с цепями контроллера. В упражнении видеопровод укладывается на ${stack.videoPad.label}; перед пайкой обязательно сверяйте шелкографию и схему.`,
    },
    {
      id: "esc",
      label: stack.escName,
      category: "ESC · СИЛОВАЯ ЧАСТЬ",
      description: "Нижняя плата 4-in-1 содержит четыре регулятора оборотов. По командам FC она коммутирует обмотки каждого мотора и управляет его вращением.",
    },
    {
      id: "mosfets",
      label: "Силовые MOSFET",
      category: "ESC · КОММУТАЦИЯ",
      description: "Быстро переключают ток в обмотках моторов. Они выделяют тепло, поэтому важны качественная пайка, исправные провода и достаточный воздушный поток.",
    },
    {
      id: "power-input",
      label: "Силовой вход BAT+ / BAT−",
      category: "ESC · АККУМУЛЯТОР",
      description: "Красный провод подключается к BAT+, чёрный — к BAT−. Ошибка полярности может разрушить стек; перед первым включением проверьте соединения и используйте защиту от короткого замыкания.",
    },
  ];
}

export function getBoardComponent(id: BoardComponentId, stackId: StackId) {
  return getBoardComponents(stackId).find((component) => component.id === id)!;
}
