import { createDefaultFirmwareSetup, evaluateFirmware, type FirmwareSetup } from "./firmware.js";

export const BETAFLIGHT_TABS = ["ports", "receiver", "modes", "failsafe", "motors", "osd", "vtx", "cli", "firmware"] as const;
export type BetaflightTab = (typeof BETAFLIGHT_TABS)[number];

export const BETAFLIGHT_TAB_LABELS: Record<BetaflightTab, string> = {
  ports: "Порты",
  receiver: "Приёмник",
  modes: "Режимы",
  failsafe: "Failsafe",
  motors: "Моторы",
  osd: "OSD",
  vtx: "Видеопередатчик",
  cli: "CLI",
  firmware: "Прошивка",
};

export const BETAFLIGHT_TAB_DESCRIPTIONS: Record<BetaflightTab, string> = {
  ports: "Назначьте UART приёмнику и видеопередатчику. USB VCP не трогайте.",
  receiver: "Протокол, UART, карта каналов, Model Match и бинд-фраза.",
  modes: "ARM на тумблере AUX1 и режим Angle для первого полёта.",
  failsafe: "Что делает дрон при потере связи: Stage 2, задержка и процедура.",
  motors: "Протокол ESC, порядок моторов и Bidirectional DShot.",
  osd: "Какие данные телеметрии накладываются на аналоговое видео.",
  vtx: "Протокол управления, таблица каналов, мощность и Pit Mode.",
  cli: "Резервная копия `diff` и обязательное сохранение `save`.",
  firmware: "Резервная копия, точный таргет, DFU, прошивка и восстановление настроек.",
};

export const UART_IDS = ["UART1", "UART2", "UART3", "UART4", "UART5", "UART6"] as const;
export type UartId = (typeof UART_IDS)[number];

export const UART_FUNCTIONS = ["none", "serialRx", "vtxSmartAudio", "vtxTramp", "gps", "escTelemetry"] as const;
export type UartFunction = (typeof UART_FUNCTIONS)[number];

export const UART_FUNCTION_LABELS: Record<UartFunction, string> = {
  none: "Не используется",
  serialRx: "Serial RX · приёмник",
  vtxSmartAudio: "VTX SmartAudio",
  vtxTramp: "VTX IRC Tramp",
  gps: "GPS",
  escTelemetry: "ESC Telemetry",
};

export const RECEIVER_PROTOCOLS = ["crsf", "sbus", "ppm"] as const;
export type ReceiverProtocol = (typeof RECEIVER_PROTOCOLS)[number];
export const RECEIVER_PROTOCOL_LABELS: Record<ReceiverProtocol, string> = {
  crsf: "CRSF · ELRS / Crossfire",
  sbus: "SBUS",
  ppm: "PPM",
};

export const CHANNEL_MAPS = ["AETR", "TAER"] as const;
export type ChannelMap = (typeof CHANNEL_MAPS)[number];

export const ARM_AUX_OPTIONS = ["AUX1", "AUX2", "AUX3", "none"] as const;
export type ArmAux = (typeof ARM_AUX_OPTIONS)[number];
export const ANGLE_AUX_OPTIONS = ["AUX2", "AUX3", "none"] as const;
export type AngleAux = (typeof ANGLE_AUX_OPTIONS)[number];
export const ARM_RANGE_LABELS = { low: "Нижний диапазон", high: "Верхний диапазон" } as const;
export type ArmRange = keyof typeof ARM_RANGE_LABELS;

export const FAILSAFE_STAGES = ["drop", "land"] as const;
export type FailsafeStage = (typeof FAILSAFE_STAGES)[number];
export const FAILSAFE_STAGE_LABELS: Record<FailsafeStage, string> = {
  drop: "Stage 2 · Drop",
  land: "Stage 2 · Land",
};
export const FAILSAFE_DELAYS = [0.5, 1, 2] as const;
export const FAILSAFE_PROCEDURES = ["auto", "manual"] as const;
export type FailsafeProcedure = (typeof FAILSAFE_PROCEDURES)[number];
export const FAILSAFE_PROCEDURE_LABELS: Record<FailsafeProcedure, string> = {
  auto: "Auto · автоматически",
  manual: "Manual · вручную",
};

