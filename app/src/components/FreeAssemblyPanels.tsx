import {
  Battery,
  BatteryCharging,
  Box,
  Cable,
  Camera,
  Check,
  ChevronDown,
  Fan,
  Grip,
  Cpu,
  Lightbulb,
  Nut,
  PlugZap,
  Power,
  Radio,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  TriangleAlert,
  Video,
  Wrench,
} from "./icons";
import { useState, type ComponentType } from "react";
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion";
import { Button } from "@ui-sdk/react/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible";
import { Listbox, ListboxItem, ListboxItemIndicator } from "@ui-sdk/react/listbox";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import {
  DRONE_PART_IDS,
  FLIGHT_CHECK_IDS,
  FRAME_PART_IDS,
  MOTOR_PART_IDS,
  PROPELLER_PART_IDS,
  PROPELLER_SPIN,
  SPIN_LABELS,
  STACK_PART_IDS,
  anyPropellerInstalled,
  arePropellersSecured,
  canPowerDrone,
  getMissingDroneParts,
  getMissingDroneWires,
  getMissingRoutedWires,
  getBuildStages,
  getCurrentBuildStage,
  getPartStatus,
  getPowerSafetyBlockReason,
  getRecommendedAction,
  isDroneFlightReady,
  isDroneRoutingComplete,
  isDroneWiringComplete,
  isFrameClosed,
  isPropellerPartId,
  isStackInstalled,
  isStackSecured,
  type BuildStageId,
  type DronePartId,
  type FlightCheckId,
  type PartStatus,
} from "../../../features/free-assembly/free-assembly.js";
import { getPowerCompatibilityReason } from "../../../features/free-assembly/compatibility.js";
import { describeBlockReason } from "../../../features/free-assembly/mistakes.js";
import { getEquipmentOption, getPowerSpecs } from "../config/drone-equipment";
import { getFlightStack } from "../config/flight-stacks";
import { getOperationContext, useFreeAssemblyStore, type PanelSection } from "../store/free-assembly-store";
import { requestPartCardFocus } from "./part-card-focus";
import { useStackStore } from "../store/stack-store";

const PART_CONTENT: Record<DronePartId, { label: string; description: string; icon: ComponentType<{ size?: number }> }> = {
  "frame.bottom": { label: "Нижняя пластина", description: "Основание рамы и крепление остальных элементов", icon: Box },
  "frame.arm.0": { label: "Луч 1", description: "Передний правый луч с площадкой мотора", icon: Box },
  "frame.arm.1": { label: "Луч 2", description: "Задний правый луч с площадкой мотора", icon: Box },
  "frame.arm.2": { label: "Луч 3", description: "Передний левый луч с площадкой мотора", icon: Box },
  "frame.arm.3": { label: "Луч 4", description: "Задний левый луч с площадкой мотора", icon: Box },
  "frame.standoffs": { label: "Стойки рамы", description: "Задают высоту стека и верхней пластины", icon: Box },
  "frame.sides": { label: "Боковины и крепление камеры", description: "Ставятся на передние стойки и держат FPV-камеру", icon: Box },
  "frame.top": { label: "Верхняя пластина", description: "Закрывает раму после укладки всех проводов", icon: Box },
  "motor.0": { label: "Мотор 1", description: "Устанавливается на луч 1, три фазных провода", icon: RotateCcw },
  "motor.1": { label: "Мотор 2", description: "Устанавливается на луч 2, три фазных провода", icon: RotateCcw },
  "motor.2": { label: "Мотор 3", description: "Устанавливается на луч 3, три фазных провода", icon: RotateCcw },
  "motor.3": { label: "Мотор 4", description: "Устанавливается на луч 4, три фазных провода", icon: RotateCcw },
  "stack.hardware": { label: "Демпферы и изолирующие стойки", description: "Держат платы над рамой и не дают им касаться карбона и друг друга", icon: Nut },
  "stack.esc": { label: "Плата ESC", description: "Регуляторы 4-in-1, нижняя плата стека", icon: Cpu },
  "stack.fc": { label: "Полётный контроллер", description: "Верхняя плата стека, стрелкой вперёд", icon: Cpu },
  camera: { label: "FPV-камера", description: "Передаёт изображение на VTX", icon: Camera },
  vtx: { label: "Видеопередатчик", description: "VTX со жгутом; антенна прикручивается до первого включения", icon: Video },
  receiver: { label: "Приёмник", description: "Приём команд радиоуправления", icon: Radio },
  capacitor: { label: "Конденсатор", description: "Фильтрация силового питания", icon: BatteryCharging },
  battery: { label: "Аккумулятор", description: "Ставится на верхнюю пластину, крепится ремнём, балансировочный разъём заправляется под ремень", icon: Battery },
  "propeller.0": { label: "Пропеллер 1", description: "Вращение по часовой (CW); ставится на мотор с тем же направлением после пробного включения", icon: Fan },
  "propeller.1": { label: "Пропеллер 2", description: "Вращение против часовой (CCW); ставится на мотор с тем же направлением после пробного включения", icon: Fan },
  "propeller.2": { label: "Пропеллер 3", description: "Вращение против часовой (CCW); ставится на мотор с тем же направлением после пробного включения", icon: Fan },
  "propeller.3": { label: "Пропеллер 4", description: "Вращение по часовой (CW); ставится на мотор с тем же направлением после пробного включения", icon: Fan },
};

