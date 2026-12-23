import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Input } from "@ui-sdk/react/input";
import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import {
  BETAFLIGHT_TABS,
  BETAFLIGHT_TAB_DESCRIPTIONS,
  BETAFLIGHT_TAB_LABELS,
  CLI_COMMANDS,
  FAILSAFE_DELAYS,
  FAILSAFE_PROCEDURES,
  FAILSAFE_PROCEDURE_LABELS,
  FAILSAFE_STAGES,
  FAILSAFE_STAGE_LABELS,
  MOTOR_DIRECTIONS,
  MOTOR_DIRECTION_LABELS,
  MOTOR_ORDERS,
  MOTOR_ORDER_LABELS,
  MOTOR_PROTOCOLS,
  MOTOR_PROTOCOL_LABELS,
  OSD_ELEMENTS,
  RECEIVER_PROTOCOLS,
  RECEIVER_PROTOCOL_LABELS,
  UART_FUNCTIONS,
  UART_FUNCTION_LABELS,
  UART_IDS,
  VTX_BANDS,
  VTX_POWERS,
  VTX_PROTOCOLS,
  VTX_PROTOCOL_LABELS,
  evaluateBetaflightSetup,
  getCliOutput,
  getSignalPathStatus,
  getTabIssues,
  type BetaflightIssue,
  type BetaflightTab,
  type CliCommand,
  type UartFunction,
} from "../../../features/betaflight/betaflight.js";
import {
  FIRMWARE_STEPS,
  FIRMWARE_STEP_DESCRIPTIONS,
  FIRMWARE_STEP_LABELS,
  FIRMWARE_TARGETS,
  FIRMWARE_TARGET_LABELS,
  evaluateFirmware,
  type FirmwareTarget,
} from "../../../features/betaflight/firmware.js";
import { useBetaflightStore, type BetaflightMode } from "../store/betaflight-store";
import { ChoiceSelect } from "./choice-select";
import { SignalPathDiagram } from "./SignalPathDiagram";
import {
  Cable,
  Check,
  Cpu,
  ListChecks,
  Radio,
  RotateCcw,
  Settings2,
  ShieldCheck,
  TriangleAlert,
  Video,
  Wrench,
  type AppIcon,
} from "./icons";

const TAB_ICONS: Record<BetaflightTab, AppIcon> = {
  ports: Cable,
  receiver: Radio,
  modes: Settings2,
  failsafe: ShieldCheck,
  motors: RotateCcw,
  osd: ListChecks,
  vtx: Video,
  cli: Wrench,
  firmware: Cpu,
};

const UART_FUNCTION_OPTIONS = UART_FUNCTIONS.map((fn) => ({ value: fn, label: UART_FUNCTION_LABELS[fn] }));
const RECEIVER_PROTOCOL_OPTIONS = RECEIVER_PROTOCOLS.map((protocol) => ({ value: protocol, label: RECEIVER_PROTOCOL_LABELS[protocol] }));
const SERIAL_PORT_OPTIONS = [
  { value: "none", label: "Не выбран" },
  ...UART_IDS.map((uart) => ({ value: uart, label: uart })),
];
const CHANNEL_MAP_OPTIONS = [
  { value: "AETR", label: "AETR · ELRS" },
  { value: "TAER", label: "TAER · TBS" },
];
const ARM_AUX_OPTIONS = [
  { value: "AUX1", label: "AUX1" },
  { value: "AUX2", label: "AUX2" },
  { value: "AUX3", label: "AUX3" },
  { value: "none", label: "Не назначен" },
];
const ANGLE_AUX_OPTIONS = [
  { value: "AUX2", label: "AUX2" },
  { value: "AUX3", label: "AUX3" },
  { value: "none", label: "Не назначен" },
];
const ARM_RANGE_OPTIONS = [
  { value: "high", label: "Верхний диапазон" },
  { value: "low", label: "Нижний диапазон" },
];
const FAILSAFE_STAGE_OPTIONS = FAILSAFE_STAGES.map((stage) => ({ value: stage, label: FAILSAFE_STAGE_LABELS[stage] }));
const FAILSAFE_DELAY_OPTIONS = FAILSAFE_DELAYS.map((delay) => ({ value: String(delay), label: `${String(delay).replace(".", ",")} с` }));
const FAILSAFE_PROCEDURE_OPTIONS = FAILSAFE_PROCEDURES.map((procedure) => ({ value: procedure, label: FAILSAFE_PROCEDURE_LABELS[procedure] }));
const MOTOR_PROTOCOL_OPTIONS = MOTOR_PROTOCOLS.map((protocol) => ({ value: protocol, label: MOTOR_PROTOCOL_LABELS[protocol] }));
const MOTOR_ORDER_OPTIONS = MOTOR_ORDERS.map((order) => ({ value: order, label: MOTOR_ORDER_LABELS[order] }));
const MOTOR_DIRECTION_OPTIONS = MOTOR_DIRECTIONS.map((direction) => ({ value: direction, label: MOTOR_DIRECTION_LABELS[direction] }));
const VTX_PROTOCOL_OPTIONS = VTX_PROTOCOLS.map((protocol) => ({ value: protocol, label: VTX_PROTOCOL_LABELS[protocol] }));
const VTX_BAND_OPTIONS = VTX_BANDS.map((band) => ({ value: band, label: `Band ${band}` }));
const VTX_CHANNEL_OPTIONS = Array.from({ length: 8 }, (_, index) => ({ value: String(index + 1), label: `Канал ${index + 1}` }));
const VTX_POWER_OPTIONS = VTX_POWERS.map((power) => ({ value: power, label: `${power} мВт` }));
const FIRMWARE_TARGET_OPTIONS = [
  { value: "none", label: "Не выбран" },
  ...FIRMWARE_TARGETS.map((target) => ({ value: target, label: FIRMWARE_TARGET_LABELS[target] })),
];