export const MOTOR_PROTOCOLS = ["dshot600", "dshot300", "oneshot125", "pwm"] as const;
export type MotorProtocol = (typeof MOTOR_PROTOCOLS)[number];
export const MOTOR_PROTOCOL_LABELS: Record<MotorProtocol, string> = {
  dshot600: "DShot600",
  dshot300: "DShot300",
  oneshot125: "OneShot125",
  pwm: "PWM",
};
export const MOTOR_ORDERS = ["standard", "reversed"] as const;
export type MotorOrder = (typeof MOTOR_ORDERS)[number];
export const MOTOR_ORDER_LABELS: Record<MotorOrder, string> = {
  standard: "Standard · 1-2-3-4",
  reversed: "Reversed · 4-3-2-1",
};
export const MOTOR_DIRECTIONS = ["propsIn", "propsOut"] as const;
export type MotorDirection = (typeof MOTOR_DIRECTIONS)[number];
export const MOTOR_DIRECTION_LABELS: Record<MotorDirection, string> = {
  propsIn: "Props In",
  propsOut: "Props Out",
};

export const OSD_ELEMENTS = [
  { id: "voltage", label: "Напряжение АКБ" },
  { id: "current", label: "Ток" },
  { id: "rssi", label: "RSSI" },
  { id: "lq", label: "LQ" },
  { id: "timer", label: "Таймер" },
  { id: "altitude", label: "Высота" },
  { id: "home", label: "Домой" },
  { id: "vtxChannel", label: "Канал VTX" },
] as const;
export type OsdElementId = (typeof OSD_ELEMENTS)[number]["id"];
export const REQUIRED_OSD_ELEMENTS: readonly OsdElementId[] = ["voltage", "current", "rssi", "lq", "timer"];

export const VTX_PROTOCOLS = ["smartAudio", "tramp", "none"] as const;
export type VtxProtocol = (typeof VTX_PROTOCOLS)[number];
export const VTX_PROTOCOL_LABELS: Record<VtxProtocol, string> = {
  smartAudio: "TBS SmartAudio",
  tramp: "IRC Tramp",
  none: "Не выбран",
};
export const VTX_BANDS = ["R", "F", "E", "B"] as const;
export type VtxBand = (typeof VTX_BANDS)[number];
export const VTX_POWERS = ["25", "100", "200", "400", "600"] as const;
export type VtxPower = (typeof VTX_POWERS)[number];

export const CLI_COMMANDS = ["help", "diff", "resource", "vtx", "bind_rx", "save"] as const;
export type CliCommand = (typeof CLI_COMMANDS)[number];

export interface BetaflightSetup {
  ports: Record<UartId, UartFunction>;
  receiver: {
    protocol: ReceiverProtocol;
    serialRxPort: UartId | "none";
    channelMap: ChannelMap;
    modelMatch: boolean;
    bindPhrase: string;
  };
  modes: {
    armAux: ArmAux;
    armRange: ArmRange;
    angleAux: AngleAux;
  };
  failsafe: {
    stage: FailsafeStage;
    delaySeconds: number;
    procedure: FailsafeProcedure;
  };
  motors: {
    protocol: MotorProtocol;
    order: MotorOrder;
    direction: MotorDirection;
    bidirectionalDshot: boolean;
  };
  osd: {
    elements: OsdElementId[];
    profile: "default" | "race" | "longRange";
  };
  vtx: {
    protocol: VtxProtocol;
    band: VtxBand;
    channel: number;
    power: VtxPower;
    pitMode: boolean;
    tableLoaded: boolean;
  };
  cli: {
    commands: CliCommand[];
    saved: boolean;
    diffStale?: boolean;
    outputs?: Partial<Record<CliCommand, string>>;
  };
  firmware: FirmwareSetup;
}

export function createDefaultBetaflightSetup(): BetaflightSetup {
  return {
    ports: { UART1: "none", UART2: "serialRx", UART3: "none", UART4: "none", UART5: "none", UART6: "none" },
    receiver: { protocol: "sbus", serialRxPort: "UART2", channelMap: "TAER", modelMatch: false, bindPhrase: "FPV-Lab" },
    modes: { armAux: "none", armRange: "low", angleAux: "none" },
    failsafe: { stage: "land", delaySeconds: 2, procedure: "manual" },
    motors: { protocol: "pwm", order: "reversed", direction: "propsIn", bidirectionalDshot: false },
    osd: { elements: ["voltage"], profile: "default" },
    vtx: { protocol: "none", band: "R", channel: 7, power: "25", pitMode: true, tableLoaded: false },
    cli: { commands: [], saved: false },
    firmware: createDefaultFirmwareSetup(),
  };
}

