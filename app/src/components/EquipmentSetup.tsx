import {
  Battery,
  BatteryCharging,
  Box,
  Camera,
  Check,
  Cpu,
  ExternalLink,
  Radio,
  RotateCcw,
  Video,
  Waves,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  EQUIPMENT_GROUPS,
  getEquipmentOption,
  type EquipmentCategoryId,
} from "../config/drone-equipment";
import { getFlightStack } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useLessonStore } from "../store/lesson-store";
import { StackSelector } from "./LessonPanels";

const CATEGORY_ICONS: Record<EquipmentCategoryId, LucideIcon> = {
  frame: Box,
  motors: RotateCcw,
  camera: Camera,
  vtx: Video,
  antenna: Waves,
  receiver: Radio,
  capacitor: BatteryCharging,
  battery: Battery,
};

export function EquipmentSetup() {
  const equipment = useFreeAssemblyStore((state) => state.equipment);
  const setEquipment = useFreeAssemblyStore((state) => state.setEquipment);
  const startAssembly = useFreeAssemblyStore((state) => state.startAssembly);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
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
                <div className="equipment-options" role="group" aria-label={`Модель: ${group.label}`}>
                  {group.options.map((option) => {
                    const active = selected.id === option.id;
                    return (
                      <button
                        type="button"
                        key={option.id}
                        className={active ? "equipment-option active" : "equipment-option"}
                        onClick={() => setEquipment(group.id, option.id)}
                        aria-pressed={active}
                      >
                        <span className="equipment-option-check">{active && <Check size={14} />}</span>
                        <strong>{option.name}</strong>
                        <small>{option.spec}</small>
                        <span>{option.description}</span>
                      </button>
                    );
                  })}
                </div>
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
          <button type="button" className="primary-action equipment-start" onClick={startAssembly}>
            <Wrench size={18} /> Начать сборку
          </button>
        </aside>
      </div>
    </main>
  );
}
