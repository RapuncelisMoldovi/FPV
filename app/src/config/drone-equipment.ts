export const EQUIPMENT_CATEGORY_IDS = [
  "frame",
  "motors",
  "camera",
  "vtx",
  "antenna",
  "receiver",
  "capacitor",
  "battery",
] as const;

export type EquipmentCategoryId = (typeof EQUIPMENT_CATEGORY_IDS)[number];
export type EquipmentSelection = Record<EquipmentCategoryId, string>;

export interface EquipmentVisual {
  bodyColor?: string;
  accentColor?: string;
  armWidth?: number;
  antennaHeight?: number;
  antennaRadius?: number;
  capacitorRadius?: number;
  capacitorHeight?: number;
  /** Length, height and width of the battery pack in scene units. */
  batterySize?: [number, number, number];
}

export interface EquipmentOption {
  id: string;
  name: string;
  shortName: string;
  spec: string;
  description: string;
  sourceUrl: string;
  visual: EquipmentVisual;
}

export interface EquipmentGroup {
  id: EquipmentCategoryId;
  label: string;
  hint: string;
  options: EquipmentOption[];
}

export const EQUIPMENT_GROUPS: EquipmentGroup[] = [
  {
    id: "frame",
    label: "Рама",
    hint: "5-дюймовый формат, крепление стека 30,5 × 30,5 мм",
    options: [
      {
        id: "geprc-mark5",
        name: "GEPRC Mark5",
        shortName: "Mark5 · 5″",
        spec: "Freestyle · лучи 5 мм",
        description: "Усиленная freestyle-рама с просторным центральным отсеком.",
        sourceUrl: "https://geprc.com/product/geprc-gep-mk5-frame/",
        visual: { bodyColor: "#242b29", accentColor: "#c76542", armWidth: 0.58 },
      },
      {
        id: "iflight-nazgul5",
        name: "iFlight Nazgul5 V3",
        shortName: "Nazgul5 · 5″",
        spec: "True-X · лучи 5 мм",
        description: "Симметричная геометрия True-X и более лёгкие узкие лучи.",
        sourceUrl: "https://www.iflight.com/en-Evoque-F5-V3.html",
        visual: { bodyColor: "#20282a", accentColor: "#b7d936", armWidth: 0.46 },
      },
    ],
  },
  {
    id: "motors",
    label: "Моторы",
    hint: "Комплект из четырёх моторов для 5-дюймовых пропеллеров",
    options: [
      {
        id: "emax-eco-2207",
        name: "EMAX ECO II 2207",
        shortName: "ECO II 2207",
        spec: "1700 KV · 3–6S · 16 × 16",
        description: "Универсальный вариант для спокойной и эффективной 6S-сборки.",
        sourceUrl: "https://shop.emaxmodel.com/products/emax-eco-ii-series-2306-1700kv-1900kv-2400kv-brushless-motor-for-rc-drone-fpv-racing",
        visual: { bodyColor: "#8d9993", accentColor: "#5d4b36" },
      },
      {
        id: "emax-eco-2306",
        name: "EMAX ECO II 2306",
        shortName: "ECO II 2306",
        spec: "1700 KV · 3–6S · 16 × 16",
        description: "Более широкий статор для уверенной тяги на 5-дюймовом дроне.",
        sourceUrl: "https://shop.emaxmodel.com/products/emax-eco-ii-series-2306-1700kv-1900kv-2400kv-brushless-motor-for-rc-drone-fpv-racing",
        visual: { bodyColor: "#a5aaa3", accentColor: "#6b5032" },
      },
    ],
  },
  {
    id: "camera",
    label: "FPV-камера",
    hint: "Аналоговый видеосигнал, три учебных провода: питание, GND и VIDEO",
    options: [
      {
        id: "runcam-phoenix-2",
        name: "RunCam Phoenix 2",
        shortName: "Phoenix 2",
        spec: "1000 TVL · 5–36 В",
        description: "Микрокамера с аналоговым CVBS-выходом и питанием от 5 В.",
        sourceUrl: "https://runcam.com/products/runcam-phoenix-2-special-edition",
        visual: { bodyColor: "#252d2a", accentColor: "#29483f" },
      },
      {
        id: "caddx-ratel-2",
        name: "Caddx Ratel 2",
        shortName: "Ratel 2",
        spec: "1200 TVL · 4,5–36 В",
        description: "Компактная камера с широким динамическим диапазоном.",
        sourceUrl: "https://www.team-blacksheep.com/products/prod:caddx_ratel_2_b",
        visual: { bodyColor: "#49312e", accentColor: "#36534b" },
      },
    ],
  },
  {
    id: "vtx",
    label: "Видеопередатчик",
    hint: "Питание 9 В, SmartAudio и антенный разъём MMCX",
    options: [
      {
        id: "tbs-unify-pro32",
        name: "TBS Unify Pro32 HV",
        shortName: "Unify Pro32",
        spec: "5,8 ГГц · 6–25 В · MMCX",
        description: "Передатчик с SmartAudio; четыре соединения остаются прежними.",
        sourceUrl: "https://www.team-blacksheep.com/media/files/tbs-unify-pro32-manual.pdf",
        visual: { bodyColor: "#303a35", accentColor: "#9ba8a1" },
      },
      {
        id: "holybro-atlatl",
        name: "Holybro Atlatl HV Micro",
        shortName: "Atlatl HV Micro",
        spec: "5,8 ГГц · 7–28 В · MMCX",
        description: "Компактный VTX с SmartAudio 2.0 и регулируемой мощностью.",
        sourceUrl: "https://holybro.com/products/atlatl-hv-micro",
        visual: { bodyColor: "#293a38", accentColor: "#aeb8b3" },
      },
    ],
  },
  {
    id: "antenna",
    label: "Антенна VTX",
    hint: "Круговая поляризация RHCP, разъём MMCX",
    options: [
      {
        id: "foxeer-lollipop-4",
        name: "Foxeer Lollipop 4",
        shortName: "Lollipop 4",
        spec: "5,8 ГГц · RHCP · MMCX",
        description: "Длинная защищённая антенна для свободного размещения за рамой.",
        sourceUrl: "https://risingsunfpv.com.au/products/foxeer-lollipop-4-plus-high-quality-5-8g-2-6dbi-fpv-omni-lds-antenna",
        visual: { bodyColor: "#252c29", accentColor: "#b39850", antennaHeight: 1.05, antennaRadius: 0.12 },
      },
      {
        id: "truerc-singularity",
        name: "TrueRC Singularity 5.8",
        shortName: "Singularity",
        spec: "5,8 ГГц · RHCP · MMCX",
        description: "Короткая компактная антенна с небольшим защитным колпаком.",
        sourceUrl: "https://truerc.com/71967-singularity-58-mmcx",
        visual: { bodyColor: "#303835", accentColor: "#879c91", antennaHeight: 0.72, antennaRadius: 0.15 },
      },
    ],
  },
  {
    id: "receiver",
    label: "Приёмник",
    hint: "Питание 5 В и цифровой CRSF-протокол через перекрёстные TX/RX",
    options: [
      {
        id: "happymodel-ep1-dual",
        name: "Happymodel EP1 Dual TCXO",
        shortName: "EP1 Dual · ELRS",
        spec: "2,4 ГГц · ELRS · 5 В",
        description: "Приёмник ExpressLRS с двумя антеннами и интерфейсом CRSF.",
        sourceUrl: "https://www.happymodel.cn/index.php/2022/11/07/2-4g-elrs-ep1-ep2-ep1dual-tcxo-receiver/",
        visual: { bodyColor: "#202724", accentColor: "#303835" },
      },
      {
        id: "tbs-crossfire-nano",
        name: "TBS Crossfire Nano RX",
        shortName: "Crossfire Nano",
        spec: "868/915 МГц · CRSF · 5 В",
        description: "Компактный приёмник Crossfire с перекрёстным подключением UART.",
        sourceUrl: "https://www.team-blacksheep.com/media/files/tbs-crossfire-nano-quickstart.pdf",
        visual: { bodyColor: "#31302a", accentColor: "#494235" },
      },
    ],
  },
  {
    id: "capacitor",
    label: "Конденсатор",
    hint: "Фильтр силового питания с запасом по напряжению для 6S",
    options: [
      {
        id: "cap-470-35",
        name: "470 мкФ · 35 В",
        shortName: "470 мкФ · 35 В",
        spec: "Low ESR · XT60 / BAT",
        description: "Компактный фильтр для аккуратной сборки с короткими выводами.",
        sourceUrl: "https://holybro.com/products/kakute-h7-mini-stacks",
        visual: { capacitorRadius: 0.24, capacitorHeight: 0.58 },
      },
      {
        id: "cap-1000-35",
        name: "1000 мкФ · 35 В",
        shortName: "1000 мкФ · 35 В",
        spec: "Low ESR · XT60 / BAT",
        description: "Более крупный конденсатор для усиленной фильтрации импульсных помех.",
        sourceUrl: "https://holybro.com/products/kakute-h7-mini-stacks",
        visual: { capacitorRadius: 0.29, capacitorHeight: 0.72 },
      },
    ],
  },
  {
    id: "battery",
    label: "Аккумулятор",
    hint: "LiPo 6S с силовым разъёмом XT60 и балансировочным разъёмом JST-XH",
    options: [
      {
        id: "tattu-rline-1300",
        name: "Tattu R-Line 6S 1300 мА·ч",
        shortName: "6S 1300 мА·ч · XT60",
        spec: "22,2 В · 120C · XT60",
        description: "Стандартный аккумулятор для 5-дюймового freestyle-дрона.",
        sourceUrl: "https://genstattu.com/",
        visual: { bodyColor: "#3a4134", accentColor: "#a6ad91", batterySize: [2.4, 0.82, 1.5] },
      },
      {
        id: "cnhl-black-1100",
        name: "CNHL Black Series 6S 1100 мА·ч",
        shortName: "6S 1100 мА·ч · XT60",
        spec: "22,2 В · 100C · XT60",
        description: "Более лёгкий и короткий аккумулятор: меньше время полёта, выше манёвренность.",
        sourceUrl: "https://chinahobbyline.com/",
        visual: { bodyColor: "#262a2d", accentColor: "#c9ccd0", batterySize: [2.1, 0.76, 1.4] },
      },
    ],
  },
];

export function createDefaultEquipment(): EquipmentSelection {
  return Object.fromEntries(EQUIPMENT_GROUPS.map((group) => [group.id, group.options[0]!.id])) as EquipmentSelection;
}

export function getEquipmentOption(category: EquipmentCategoryId, id: string): EquipmentOption {
  const group = EQUIPMENT_GROUPS.find((item) => item.id === category)!;
  return group.options.find((option) => option.id === id) ?? group.options[0]!;
}