export interface BetaflightIssue {
  tab: BetaflightTab;
  code: string;
  severity: "error" | "warning";
  text: string;
  fix: string;
}

export interface BetaflightEvaluation {
  issues: BetaflightIssue[];
  tabStatus: Record<BetaflightTab, "ok" | "warning" | "error">;
  ready: boolean;
  completedTabs: number;
  totalTabs: number;
}

export function evaluateBetaflightSetup(setup: BetaflightSetup): BetaflightEvaluation {
  const issues: BetaflightIssue[] = [];
  const add = (tab: BetaflightTab, code: string, severity: BetaflightIssue["severity"], text: string, fix: string) => {
    issues.push({ tab, code, severity, text, fix });
  };

  const serialRxPorts = UART_IDS.filter((id) => setup.ports[id] === "serialRx");
  if (setup.receiver.serialRxPort === "none") {
    add("receiver", "serial-port-missing", "error", "Не выбран UART для приёмника.", "Выберите UART, к которому подключён RX.");
  } else if (setup.ports[setup.receiver.serialRxPort] !== "serialRx") {
    add("ports", "serial-port-function", "error", `UART ${setup.receiver.serialRxPort} не включён как Serial RX.`, "Назначьте этот UART как Serial RX в разделе «Порты».");
  }
  if (serialRxPorts.length > 1) {
    add("ports", "serial-port-multiple", "error", "Serial RX назначен на несколько UART.", "Оставьте Serial RX только на одном UART.");
  }
  if (serialRxPorts.length === 1 && setup.receiver.serialRxPort !== "none" && serialRxPorts[0] !== setup.receiver.serialRxPort) {
    add("ports", "serial-port-mismatch", "error", `Serial RX включён на ${serialRxPorts[0]}, а приёмник выбран на ${setup.receiver.serialRxPort}.`, "Совместите порт приёмника и назначение UART.");
  }

  if (setup.vtx.protocol === "none") {
    add("vtx", "vtx-protocol-missing", "error", "Протокол управления VTX не выбран.", "Выберите SmartAudio или IRC Tramp в разделе «Видеопередатчик».");
  } else if (setup.vtx.protocol === "smartAudio" && !UART_IDS.some((id) => setup.ports[id] === "vtxSmartAudio")) {
    add("ports", "vtx-port-missing", "error", "SmartAudio не назначен ни на один UART.", "Назначьте свободный UART как VTX SmartAudio.");
  } else if (setup.vtx.protocol === "tramp" && !UART_IDS.some((id) => setup.ports[id] === "vtxTramp")) {
    add("ports", "vtx-port-missing", "error", "IRC Tramp не назначен ни на один UART.", "Назначьте свободный UART как VTX IRC Tramp.");
  }

  if (setup.receiver.protocol !== "crsf") {
    add("receiver", "receiver-protocol", "error", "Для ELRS нужен протокол CRSF.", "Выберите CRSF в разделе «Приёмник».");
  }
  if (setup.receiver.channelMap !== "AETR") {
    add("receiver", "channel-map", "error", "Карта каналов TAER не подходит для ELRS.", "Выберите AETR; TAER оставьте для TBS Crossfire.");
  }
  if (!setup.receiver.modelMatch) {
    add("receiver", "model-match", "error", "Model Match выключен.", "Включите Model Match и задайте одинаковый Model ID на пульте и приёмнике.");
  }
  if (setup.receiver.bindPhrase.trim().length < 4) {
    add("receiver", "bind-phrase-short", "error", "Бинд-фраза слишком короткая.", "Задайте бинд-фразу из букв и цифр не короче 4 символов.");
  }
  if (/\s/.test(setup.receiver.bindPhrase)) {
    add("receiver", "bind-phrase-space", "error", "Бинд-фраза содержит пробелы.", "Уберите пробелы: бинд-фраза состоит из букв и цифр.");
  }

  if (setup.modes.armAux !== "AUX1") {
    add("modes", "arm-aux", "error", "ARM не назначен на AUX1.", "Назначьте ARM на тумблер AUX1 в разделе «Режимы».");
  }
  if (setup.modes.armRange !== "high") {
    add("modes", "arm-range", "error", "ARM назначен на нижний диапазон.", "Для ARM используйте верхний диапазон тумблера (1700–2100 мкс).");
  }
  if (setup.modes.angleAux === "none") {
    add("modes", "angle-aux", "warning", "Режим Angle не назначен.", "Для первого полёта назначьте Angle на AUX2.");
  }

  if (setup.failsafe.stage !== "drop") {
    add("failsafe", "failsafe-stage", "error", "Failsafe Stage 2 настроен на посадку.", "Для FPV без GPS выберите Stage 2 Drop.");
  }
  if (setup.failsafe.delaySeconds > 1) {
    add("failsafe", "failsafe-delay", "error", "Задержка failsafe больше 1 с.", "Установите задержку 0,5–1 с.");
  }
  if (setup.failsafe.procedure !== "auto") {
    add("failsafe", "failsafe-procedure", "error", "Failsafe не переходит в Stage 2 автоматически.", "Выберите процедуру Auto.");
  }

  if (setup.motors.protocol !== "dshot600") {
    add("motors", "motor-protocol", "error", "Протокол моторов не DShot600.", "Выберите DShot600 для 4-in-1 ESC.");
  }
  if (setup.motors.order !== "standard") {
    add("motors", "motor-order", "error", "Порядок моторов изменён.", "Верните порядок Standard и проверьте моторы без пропеллеров.");
  }
  if (!setup.motors.bidirectionalDshot) {
    add("motors", "bidirectional-dshot", "error", "Bidirectional DShot выключен.", "Включите Bidirectional DShot для телеметрии ESC.");
  }

  const missingOsd = REQUIRED_OSD_ELEMENTS.filter((id) => !setup.osd.elements.includes(id));
  if (missingOsd.length > 0) {
    const labels = missingOsd.map((id) => OSD_ELEMENTS.find((element) => element.id === id)?.label ?? id).join(", ");
    add("osd", "osd-missing", "error", `В OSD не хватает элементов: ${labels}.`, "Добавьте напряжение, ток, RSSI, LQ и таймер.");
  }
  if (setup.osd.elements.length >= OSD_ELEMENTS.length) {
    add("osd", "osd-overload", "warning", "OSD перегружен элементами.", "Оставьте только нужные элементы, чтобы не закрывать обзор.");
  }

  if (setup.vtx.protocol !== "smartAudio") {
    add("vtx", "vtx-protocol", "error", "Протокол VTX не SmartAudio.", "Выберите SmartAudio для этого передатчика.");
  }
  if (!setup.vtx.tableLoaded) {
    add("vtx", "vtx-table", "error", "Таблица VTX не загружена.", "Загрузите таблицу каналов и мощностей с сайта производителя.");
  }
  if (setup.vtx.channel < 1 || setup.vtx.channel > 8) {
    add("vtx", "vtx-channel", "error", "Канал VTX вне диапазона 1–8.", "Выберите канал от 1 до 8.");
  }
  if (setup.vtx.power !== "200") {
    add("vtx", "vtx-power", "error", "Мощность VTX не 200 мВт.", "Для упражнения выставьте 200 мВт.");
  }
  if (setup.vtx.pitMode) {
    add("vtx", "vtx-pit-mode", "error", "Pit Mode включён.", "Выключите Pit Mode перед полётом.");
  }

  if (!setup.cli.commands.includes("diff")) {
    add("cli", "cli-diff", "error", "Не сделана резервная копия настроек.", "Выполните `diff` и сохраните вывод.");
  } else if (setup.cli.diffStale) {
    add("cli", "cli-diff-stale", "error", "Резервная копия устарела: настройки изменились после diff.", "Выполните `diff` заново и сохраните вывод.");
  }
  if (!setup.cli.saved) {
    add("cli", "cli-save", "error", "Настройки не сохранены.", "Выполните `save` после изменений.");
  }

  for (const issue of evaluateFirmware(setup.firmware).issues) {
    add("firmware", `firmware-${issue.code}`, issue.severity, issue.text, issue.fix);
  }

  const tabStatus = Object.fromEntries(BETAFLIGHT_TABS.map((tab) => [tab, "ok"])) as Record<BetaflightTab, "ok" | "warning" | "error">;
  for (const issue of issues) {
    if (issue.severity === "error") tabStatus[issue.tab] = "error";
    else if (tabStatus[issue.tab] === "ok") tabStatus[issue.tab] = "warning";
  }
  return {
    issues,
    tabStatus,
    ready: issues.every((issue) => issue.severity !== "error"),
    completedTabs: BETAFLIGHT_TABS.filter((tab) => tabStatus[tab] === "ok").length,
    totalTabs: BETAFLIGHT_TABS.length,
  };
}