export function BetaflightWorkspace() {
  const setup = useBetaflightStore((state) => state.setup);
  const activeTab = useBetaflightStore((state) => state.activeTab);
  const mode = useBetaflightStore((state) => state.mode);
  const checked = useBetaflightStore((state) => state.checked);
  const setActiveTab = useBetaflightStore((state) => state.setActiveTab);
  const setMode = useBetaflightStore((state) => state.setMode);
  const reset = useBetaflightStore((state) => state.reset);
  const check = useBetaflightStore((state) => state.check);
  const evaluation = evaluateBetaflightSetup(setup);
  const signalStatus = getSignalPathStatus(setup);
  const showStatus = mode === "training" || checked;
  const showHints = mode === "training";
  const showIssues = showStatus;
  const activeIssues = getTabIssues(evaluation, activeTab);
  const errorCount = evaluation.issues.filter((issue) => issue.severity === "error").length;
  const warningCount = evaluation.issues.filter((issue) => issue.severity === "warning").length;

  return (
    <main id="main-content" className="quiz-workspace betaflight-workspace" aria-labelledby="betaflight-title">
      <header className="quiz-workspace-heading">
        <div className="lesson-code">ДОПОЛНИТЕЛЬНЫЙ МОДУЛЬ · НАСТРОЙКА</div>
        <h1 id="betaflight-title" tabIndex={-1}>Betaflight-тренажёр</h1>
        <p>Учебная модель настройки полётного контроллера: порты, приёмник, режимы, failsafe, моторы, OSD, видеопередатчик и CLI. Настройте разделы и проверьте готовность к полёту.</p>
      </header>

      <div className="betaflight-toolbar">
        <SegmentedControl
          className="betaflight-mode"
          aria-label="Режим настройки"
          value={mode}
          onValueChange={(next) => { if (next === "training" || next === "exam") setMode(next as BetaflightMode); }}
        >
          <SegmentedControlIndicator />
          <SegmentedControlItem value="training">Тренировка</SegmentedControlItem>
          <SegmentedControlItem value="exam">Экзамен</SegmentedControlItem>
        </SegmentedControl>
        <div className="betaflight-status" data-betaflight-ready={showStatus ? evaluation.ready : undefined} data-completed-tabs={showStatus ? evaluation.completedTabs : undefined}>
          {showStatus ? (
            <>
              <span>Готовность: {evaluation.completedTabs}/{evaluation.totalTabs}</span>
              <div className="betaflight-progress" aria-hidden="true">
                <span style={{ width: `${(evaluation.completedTabs / evaluation.totalTabs) * 100}%` }} />
              </div>
            </>
          ) : (
            <span>Проверка не выполнена</span>
          )}
        </div>
        <Button className="secondary-action" onClick={reset}>
          <RotateCcw size={15} aria-hidden="true" /> <span>Сбросить</span>
        </Button>
        <Button className="primary-action" data-variant="accent" onClick={check} data-betaflight-check>
          <ShieldCheck size={17} aria-hidden="true" /> <span>Проверить настройки</span>
        </Button>
      </div>

      <div className="betaflight-layout">
        <section className="betaflight-main" aria-label="Настройки Betaflight">
          <Tabs
            value={activeTab}
            onValueChange={(next) => { if (isBetaflightTab(next)) setActiveTab(next); }}
          >
            <TabsList className="betaflight-tabs" aria-label="Разделы Betaflight">
              {BETAFLIGHT_TABS.map((tab) => {
                const Icon = TAB_ICONS[tab];
                const status = evaluation.tabStatus[tab];
                return (
                  <TabsTab key={tab} value={tab} data-betaflight-tab={tab} data-tab-status={showStatus ? status : "hidden"}>
                    <Icon size={15} aria-hidden="true" />
                    <span>{BETAFLIGHT_TAB_LABELS[tab]}</span>
                    {showStatus && <small className={status}>{status === "ok" ? "✓" : "!"}</small>}
                  </TabsTab>
                );
              })}
            </TabsList>
            {BETAFLIGHT_TABS.map((tab) => (
              <TabsPanel key={tab} value={tab}>
                <div className="betaflight-panel" data-betaflight-panel={tab}>
                  <div className="betaflight-panel-heading">
                    <h2>{BETAFLIGHT_TAB_LABELS[tab]}</h2>
                    {showHints && <p>{BETAFLIGHT_TAB_DESCRIPTIONS[tab]}</p>}
                  </div>
                  {renderTab(tab, showHints, showStatus)}
                  {showIssues && activeIssues.length > 0 && <IssueList issues={activeIssues} mode={mode} />}
                  {showIssues && activeIssues.length === 0 && (
                    <p className="betaflight-ok" role="status"><Check size={15} aria-hidden="true" /> Раздел настроен.</p>
                  )}
                </div>
              </TabsPanel>
            ))}
          </Tabs>
        </section>

        <aside className="betaflight-aside">
          {showStatus ? (
            <SignalPathDiagram status={signalStatus} />
          ) : (
            <section className="signal-path signal-path-hidden" aria-labelledby="signal-path-hidden-title">
              <div className="panel-heading"><h2 id="signal-path-hidden-title">Тракт сигнала</h2></div>
              <p>В экзамене схема скрыта до проверки настроек.</p>
            </section>
          )}
          <section className="betaflight-summary" aria-labelledby="betaflight-summary-title">
            <div className="panel-heading"><h2 id="betaflight-summary-title">Проверка</h2></div>
            {!showStatus ? (
              <p>Нажмите «Проверить настройки», чтобы увидеть результат. В экзамене подсказки скрыты.</p>
            ) : evaluation.ready ? (
              <p className="betaflight-ready" role="status"><ShieldCheck size={16} aria-hidden="true" /> Все разделы настроены: дрон готов к проверке без пропеллеров.</p>
            ) : (
              <>
                <p>Осталось разделов: {evaluation.totalTabs - evaluation.completedTabs}. Ошибок: {errorCount}, предупреждений: {warningCount}.</p>
                <p className="betaflight-summary-note">Исправляйте разделы по одному: после изменений проверка обновляется автоматически.</p>
              </>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}

function renderTab(tab: BetaflightTab, showHints: boolean, showStatus: boolean) {
  switch (tab) {
    case "ports": return <PortsTab showHints={showHints} />;
    case "receiver": return <ReceiverTab showHints={showHints} />;
    case "modes": return <ModesTab showHints={showHints} />;
    case "failsafe": return <FailsafeTab showHints={showHints} />;
    case "motors": return <MotorsTab showHints={showHints} />;
    case "osd": return <OsdTab showHints={showHints} />;
    case "vtx": return <VtxTab showHints={showHints} />;
    case "cli": return <CliTab showHints={showHints} showStatus={showStatus} />;
    case "firmware": return <FirmwareTab showHints={showHints} showStatus={showStatus} />;
  }
}

function PortsTab({ showHints }: { showHints: boolean }) {
  const setup = useBetaflightStore((state) => state.setup);
  const setUartFunction = useBetaflightStore((state) => state.setUartFunction);
  return (
    <div className="betaflight-rows">
      {UART_IDS.map((uart) => (
        <div className="betaflight-row" key={uart} data-uart={uart}>
          <span className="betaflight-row-label">{uart}</span>
          <ChoiceSelect
            label={`Функция ${uart}`}
            value={setup.ports[uart]}
            onValueChange={(next) => setUartFunction(uart, next as UartFunction)}
            options={UART_FUNCTION_OPTIONS}
          />
        </div>
      ))}
      {showHints && <p className="betaflight-note">USB VCP не трогайте: он нужен для подключения к конфигуратору. Один UART — одна функция.</p>}
    </div>
  );
}

function ReceiverTab({ showHints }: { showHints: boolean }) {
  const receiver = useBetaflightStore((state) => state.setup.receiver);
  const setReceiver = useBetaflightStore((state) => state.setReceiver);
  return (
    <div className="betaflight-form">
      <div className="betaflight-field">
        <span>Протокол приёмника</span>
        <ChoiceSelect
          label="Протокол приёмника"
          value={receiver.protocol}
          onValueChange={(next) => setReceiver({ protocol: next as typeof receiver.protocol })}
          options={RECEIVER_PROTOCOL_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>UART приёмника</span>
        <ChoiceSelect
          label="UART приёмника"
          value={receiver.serialRxPort}
          onValueChange={(next) => setReceiver({ serialRxPort: next as typeof receiver.serialRxPort })}
          options={SERIAL_PORT_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Карта каналов</span>
        <ChoiceSelect
          label="Карта каналов"
          value={receiver.channelMap}
          onValueChange={(next) => setReceiver({ channelMap: next as typeof receiver.channelMap })}
          options={CHANNEL_MAP_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Бинд-фраза</span>
        <Input
          aria-label="Бинд-фраза"
          value={receiver.bindPhrase}
          onValueChange={(value) => setReceiver({ bindPhrase: value })}
        />
      </div>
      <label className="betaflight-check">
        <Checkbox
          checked={receiver.modelMatch}
          onCheckedChange={(checked) => setReceiver({ modelMatch: checked === true })}
          aria-label="Model Match"
        >
          <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
        </Checkbox>
        <span>
          <strong>Model Match</strong>
          {showHints && <small>Model ID должен совпадать на пульте и приёмнике.</small>}
        </span>
      </label>
    </div>
  );
}

function ModesTab({ showHints }: { showHints: boolean }) {
  const modes = useBetaflightStore((state) => state.setup.modes);
  const setModes = useBetaflightStore((state) => state.setModes);
  return (
    <div className="betaflight-form">
      <div className="betaflight-field">
        <span>ARM</span>
        <ChoiceSelect
          label="Тумблер ARM"
          value={modes.armAux}
          onValueChange={(next) => setModes({ armAux: next as typeof modes.armAux })}
          options={ARM_AUX_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Диапазон ARM</span>
        <ChoiceSelect
          label="Диапазон ARM"
          value={modes.armRange}
          onValueChange={(next) => setModes({ armRange: next as typeof modes.armRange })}
          options={ARM_RANGE_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Режим Angle</span>
        <ChoiceSelect
          label="Тумблер Angle"
          value={modes.angleAux}
          onValueChange={(next) => setModes({ angleAux: next as typeof modes.angleAux })}
          options={ANGLE_AUX_OPTIONS}
        />
      </div>
      {showHints && <p className="betaflight-note">ARM — только на верхний диапазон тумблера. Angle удобно назначить на AUX2 для первого полёта.</p>}
    </div>
  );
}

function FailsafeTab({ showHints }: { showHints: boolean }) {
  const failsafe = useBetaflightStore((state) => state.setup.failsafe);
  const setFailsafe = useBetaflightStore((state) => state.setFailsafe);
  return (
    <div className="betaflight-form">
      <div className="betaflight-field">
        <span>Stage 2</span>
        <ChoiceSelect
          label="Failsafe Stage 2"
          value={failsafe.stage}
          onValueChange={(next) => setFailsafe({ stage: next as typeof failsafe.stage })}
          options={FAILSAFE_STAGE_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Задержка</span>
        <ChoiceSelect
          label="Задержка failsafe"
          value={String(failsafe.delaySeconds)}
          onValueChange={(next) => setFailsafe({ delaySeconds: Number(next) })}
          options={FAILSAFE_DELAY_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Процедура</span>
        <ChoiceSelect
          label="Процедура failsafe"
          value={failsafe.procedure}
          onValueChange={(next) => setFailsafe({ procedure: next as typeof failsafe.procedure })}
          options={FAILSAFE_PROCEDURE_OPTIONS}
        />
      </div>
      {showHints && <p className="betaflight-note">Для FPV без GPS используйте Stage 2 Drop, задержку 0,5–1 с и автоматический переход.</p>}
    </div>
  );
}

function MotorsTab({ showHints }: { showHints: boolean }) {
  const motors = useBetaflightStore((state) => state.setup.motors);
  const setMotors = useBetaflightStore((state) => state.setMotors);
  return (
    <div className="betaflight-form">
      <div className="betaflight-field">
        <span>Протокол ESC</span>
        <ChoiceSelect
          label="Протокол моторов"
          value={motors.protocol}
          onValueChange={(next) => setMotors({ protocol: next as typeof motors.protocol })}
          options={MOTOR_PROTOCOL_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Порядок моторов</span>
        <ChoiceSelect
          label="Порядок моторов"
          value={motors.order}
          onValueChange={(next) => setMotors({ order: next as typeof motors.order })}
          options={MOTOR_ORDER_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Направление</span>
        <ChoiceSelect
          label="Направление моторов"
          value={motors.direction}
          onValueChange={(next) => setMotors({ direction: next as typeof motors.direction })}
          options={MOTOR_DIRECTION_OPTIONS}
        />
      </div>
      <label className="betaflight-check">
        <Checkbox
          checked={motors.bidirectionalDshot}
          onCheckedChange={(checked) => setMotors({ bidirectionalDshot: checked === true })}
          aria-label="Bidirectional DShot"
        >
          <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
        </Checkbox>
        <span>
          <strong>Bidirectional DShot</strong>
          {showHints && <small>Нужен для телеметрии ESC и RPM-фильтра.</small>}
        </span>
      </label>
      {showHints && <p className="betaflight-note">После настройки проверьте порядок и направление моторов без пропеллеров.</p>}
    </div>
  );
}

function OsdTab({ showHints }: { showHints: boolean }) {
  const osd = useBetaflightStore((state) => state.setup.osd);
  const toggleOsdElement = useBetaflightStore((state) => state.toggleOsdElement);
  return (
    <div className="betaflight-form">
      <div className="betaflight-osd-list" role="group" aria-label="Элементы OSD">
        {OSD_ELEMENTS.map((element) => {
          const checked = osd.elements.includes(element.id);
          return (
            <label className="betaflight-check" key={element.id} data-osd-element={element.id}>
              <Checkbox
                checked={checked}
                onCheckedChange={() => toggleOsdElement(element.id)}
                aria-label={element.label}
              >
                <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
              </Checkbox>
              <span><strong>{element.label}</strong></span>
            </label>
          );
        })}
      </div>
      <div className="osd-preview" aria-label="Предпросмотр OSD">
        <span className="osd-preview-label">OSD</span>
        {osd.elements.length === 0 ? <span className="osd-preview-empty">Элементы не выбраны</span> : osd.elements.map((id) => (
          <span key={id} className="osd-preview-item">{OSD_ELEMENTS.find((element) => element.id === id)?.label}</span>
        ))}
      </div>
      {showHints && <p className="betaflight-note">Обязательные элементы: напряжение, ток, RSSI, LQ и таймер. Не заполняйте весь экран.</p>}
    </div>
  );
}

function VtxTab({ showHints }: { showHints: boolean }) {
  const vtx = useBetaflightStore((state) => state.setup.vtx);
  const setVtx = useBetaflightStore((state) => state.setVtx);
  return (
    <div className="betaflight-form">
      <div className="betaflight-field">
        <span>Протокол управления</span>
        <ChoiceSelect
          label="Протокол VTX"
          value={vtx.protocol}
          onValueChange={(next) => setVtx({ protocol: next as typeof vtx.protocol })}
          options={VTX_PROTOCOL_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Сетка</span>
        <ChoiceSelect
          label="Сетка VTX"
          value={vtx.band}
          onValueChange={(next) => setVtx({ band: next as typeof vtx.band })}
          options={VTX_BAND_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Канал</span>
        <ChoiceSelect
          label="Канал VTX"
          value={String(vtx.channel)}
          onValueChange={(next) => setVtx({ channel: Number(next) })}
          options={VTX_CHANNEL_OPTIONS}
        />
      </div>
      <div className="betaflight-field">
        <span>Мощность</span>
        <ChoiceSelect
          label="Мощность VTX"
          value={vtx.power}
          onValueChange={(next) => setVtx({ power: next as typeof vtx.power })}
          options={VTX_POWER_OPTIONS}
        />
      </div>
      <label className="betaflight-check">
        <Checkbox
          checked={vtx.tableLoaded}
          onCheckedChange={(checked) => setVtx({ tableLoaded: checked === true })}
          aria-label="Таблица VTX загружена"
        >
          <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
        </Checkbox>
        <span>
          <strong>Таблица VTX загружена</strong>
          {showHints && <small>Каналы и мощности должны совпадать с передатчиком.</small>}
        </span>
      </label>
      <label className="betaflight-check">
        <Checkbox
          checked={vtx.pitMode}
          onCheckedChange={(checked) => setVtx({ pitMode: checked === true })}
          aria-label="Pit Mode"
        >
          <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
        </Checkbox>
        <span>
          <strong>Pit Mode</strong>
          {showHints && <small>Для полёта выключите: иначе передатчик не выйдет на полную мощность.</small>}
        </span>
      </label>
      {showHints && <p className="betaflight-note">Текущий канал: {vtx.band}{vtx.channel} · {vtx.power} мВт. Антенна должна быть прикручена до включения.</p>}
    </div>
  );
}

function CliTab({ showHints, showStatus }: { showHints: boolean; showStatus: boolean }) {
  const cli = useBetaflightStore((state) => state.setup.cli);
  const setup = useBetaflightStore((state) => state.setup);
  const runCliCommand = useBetaflightStore((state) => state.runCliCommand);
  const statusClass = showStatus && cli.saved && !cli.diffStale ? "betaflight-cli-status saved" : "betaflight-cli-status";
  const statusText = !showStatus
    ? "Статус сохранения скрыт до проверки."
    : cli.diffStale
      ? showHints
        ? "Настройки изменились после diff: выполните diff и save заново."
        : "Резервная копия устарела: настройки изменились после diff."
      : cli.saved
        ? "Настройки сохранены командой save."
        : showHints
          ? "Изменения ещё не сохранены: выполните save."
          : "Изменения не сохранены.";
  return (
    <div className="betaflight-form">
      <div className="betaflight-cli-actions" role="group" aria-label="Команды CLI">
        {CLI_COMMANDS.map((command) => (
          <Button
            key={command}
            className="secondary-action"
            onClick={() => runCliCommand(command as CliCommand)}
            data-cli-command={command}
          >
            {command}
          </Button>
        ))}
      </div>
      <div className="betaflight-cli" aria-label="Вывод CLI">
        {cli.commands.length === 0 ? (
          <p className="betaflight-cli-empty">{showHints ? "Команды ещё не выполнялись. Начните с `diff` для резервной копии." : "Команды ещё не выполнялись."}</p>
        ) : cli.commands.map((command) => (
          <div key={command} className="betaflight-cli-entry">
            <span className="betaflight-cli-prompt">$ {command}</span>
            <pre>{cli.outputs?.[command] ?? getCliOutput(command, setup)}</pre>
          </div>
        ))}
      </div>
      <p className={statusClass} role="status">
        {statusText}
      </p>
    </div>
  );
}

function FirmwareTab({ showHints, showStatus }: { showHints: boolean; showStatus: boolean }) {
  const firmware = useBetaflightStore((state) => state.setup.firmware);
  const setFirmware = useBetaflightStore((state) => state.setFirmware);
  const evaluation = evaluateFirmware(firmware);
  const toggle = (key: "backupSaved" | "dfuEntered" | "flashed" | "restored" | "cliChecked" | "powerStable" | "releaseCandidate") => (checked: boolean | "indeterminate") => {
    setFirmware({ [key]: checked === true } as Partial<typeof firmware>);
  };
  return (
    <div className="betaflight-form">
      <div className="betaflight-field">
        <span>Таргет платы</span>
        <ChoiceSelect
          label="Таргет прошивки"
          value={firmware.target}
          onValueChange={(next) => setFirmware({ target: next as FirmwareTarget | "none" })}
          options={FIRMWARE_TARGET_OPTIONS}
        />
      </div>
      <ol className="firmware-steps" aria-label="Этапы прошивки">
        {FIRMWARE_STEPS.map((step) => {
          const status = showStatus ? evaluation.stepStatus[step] : "hidden";
          return (
            <li key={step} className={status} data-firmware-step={step} data-status={status}>
              <span className="firmware-step-number">{FIRMWARE_STEPS.indexOf(step) + 1}</span>
              <div>
                <strong>{FIRMWARE_STEP_LABELS[step]}</strong>
                {showHints && <p>{FIRMWARE_STEP_DESCRIPTIONS[step]}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="betaflight-form">
        <label className="betaflight-check">
          <Checkbox checked={firmware.backupSaved} onCheckedChange={toggle("backupSaved")} aria-label="Резервная копия сохранена">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Резервная копия сохранена</strong>{showHints && <small>Выполните `diff` или `dump` до прошивки.</small>}</span>
        </label>
        <label className="betaflight-check">
          <Checkbox checked={firmware.dfuEntered} onCheckedChange={toggle("dfuEntered")} aria-label="Плата в режиме DFU">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Плата в режиме DFU</strong>{showHints && <small>BOOT, команда `dfu` или кнопка загрузчика.</small>}</span>
        </label>
        <label className="betaflight-check">
          <Checkbox checked={firmware.flashed} onCheckedChange={toggle("flashed")} aria-label="Прошивка записана">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Прошивка записана</strong>{showHints && <small>Таргет выбран вручную, питание не пропадало.</small>}</span>
        </label>
        <label className="betaflight-check">
          <Checkbox checked={firmware.restored} onCheckedChange={toggle("restored")} aria-label="Настройки восстановлены">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Настройки восстановлены</strong>{showHints && <small>Загрузите сохранённый дамп или пресеты.</small>}</span>
        </label>
        <label className="betaflight-check">
          <Checkbox checked={firmware.cliChecked} onCheckedChange={toggle("cliChecked")} aria-label="Ошибки CLI проверены">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Ошибки CLI проверены</strong>{showHints && <small>Подключитесь и проверьте вывод после загрузки настроек.</small>}</span>
        </label>
        <label className="betaflight-check">
          <Checkbox checked={firmware.powerStable} onCheckedChange={toggle("powerStable")} aria-label="Питание стабильно">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Питание стабильно</strong>{showHints && <small>Не отключайте питание до перезагрузки после прошивки.</small>}</span>
        </label>
        <label className="betaflight-check">
          <Checkbox checked={firmware.releaseCandidate} onCheckedChange={toggle("releaseCandidate")} aria-label="Release candidate">
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span><strong>Release candidate</strong>{showHints && <small>Используйте стабильный релиз, если нет отдельной причины ставить RC.</small>}</span>
        </label>
      </div>
      <p className="betaflight-note">
        {showStatus
          ? `Пройдено этапов: ${evaluation.completedSteps} из ${evaluation.totalSteps}.${showHints ? " После прошивки не отключайте питание до перезагрузки." : ""}`
          : "Результат этапов скрыт до проверки."}
      </p>
    </div>
  );
}

function IssueList({ issues, mode }: { issues: BetaflightIssue[]; mode: BetaflightMode }) {
  return (
    <ul className="betaflight-issues" aria-label="Замечания по разделу">
      {issues.map((issue) => (
        <li key={issue.code} className={issue.severity} data-issue-code={issue.code}>
          <TriangleAlert size={15} aria-hidden="true" />
          <div>
            <strong>{issue.text}</strong>
            {mode === "training" && <p>{issue.fix}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

function isBetaflightTab(value: string | null): value is BetaflightTab {
  return value !== null && BETAFLIGHT_TABS.includes(value as BetaflightTab);
}
