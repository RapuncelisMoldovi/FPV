export const PROTECTION_MASKS = ["connectors", "barometer", "usb", "boot", "sd", "cameraLens", "motorBearings"] as const;
export type ProtectionMask = (typeof PROTECTION_MASKS)[number];

export const PROTECTION_MASK_LABELS: Record<ProtectionMask, string> = {
  connectors: "Разъёмы и контакты",
  barometer: "Отверстие барометра",
  usb: "USB",
  boot: "Кнопка BOOT",
  sd: "Контакты SD",
  cameraLens: "Объектив камеры",
  motorBearings: "Подшипники моторов",
};

export const REQUIRED_PROTECTION_MASKS: readonly ProtectionMask[] = ["connectors", "barometer", "usb", "boot", "sd"];

export const PROTECTION_COATINGS = ["none", "acrylic", "silicone"] as const;
export type ProtectionCoating = (typeof PROTECTION_COATINGS)[number];

export const PROTECTION_COATING_LABELS: Record<ProtectionCoating, string> = {
  none: "Не нанесено",
  acrylic: "Акриловое",
  silicone: "Силиконовое",
};

export const PROTECTION_CURE_HOURS = [0, 1, 24] as const;
export const PROTECTION_STEPS = ["prepare", "mask", "coat", "cure", "check", "reassemble"] as const;
export type ProtectionStep = (typeof PROTECTION_STEPS)[number];

export const PROTECTION_STEP_LABELS: Record<ProtectionStep, string> = {
  prepare: "Подготовка",
  mask: "Маскировка",
  coat: "Покрытие",
  cure: "Сушка",
  check: "Проверка УФ",
  reassemble: "Сборка",
};

export interface ProtectionSetup {
  poweredOff: boolean;
  disassembled: boolean;
  cleaned: boolean;
  masks: ProtectionMask[];
  coating: ProtectionCoating;
  cureHours: number;
  uvChecked: boolean;
  thinLayer: boolean;
  reassembled: boolean;
}

export function createDefaultProtectionSetup(): ProtectionSetup {
  return {
    poweredOff: false,
    disassembled: false,
    cleaned: false,
    masks: [],
    coating: "none",
    cureHours: 0,
    uvChecked: false,
    thinLayer: true,
    reassembled: false,
  };
}

export interface ProtectionIssue {
  code: string;
  severity: "error" | "warning";
  text: string;
  fix: string;
}

export interface ProtectionEvaluation {
  issues: ProtectionIssue[];
  stepStatus: Record<ProtectionStep, "ok" | "warning" | "error">;
  status: "ok" | "warning" | "error";
  ready: boolean;
  completedSteps: number;
  totalSteps: number;
}

export interface ProtectionCoatingVisual {
  visible: boolean;
  ready: boolean;
  color: string;
}

/** What the 3D scene shows for the current coating: hidden until a coating is chosen. */
export function getProtectionCoatingVisual(setup: ProtectionSetup): ProtectionCoatingVisual {
  if (setup.coating === "none") return { visible: false, ready: false, color: "#e0b36a" };
  const cured = setup.coating === "acrylic" ? setup.cureHours >= 1 : setup.cureHours >= 24;
  const ready = setup.thinLayer && setup.uvChecked && cured;
  return { visible: true, ready, color: ready ? "#7fd4c1" : "#e0b36a" };
}

export function evaluateProtection(setup: ProtectionSetup): ProtectionEvaluation {
  const issues: ProtectionIssue[] = [];
  const add = (code: string, severity: ProtectionIssue["severity"], text: string, fix: string) => {
    issues.push({ code, severity, text, fix });
  };

  if (!setup.poweredOff) {
    add("powered", "error", "Дрон под питанием.", "Обесточьте дрон и отключите аккумулятор перед обработкой.");
  }
  if (!setup.disassembled) {
    add("disassembled", "error", "Дрон не разобран.", "Снимите пропеллеры и верхнюю пластину, чтобы добраться до плат.");
  }
  if (!setup.cleaned) {
    add("cleaned", "error", "Платы не очищены.", "Очистите платы изопропиловым спиртом и дайте высохнуть.");
  }
  const missingMasks = REQUIRED_PROTECTION_MASKS.filter((mask) => !setup.masks.includes(mask));
  if (missingMasks.length > 0) {
    const labels = missingMasks.map((mask) => PROTECTION_MASK_LABELS[mask]).join(", ");
    add("masks-missing", "error", `Не защищены: ${labels}.`, "Заклейте разъёмы, барометр, USB, BOOT и контакты SD малярным скотчем.");
  }
  if (!setup.masks.includes("cameraLens")) {
    add("camera-lens", "warning", "Объектив камеры не защищён.", "Закройте объектив камеры, чтобы покрытие не попало на оптику.");
  }
  if (!setup.masks.includes("motorBearings")) {
    add("motor-bearings", "warning", "Подшипники моторов не защищены.", "Не допускайте попадания покрытия в подшипники и обмотки.");
  }
  if (setup.coating === "none") {
    add("coating-missing", "error", "Покрытие не нанесено.", "Нанесите конформное покрытие равномерно кистью или аэрозолем.");
  }
  if (!setup.thinLayer) {
    add("coating-thick", "error", "Слишком толстый слой покрытия.", "Наносите тонким равномерным слоем: толстое покрытие мешает охлаждению.");
  }
  if (setup.coating === "acrylic" && setup.cureHours < 1) {
    add("cure-acrylic", "error", "Акриловому покрытию нужно минимум 50 минут.", "Дайте акрилу высохнуть не менее 50 минут перед сборкой.");
  }
  if (setup.coating === "silicone" && setup.cureHours < 24) {
    add("cure-silicone", "error", "Силиконовому покрытию нужно минимум 24 часа.", "Дайте силикону высохнуть не менее 24 часов перед сборкой.");
  }
  if (!setup.uvChecked) {
    add("uv-unchecked", "error", "Покрытие не проверено УФ-лампой.", "Проверьте равномерность покрытия УФ-лампой.");
  }
  if (!setup.reassembled) {
    add("reassembled", "error", "Дрон не собран после обработки.", "Соберите дрон после сушки и проверьте доступ к разъёмам.");
  }

  const stepStatus: Record<ProtectionStep, "ok" | "warning" | "error"> = {
    prepare: setup.poweredOff && setup.disassembled && setup.cleaned ? "ok" : "error",
    mask: missingMasks.length === 0 ? "ok" : "error",
    coat: setup.coating !== "none" && setup.thinLayer ? "ok" : "error",
    cure: setup.coating === "acrylic"
      ? setup.cureHours >= 1 ? "ok" : "error"
      : setup.coating === "silicone"
        ? setup.cureHours >= 24 ? "ok" : "error"
        : "error",
    check: setup.uvChecked ? "ok" : "error",
    reassemble: setup.reassembled ? "ok" : "error",
  };
  const status = issues.some((issue) => issue.severity === "error")
    ? "error"
    : issues.some((issue) => issue.severity === "warning")
      ? "warning"
      : "ok";
  return {
    issues,
    stepStatus,
    status,
    ready: issues.every((issue) => issue.severity !== "error"),
    completedSteps: PROTECTION_STEPS.filter((step) => stepStatus[step] === "ok").length,
    totalSteps: PROTECTION_STEPS.length,
  };
}