export function getTabIssues(evaluation: BetaflightEvaluation, tab: BetaflightTab): BetaflightIssue[] {
  return evaluation.issues.filter((issue) => issue.tab === tab);
}

export interface SignalPathNode {
  id: string;
  label: string;
  detail: string;
  status: "ok" | "warning" | "error";
}

export interface SignalPathStatus {
  video: SignalPathNode[];
  control: SignalPathNode[];
}

export function getSignalPathStatus(setup: BetaflightSetup): SignalPathStatus {
  const osdOk = REQUIRED_OSD_ELEMENTS.every((id) => setup.osd.elements.includes(id));
  const osdStatus = !osdOk ? "error" : setup.osd.elements.length >= OSD_ELEMENTS.length ? "warning" : "ok";
  const vtxOk = setup.vtx.protocol === "smartAudio"
    && setup.vtx.tableLoaded
    && !setup.vtx.pitMode
    && setup.vtx.channel >= 1
    && setup.vtx.channel <= 8
    && setup.vtx.power === "200";
  const bindOk = setup.receiver.protocol === "crsf"
    && setup.receiver.bindPhrase.trim().length >= 4
    && !/\s/.test(setup.receiver.bindPhrase);
  const receiverOk = bindOk
    && setup.receiver.serialRxPort !== "none"
    && setup.ports[setup.receiver.serialRxPort] === "serialRx"
    && setup.receiver.channelMap === "AETR"
    && setup.receiver.modelMatch;
  const fcOk = setup.modes.armAux === "AUX1"
    && setup.modes.armRange === "high"
    && setup.failsafe.stage === "drop"
    && setup.failsafe.delaySeconds <= 1
    && setup.failsafe.procedure === "auto";
  const escOk = setup.motors.protocol === "dshot600";
  const motorsOk = setup.motors.protocol === "dshot600"
    && setup.motors.order === "standard"
    && setup.motors.bidirectionalDshot;
  return {
    video: [
      { id: "camera", label: "Камера", detail: "CVBS", status: "ok" },
      { id: "fc-osd", label: "FC · OSD", detail: `${setup.osd.elements.length} эл.`, status: osdStatus },
      { id: "vtx", label: "VTX", detail: `${setup.vtx.band}${setup.vtx.channel} · ${setup.vtx.power}`, status: vtxOk ? "ok" : "error" },
      { id: "antenna", label: "Антенна", detail: "MMCX", status: "ok" },
      { id: "goggles", label: "Очки", detail: "5,8 ГГц", status: vtxOk ? "ok" : "warning" },
    ],
    control: [
      { id: "tx", label: "Пульт", detail: "ELRS", status: bindOk ? "ok" : "error" },
      { id: "rx", label: "Приёмник", detail: RECEIVER_PROTOCOL_LABELS[setup.receiver.protocol].split(" ")[0] ?? "", status: receiverOk ? "ok" : "error" },
      { id: "fc", label: "FC", detail: setup.modes.armAux === "none" ? "ARM —" : `ARM ${setup.modes.armAux}`, status: fcOk ? "ok" : "error" },
      { id: "esc", label: "ESC", detail: MOTOR_PROTOCOL_LABELS[setup.motors.protocol], status: escOk ? "ok" : "error" },
      { id: "motors", label: "Моторы", detail: MOTOR_DIRECTION_LABELS[setup.motors.direction], status: motorsOk ? "ok" : "error" },
    ],
  };
}

export function getCliOutput(command: CliCommand, setup: BetaflightSetup): string {
  switch (command) {
    case "help":
      return "help\ndiff\nresource\nvtx\nbind_rx\nsave";
    case "diff":
      return `# diff\n# receiver: ${setup.receiver.protocol.toUpperCase()} on ${setup.receiver.serialRxPort}\n# vtx: ${setup.vtx.protocol} ${setup.vtx.band}${setup.vtx.channel} ${setup.vtx.power}mW`;
    case "resource":
      return "resource MOTOR 1 A00\nresource MOTOR 2 A01\nresource MOTOR 3 A02\nresource MOTOR 4 A03";
    case "vtx":
      return "vtx 0 0 0 0 0 0 0 0";
    case "bind_rx":
      return "bind_rx\nBinding...";
    case "save":
      return "Saving settings...\nDone.";
  }
}