const PART_GROUPS: Array<{ label: string; ids: readonly DronePartId[] }> = [
  { label: "Рама", ids: FRAME_PART_IDS },
  { label: "Моторы", ids: MOTOR_PART_IDS },
  { label: "Стек", ids: STACK_PART_IDS },
  { label: "Электроника", ids: ["camera", "vtx", "receiver", "capacitor"] },
  { label: "Питание", ids: ["battery"] },
  { label: "Пропеллеры", ids: PROPELLER_PART_IDS },
];

const FLIGHT_CHECK_CONTENT: Record<FlightCheckId, { label: string; description: string; icon: ComponentType<{ size?: number }> }> = {
  propellers: { label: "Винты и гайки", description: "Направление CW/CCW сверено, гайки затянуты, лопасти не задевают раму и провода", icon: Fan },
  battery: { label: "Аккумулятор и провода", description: "Ремешок затянут, провода вне плоскости винтов", icon: Battery },
  control: { label: "Управление и FPV", description: "Отклик стиков, видеоканал и failsafe проверены", icon: Radio },
  area: { label: "Зона запуска", description: "Люди и препятствия удалены, место запуска свободно", icon: ShieldCheck },
};

/** The advisory next action; it stays above the panel sections so it is visible in every one of them. */
export function NextStepHint() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const showRecommendedStep = useFreeAssemblyStore((state) => state.showRecommendedStep);
  const isExam = useFreeAssemblyStore((state) => state.mode === "exam");
  if (isExam) {
    return (
      <div className="next-step exam" data-target="">
        <Lightbulb size={14} aria-hidden="true" />
        <span><strong>Экзамен:</strong> подсказки следующего шага отключены, порядок сборки выбираете сами.</span>
      </div>
    );
  }
  const { text, target } = getRecommendedAction(assembly, getOperationContext(stackLayers));
  return (
    <div className="next-step" data-target={target?.kind ?? ""}>
      <Lightbulb size={14} aria-hidden="true" />
      <span aria-live="polite"><strong>Следующий рекомендуемый шаг:</strong> {text}.</span>
      {target && (
        <Button className="next-step-show" onClick={showRecommendedStep} title="Открыть место, где выполняется этот шаг">
          Показать
        </Button>
      )}
    </div>
  );
}

/** Panel section in which the work of a build stage is done. */
const STAGE_SECTIONS: Record<BuildStageId, PanelSection> = {
  frame: "parts",
  motors: "parts",
  electronics: "parts",
  wiring: "wiring",
  harness: "harness",
  closing: "parts",
  power: "launch",
  propellers: "parts",
};

