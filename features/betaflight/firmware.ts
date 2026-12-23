export const FIRMWARE_TARGETS = [
  "speedybee-f405-v4",
  "tmotor-velox-f7",
  "geprc-taker-f405",
  "holybro-kakute-h7",
] as const;
export type FirmwareTarget = (typeof FIRMWARE_TARGETS)[number];

export const FIRMWARE_TARGET_LABELS: Record<FirmwareTarget, string> = {
  "speedybee-f405-v4": "SpeedyBee F405 V4",
  "tmotor-velox-f7": "T-Motor Velox F7 SE",
  "geprc-taker-f405": "GEPRC TAKER F405",
  "holybro-kakute-h7": "Holybro Kakute H7 V2",
};

export const FIRMWARE_STEPS = ["backup", "target", "dfu", "flash", "restore", "verify"] as const;
export type FirmwareStep = (typeof FIRMWARE_STEPS)[number];

export const FIRMWARE_STEP_LABELS: Record<FirmwareStep, string> = {
  backup: "Резервная копия",
  target: "Точный таргет",
  dfu: "Режим DFU",
  flash: "Прошивка",
  restore: "Восстановление настроек",
  verify: "Проверка после прошивки",
};

export const FIRMWARE_STEP_DESCRIPTIONS: Record<FirmwareStep, string> = {
  backup: "Сохраните `diff` или `dump` до любых изменений.",
  target: "В DFU автоопределение не работает: таргет выбирают вручную.",
  dfu: "Кнопка BOOT, команда `dfu` или кнопка загрузчика в конфигураторе.",
  flash: "Прошейте выбранный таргет и не отключайте питание до перезагрузки.",
  restore: "Подключитесь и загрузите сохранённый дамп или пресеты.",
  verify: "Проверьте вывод CLI и убедитесь, что ошибок нет.",
};

export interface FirmwareSetup {
  target: FirmwareTarget | "none";
  backupSaved: boolean;
  dfuEntered: boolean;
  flashed: boolean;
  restored: boolean;
  cliChecked: boolean;
  powerStable: boolean;
  releaseCandidate: boolean;
}

export function createDefaultFirmwareSetup(): FirmwareSetup {
  return {
    target: "none",
    backupSaved: false,
    dfuEntered: false,
    flashed: false,
    restored: false,
    cliChecked: false,
    powerStable: true,
    releaseCandidate: false,
  };
}

export interface FirmwareIssue {
  code: string;
  severity: "error" | "warning";
  text: string;
  fix: string;
}

export interface FirmwareEvaluation {
  issues: FirmwareIssue[];
  stepStatus: Record<FirmwareStep, "ok" | "warning" | "error">;
  ready: boolean;
  completedSteps: number;
  totalSteps: number;
}

export function evaluateFirmware(setup: FirmwareSetup): FirmwareEvaluation {
  const issues: FirmwareIssue[] = [];
  const add = (code: string, severity: FirmwareIssue["severity"], text: string, fix: string) => {
    issues.push({ code, severity, text, fix });
  };

  if (!setup.backupSaved) {
    add("backup-missing", "error", "Нет резервной копии настроек.", "Сохраните `diff` или `dump` до прошивки.");
  }
  if (setup.target === "none") {
    add("target-missing", "error", "Таргет платы не выбран.", "Выберите точный таргет: в DFU автоопределение не работает.");
  }
  if (setup.releaseCandidate) {
    add("release-candidate", "warning", "Выбран release candidate.", "Используйте стабильный релиз, если нет отдельной причины ставить RC.");
  }
  if (!setup.dfuEntered) {
    add("dfu-missing", "error", "Плата не переведена в DFU.", "Зажмите BOOT, выполните `dfu` или нажмите кнопку загрузчика в конфигураторе.");
  }
  if (!setup.powerStable) {
    add("power-unstable", "error", "Питание нестабильно.", "Не отключайте питание во время прошивки и перезагрузки.");
  }
  if (!setup.flashed) {
    add("flash-missing", "error", "Прошивка не записана.", "Прошейте выбранный таргет в DFU.");
  }
  if (setup.restored && !setup.flashed) {
    add("restore-too-early", "error", "Настройки восстановлены до прошивки.", "Сначала прошейте плату, затем загружайте сохранённый дамп.");
  } else if (!setup.restored) {
    add("restore-missing", "error", "Настройки не восстановлены.", "Подключитесь и загрузите сохранённый дамп или пресеты.");
  }
  if (!setup.cliChecked) {
    add("cli-unchecked", "error", "Ошибки CLI не проверены.", "Подключитесь и проверьте вывод CLI после загрузки настроек.");
  }

  const stepStatus: Record<FirmwareStep, "ok" | "warning" | "error"> = {
    backup: setup.backupSaved ? "ok" : "error",
    target: setup.target === "none" ? "error" : setup.releaseCandidate ? "warning" : "ok",
    dfu: setup.dfuEntered ? "ok" : "error",
    flash: setup.flashed && setup.powerStable ? "ok" : "error",
    restore: setup.restored && setup.flashed ? "ok" : "error",
    verify: setup.cliChecked ? "ok" : "error",
  };
  return {
    issues,
    stepStatus,
    ready: issues.every((issue) => issue.severity !== "error"),
    completedSteps: FIRMWARE_STEPS.filter((step) => stepStatus[step] === "ok").length,
    totalSteps: FIRMWARE_STEPS.length,
  };
}
