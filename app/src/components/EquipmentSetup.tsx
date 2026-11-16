import {
  Battery,
  BatteryCharging,
  Box,
  Camera,
  Cpu,
  ExternalLink,
  Radio as RadioIcon,
  RotateCcw,
  TriangleAlert,
  Video,
  Waves,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  EQUIPMENT_GROUPS,
  getEquipmentOption,
  getPowerSpecs,
  type EquipmentCategoryId,
} from "../config/drone-equipment";
import { getPowerCompatibilityReason } from "../../../features/free-assembly/compatibility.js";
import { getFlightStack } from "../config/flight-stacks";
import { ASSEMBLY_MODE_LABELS, ASSEMBLY_MODES, type AssemblyMode } from "../../../features/free-assembly/mistakes.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { Button } from "@ui-sdk/react/button";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { StackSelector } from "./StackSelector";

const CATEGORY_ICONS: Record<EquipmentCategoryId, LucideIcon> = {
  frame: Box,
  motors: RotateCcw,
  camera: Camera,
  vtx: Video,
  antenna: Waves,
  receiver: RadioIcon,
  capacitor: BatteryCharging,
  battery: Battery,
};

export function EquipmentSetup() {
  const equipment = useFreeAssemblyStore((state) => state.equipment);
  const setEquipment = useFreeAssemblyStore((state) => state.setEquipment);
  const startAssembly = useFreeAssemblyStore((state) => state.startAssembly);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const compatibilityReason = getPowerCompatibilityReason(getPowerSpecs(equipment));
  const setMode = useFreeAssemblyStore((state) => state.setMode);
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const stack = getFlightStack(selectedStackId);

  return (
    <main className="equipment-setup" aria-labelledby="equipment-setup-title">
      <div className="lesson-heading equipment-heading">
        <div>
          <div className="lesson-code">FREE BUILD · ШАГ 1 — КОМПЛЕКТАЦИЯ</div>
          <h1 id="equipment-setup-title">Соберите комплект оборудования</h1>
          <p>Сначала выберите детали. После этого откроется рабочий стол, где каждый узел устанавливается перетаскиванием, а провода распаиваются вручную.</p>
        </div>
        <span className="prototype-badge"><Cpu size={13} /> 5″ · аналоговый FPV · 6S</span>
      </div>

      <StackSelector />

      <div className="equipment-setup-content">
        <div className="equipment-groups">
          {EQUIPMENT_GROUPS.map((group) => {
            const Icon = CATEGORY_ICONS[group.id];
            const selected = getEquipmentOption(group.id, equipment[group.id]);
            return (
              <fieldset className="equipment-group" key={group.id}>
                <legend><Icon size={17} /> {group.label}</legend>
                <p className="equipment-group-hint">{group.hint}</p>
                <RadioGroup
                  className="equipment-options"
                  aria-label={`Модель: ${group.label}`}
                  value={equipment[group.id]}
                  onValueChange={(next) => { if (next) setEquipment(group.id, next); }}
                >
                  {group.options.map((option) => (
                    <label className="equipment-option" key={option.id}>
                      <Radio value={option.id}>
                        <RadioIndicator />
                      </Radio>
                      <span className="equipment-option-copy">
                        <strong>{option.name}</strong>
                        <small>{option.spec}</small>
                        <span>{option.description}</span>
                      </span>
                    </label>
                  ))}
                </RadioGroup>
                <a className="equipment-source" href={selected.sourceUrl} target="_blank" rel="noreferrer">
                  Характеристики производителя <ExternalLink size={12} />
                </a>
              </fieldset>
            );
          })}
        </div>

        <aside className="equipment-summary" aria-labelledby="equipment-summary-title">
          <span className="mono-label">ВАШ КОМПЛЕКТ</span>
          <h2 id="equipment-summary-title">Готово к рабочему столу</h2>
          <div className="equipment-summary-stack">
            <Cpu size={18} />
            <span><small>Полётный стек</small><strong>{stack.brand} {stack.model}</strong></span>
          </div>
          <ul>
            {EQUIPMENT_GROUPS.map((group) => {
              const Icon = CATEGORY_ICONS[group.id];
              return (
                <li key={group.id}>
                  <Icon size={15} />
                  <span><small>{group.label}</small><strong>{getEquipmentOption(group.id, equipment[group.id]).name}</strong></span>
                </li>
              );
            })}
          </ul>
          <p>На рабочем столе будет 24 детали и 27 ручных соединений. Текущая сборка при повторной настройке начинается заново.</p>
          {compatibilityReason && (
            <p className="equipment-warning" role="status" data-compatibility="power">
              <TriangleAlert size={15} aria-hidden="true" />
              <span>{compatibilityReason.problem} {compatibilityReason.consequence} Собрать дрон можно, но пробное включение будет заблокировано.</span>
            </p>
          )}
          <fieldset className="assembly-mode" aria-describedby="assembly-mode-hint">
            <legend>Режим сборки</legend>
            <RadioGroup
              className="assembly-mode-options"
              aria-label="Режим сборки"
              value={mode}
              onValueChange={(next) => { if (next === "training" || next === "exam") setMode(next); }}
            >
              {ASSEMBLY_MODES.map((option) => (
                <label className="assembly-mode-option" key={option} data-mode={option}>
                  <Radio value={option}>
                    <RadioIndicator />
                  </Radio>
                  <span>
                    <strong>{ASSEMBLY_MODE_LABELS[option]}</strong>
                    <small>{MODE_DESCRIPTIONS[option]}</small>
                  </span>
                </label>
              ))}
            </RadioGroup>
            <p id="assembly-mode-hint" className="assembly-mode-hint">Режим нельзя сменить посреди сборки: только вернувшись к комплектации.</p>
          </fieldset>
          <Button className="primary-action equipment-start" onClick={startAssembly} data-variant="solid">
            <Wrench size={18} /> Начать сборку
          </Button>
        </aside>
      </div>
    </main>
  );
}

const MODE_DESCRIPTIONS: Record<AssemblyMode, string> = {
  training: "Подсказка следующего шага, зоны установки и полные объяснения отказов",
  exam: "Без подсказок: отказ говорит, что не так, но не как исправить",
};