/** The whole build at a glance above the scene; a stage opens the panel section where it is done. */
export function BuildStageTracker() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const setActiveSection = useFreeAssemblyStore((state) => state.setActiveSection);
  const isExam = useFreeAssemblyStore((state) => state.mode === "exam");
  const stages = getBuildStages(assembly, getOperationContext(stackLayers));
  const current = getCurrentBuildStage(stages);
  return (
    <SegmentedControl
      className="stage-tracker"
      aria-label="Этапы сборки"
      value={current}
      // The marker follows build progress, not the press: a press only opens the stage's panel section.
      onValueChange={(_next, details) => details.cancel()}
    >
      <SegmentedControlIndicator />
      {stages.map((stage, index) => (
        <SegmentedControlItem
          key={stage.id}
          value={stage.id}
          className={stage.complete ? "complete" : undefined}
          onClick={() => setActiveSection(STAGE_SECTIONS[stage.id])}
          aria-current={stage.id === current ? "step" : undefined}
          aria-label={isExam
            ? `Этап ${index + 1} из ${stages.length}: ${stage.label}${stage.complete ? ", завершён" : ""}`
            : `Этап ${index + 1} из ${stages.length}: ${stage.label}, выполнено ${stage.done} из ${stage.total}`}
          data-stage={stage.id}
          data-complete={stage.complete}
        >
          <span className="stage-title">
            <span className="stage-number">{stage.complete ? <Check size={13} /> : index + 1}</span>
            <span className="stage-dot" aria-hidden="true">·</span>
            <span className="stage-label">{stage.label}</span>
          </span>
          {!isExam && <small>{stage.done}/{stage.total}</small>}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

const PART_STATUS_LABELS: Record<PartStatus, string> = { table: "На столе", action: "Нужно действие", done: "Готово" };

export function FreePartsPanel() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const equipment = useFreeAssemblyStore((state) => state.equipment);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const operationContext = getOperationContext(stackLayers);
  const activePartId = useFreeAssemblyStore((state) => state.activePartId);
  const selectPart = useFreeAssemblyStore((state) => state.selectPart);
  const hoveredPartId = useFreeAssemblyStore((state) => state.hoveredPartId);
  const hoverPart = useFreeAssemblyStore((state) => state.hoverPart);
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const stack = getFlightStack(selectedStackId);
  const installedCount = DRONE_PART_IDS.filter((id) => assembly.parts[id].installed).length;
  const [expanded, setExpanded] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const openGroups = PART_GROUPS.map((group) => group.label).filter((label) => !collapsedGroups.includes(label));

  return (
    <section className={expanded ? "panel free-parts-panel expanded" : "panel free-parts-panel"} aria-labelledby="free-parts-title">
      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <div className="panel-heading free-parts-heading">
          <h2 id="free-parts-title">
            <CollapsibleTrigger className="free-parts-toggle">
              <span>Узлы дрона</span>
              <span className="mono-label">{installedCount} / {DRONE_PART_IDS.length}</span>
              <ChevronDown size={17} aria-hidden="true" />
            </CollapsibleTrigger>
          </h2>
        </div>
        <CollapsiblePanel id="free-parts-content" className="free-parts-content">
          <p className="free-panel-intro">Перетащите деталь на дрон или нажмите на неё и выберите «Установить на дрон» в карточке. Там же её операции, замок от случайного снятия и демонтаж.</p>
          <Accordion
            multiple
            className="assembly-part-list"
            aria-label="Состояние узлов свободной сборки"
            value={openGroups}
            onValueChange={(next) => {
              const open = next ?? [];
              setCollapsedGroups(PART_GROUPS.map((group) => group.label).filter((label) => !open.includes(label)));
            }}
          >
            {PART_GROUPS.map((group) => {
              const groupInstalled = group.ids.filter((id) => assembly.parts[id].installed).length;
              const selected = activePartId && group.ids.includes(activePartId) ? activePartId : null;
              return (
                <AccordionItem
                  key={group.label}
                  value={group.label}
                  className={groupInstalled === group.ids.length ? "assembly-part-group complete" : "assembly-part-group"}
                  aria-label={group.label}
                  data-installed-count={groupInstalled}
                >
                  <AccordionHeader>
                    <AccordionTrigger className="assembly-group-toggle">
                      <span>{group.label}</span>
                      <span className="assembly-group-count">{groupInstalled} / {group.ids.length}</span>
                      <ChevronDown size={14} aria-hidden="true" />
                    </AccordionTrigger>
                  </AccordionHeader>
                  <AccordionPanel>
                    <Listbox
                      activation="manual"
                      deselectable
                      aria-label={group.label}
                      value={selected}
                      onValueChange={(next, details) => {
                        if (next && details.source === "keyboard") requestPartCardFocus();
                        selectPart(next);
                      }}
                    >
                      {group.ids.map((id) => {
                        const content = PART_CONTENT[id];
                        const Icon = content.icon;
                        const { installed, locked, orientation, fastenersInstalled, screwLength, mountId } = assembly.parts[id];
                        const model = id === "stack.hardware"
                          ? "M3 · 4 шт."
                          : id === "stack.esc" || id === "stack.fc"
                            ? stack.model
                            : id.startsWith("frame.")
                              ? getEquipmentOption("frame", equipment.frame).shortName
                              : id.startsWith("motor.")
                                ? getEquipmentOption("motors", equipment.motors).shortName
                                : id === "camera" || id === "vtx" || id === "receiver" || id === "capacitor"
                                  ? getEquipmentOption(id, equipment[id]).shortName
                                  : id === "battery"
                                    ? getEquipmentOption("battery", equipment.battery).shortName
                                    : isPropellerPartId(id)
                                      ? `5″ · ${SPIN_LABELS[PROPELLER_SPIN[id]]}`
                                      : "";
                        const status = getPartStatus(assembly, id, operationContext);
                        const detailedModel = id === "vtx"
                          ? `${model} + ${getEquipmentOption("antenna", equipment.antenna).shortName}`
                          : model;
                        return (
                          <ListboxItem
                            key={id}
                            value={id}
                            className={`assembly-part assembly-part-select${installed ? " installed" : ""}${hoveredPartId === id ? " hovered" : ""}${activePartId === id ? " active" : ""}`}
                            onMouseEnter={() => hoverPart(id)}
                            onMouseLeave={() => hoverPart(null)}
                            onFocus={() => hoverPart(id)}
                            onBlur={() => hoverPart(null)}
                            data-part-id={id}
                            data-installed={installed}
                            data-locked={installed && locked}
                            data-status={status}
                            data-orientation={orientation}
                            data-fasteners={fastenersInstalled}
                            data-screw-length={screwLength ?? undefined}
                            data-mount={mountId ?? undefined}
                            title={`${content.label}: ${detailedModel}. ${content.description}`}
                          >
                            <Icon size={18} />
                            <span className="assembly-part-copy">
                              <strong>{content.label}</strong>
                              <small>{detailedModel}</small>
                            </span>
                            <span className={`assembly-part-status ${status}`}>
                              {status === "done" ? <Check size={13} aria-hidden="true" /> : status === "action" ? <Wrench size={13} aria-hidden="true" /> : <Grip size={13} aria-hidden="true" />}
                              <span>{PART_STATUS_LABELS[status]}</span>
                            </span>
                            <ListboxItemIndicator><Check size={14} aria-hidden="true" /></ListboxItemIndicator>
                          </ListboxItem>
                        );
                      })}
                    </Listbox>
                  </AccordionPanel>
                </AccordionItem>
              );
            })}
          </Accordion>
        </CollapsiblePanel>
      </Collapsible>
    </section>
  );
}

export function PreflightPanel() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const completeCheck = useFreeAssemblyStore((state) => state.completeCheck);
  const toggleFlightCheck = useFreeAssemblyStore((state) => state.toggleFlightCheck);
  const togglePower = useFreeAssemblyStore((state) => state.togglePower);
  const confirmMotorDirection = useFreeAssemblyStore((state) => state.confirmMotorDirection);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const equipment = useFreeAssemblyStore((state) => state.equipment);
  const compatibilityReason = getPowerCompatibilityReason(getPowerSpecs(equipment));
  const missing = getMissingDroneParts(assembly).filter((id) => !isPropellerPartId(id));
  const propellersOn = anyPropellerInstalled(assembly);
  const propellersSecured = arePropellersSecured(assembly);
  const propellersLeft = PROPELLER_PART_IDS.filter((id) => !assembly.parts[id].installed || !assembly.parts[id].fastenersInstalled).length;
  const missingWires = getMissingDroneWires(assembly);
  const missingRouting = getMissingRoutedWires(assembly);
  const stackDocked = [...stackLayers.upper, ...stackLayers.lower].every((value) => value === 0);
  const powerSafetyReason = getPowerSafetyBlockReason(assembly);
  const assemblyComplete = missing.length === 0 && isDroneWiringComplete(assembly) && isDroneRoutingComplete(assembly) && isStackSecured(assembly) && stackDocked && isFrameClosed(assembly) && powerSafetyReason === null;
  const ready = stackDocked && canPowerDrone(assembly);
  const flightReady = isDroneFlightReady(assembly);
  const flightCheckCount = FLIGHT_CHECK_IDS.filter((id) => assembly.flightChecks[id]).length;
  const checklistVisible = propellersSecured && assembly.powerTested && !assembly.poweredOn;

  return (
    <section className="panel preflight-panel" aria-labelledby="preflight-title" data-flight-ready={flightReady} data-flight-check-count={flightCheckCount}>
      <div className="panel-heading">
        <h2 id="preflight-title">{propellersOn ? "Предполётный чек-лист" : "Перед включением"}</h2>
        <ShieldCheck size={18} aria-hidden="true" />
      </div>
      <div className={flightReady ? "propeller-warning flight-ready" : "propeller-warning"}>
        {flightReady ? <ShieldCheck size={17} /> : <TriangleAlert size={17} />}
        <span>{flightReady
          ? "Дрон собран и готов к предполётной подготовке. Включение на рабочем столе заблокировано."
          : propellersOn
            ? propellersSecured ? "Пропеллеры установлены. Подтвердите каждый пункт перед запуском." : "Установите все четыре пропеллера и затяните гайки. Включение на столе уже запрещено."
            : "Пропеллеры не установлены. Рабочая зона свободна."}</span>
      </div>
      {checklistVisible ? (
        <div className="preflight-checks flight-checklist" aria-label="Предполётные проверки">
          {FLIGHT_CHECK_IDS.map((id) => {
            const content = FLIGHT_CHECK_CONTENT[id];
            const Icon = content.icon;
            const checked = assembly.flightChecks[id];
            return (
              <label key={id} className={checked ? "preflight-check complete" : "preflight-check"}>
                <Icon size={18} aria-hidden="true" />
                <span><strong>{content.label}</strong><small>{content.description}</small></span>
                <Checkbox checked={checked} onCheckedChange={() => toggleFlightCheck(id)} data-flight-check={id}>
                  <CheckboxIndicator><Check size={17} aria-hidden="true" /></CheckboxIndicator>
                </Checkbox>
              </label>
            );
          })}
        </div>
      ) : (
        <div className="preflight-checks">
          <label className={assembly.polarityChecked ? "preflight-check complete" : "preflight-check"}>
            <PlugZap size={18} aria-hidden="true" />
            <span><strong>Полярность и питание</strong><small>XT60, BAT+/BAT− и вход FC</small></span>
            <Checkbox
              checked={assembly.polarityChecked}
              onCheckedChange={() => completeCheck("polarity")}
              disabled={!assemblyComplete || assembly.poweredOn || propellersOn}
              readOnly={assembly.polarityChecked}
            >
              <CheckboxIndicator><Check size={17} aria-hidden="true" /></CheckboxIndicator>
            </Checkbox>
          </label>
          <label className={assembly.continuityChecked ? "preflight-check complete" : "preflight-check"}>
            <Cable size={18} aria-hidden="true" />
            <span><strong>КЗ и первое включение</strong><small>Мультиметр проверен, дымник подготовлен</small></span>
            <Checkbox
              checked={assembly.continuityChecked}
              onCheckedChange={() => completeCheck("continuity")}
              disabled={!assemblyComplete || assembly.poweredOn || propellersOn}
              readOnly={assembly.continuityChecked}
            >
              <CheckboxIndicator><Check size={17} aria-hidden="true" /></CheckboxIndicator>
            </Checkbox>
          </label>
          {assembly.poweredOn && (
            <Button
              className={assembly.powerTested ? "preflight-check complete" : "preflight-check"}
              onClick={() => confirmMotorDirection()}
              disabled={assembly.powerTested}
              data-motor-direction-check
            >
              <RotateCw size={18} aria-hidden="true" />
              <span>
                <strong>Направление вращения моторов сверено</strong>
                <small>Без пропеллеров по очереди раскрутите моторы и сравните со схемой. Неверное направление меняют в настройках ESC сейчас: с винтами дрон перевернётся на взлёте.</small>
              </span>
              {assembly.powerTested && <Check size={17} aria-hidden="true" />}
            </Button>
          )}
        </div>
      )}

      <p className="preflight-readiness" aria-live="polite">
        {assembly.poweredOn && !assembly.powerTested
          ? "Аккумулятор подключён. Сверьте направление вращения моторов, затем отключите аккумулятор."
          : assembly.poweredOn
          ? "Пробное включение выполнено. Отключите аккумулятор перед установкой пропеллеров или демонтажем."
          : propellersOn && !propellersSecured
            ? `Осталось установить пропеллеров и затянуть гаек: ${propellersLeft}.`
          : flightReady
            ? "Все четыре пункта подтверждены. Аккумулятор отключён, дрон собран и готов к предполётной подготовке."
            : checklistVisible
              ? `Осталось подтвердить пунктов: ${FLIGHT_CHECK_IDS.length - flightCheckCount}. Пункты можно перепроверить и отменить повторным нажатием.`
              : !stackDocked && isStackInstalled(assembly)
                ? "Платы разведены для осмотра. Состыкуйте стек перед проверками и включением."
                : missing.length > 0
                  ? `Осталось установить: ${missing.map((id) => PART_CONTENT[id].label).join(", ")}.`
                  : missingWires.length > 0
                    ? `Осталось вручную подключить и припаять проводов: ${missingWires.length}.`
                    : missingRouting.length > 0
                      ? `Осталось уложить и зафиксировать проводов: ${missingRouting.length}.`
                      : !isFrameClosed(assembly)
                        ? "Установите крепёж верхней пластины в её карточке."
                        : powerSafetyReason
                          ? describeBlockReason(powerSafetyReason, mode)
                          : assembly.powerTested
                        ? "Пробное включение выполнено, аккумулятор отключён. Теперь установите пропеллеры."
                        : ready && compatibilityReason
                          ? describeBlockReason(compatibilityReason, mode)
                        : ready
                          ? "Сборка, укладка и проверки завершены. Можно выполнять пробное включение."
                          : "Все узлы и провода подключены. Выполните обе электрические проверки."}
      </p>
      <Button
        className={assembly.poweredOn ? "primary-action power-off" : "primary-action"}
        data-variant={assembly.poweredOn ? "destructive" : "solid"}
        onClick={togglePower}
        disabled={propellersOn || (!ready && !assembly.poweredOn)}
      >
        <Power size={18} />
        {assembly.poweredOn ? "Отключить аккумулятор" : propellersOn ? "Включение на столе запрещено" : "Подключить аккумулятор"}
      </Button>
    </section>
  );
}
