import { Cable, Check, CircleHelp, Flame, Network, Shrink } from "lucide-react";
import { useMemo, useState } from "react";
import { getFlightStack } from "../config/flight-stacks";
import {
  POLARITIES,
  getCapacitorInsulationBlockReason,
  isDroneWireOwnerInstalled,
  isWireRouted,
  type Polarity,
} from "../../../features/free-assembly/free-assembly.js";
import {
  droneTargetKey,
  getDroneTargetLabel,
  getDroneWireDefinitions,
  getSolderedConnections,
  getWireTargetChoices,
  WIRING_PART_LABELS,
  type SolderablePartId,
} from "../config/drone-wiring";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";

const PART_ORDER: SolderablePartId[] = ["motors", "camera", "vtx", "receiver", "capacitor", "xt60"];

export function WiringPanel() {
  const partId = useFreeAssemblyStore((state) => state.wiringPartId);
  const setWiringPartId = useFreeAssemblyStore((state) => state.setWiringPartId);
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const selectedWireId = useFreeAssemblyStore((state) => state.selectedWireId);
  const pendingTarget = useFreeAssemblyStore((state) => state.pendingTarget);
  const feedback = useFreeAssemblyStore((state) => state.wiringFeedback);
  const selectWire = useFreeAssemblyStore((state) => state.selectWire);
  const selectWiringTarget = useFreeAssemblyStore((state) => state.selectWiringTarget);
  const solderSelectedWire = useFreeAssemblyStore((state) => state.solderSelectedWire);
  const fitXt60Heatshrink = useFreeAssemblyStore((state) => state.fitXt60Heatshrink);
  const solderXt60Lead = useFreeAssemblyStore((state) => state.solderXt60Lead);
  const insulateXt60 = useFreeAssemblyStore((state) => state.insulateXt60);
  const desolderXt60 = useFreeAssemblyStore((state) => state.desolderXt60);
  const insulateCapacitor = useFreeAssemblyStore((state) => state.insulateCapacitor);
  const [xt60Contacts, setXt60Contacts] = useState<Record<Polarity, Polarity | "">>({ positive: "", negative: "" });
  const config = getFlightStack(selectedStackId);
  const wires = useMemo(() => getDroneWireDefinitions(config), [config]);
  const selectedWire = wires.find((wire) => wire.id === selectedWireId) ?? null;
  const partWires = wires.filter((wire) => wire.partId === partId && isDroneWireOwnerInstalled(assembly, wire.id));
  const mode = useFreeAssemblyStore((state) => state.mode);
  const isExam = mode === "exam";
  const targets = selectedWire ? getWireTargetChoices(config, selectedWire, !isExam) : [];
  const solderedCount = wires.filter((wire) => assembly.solderedWires[wire.id]).length;
  const routedCount = wires.filter((wire) => isWireRouted(assembly, wire.id)).length;
  const selectedSoldered = selectedWire ? Boolean(assembly.solderedWires[selectedWire.id]) : false;
  const partConnections = getSolderedConnections(config, assembly.solderedWires, partId);
  const schemeVisible = useFreeAssemblyStore((state) => state.schemeVisible);
  const toggleScheme = useFreeAssemblyStore((state) => state.toggleScheme);

  return (
    <section className="panel wiring-panel" aria-labelledby="wiring-title" data-soldered-count={solderedCount} data-routed-count={routedCount}>
      <div className="panel-heading">
        <h2 id="wiring-title">Подключение проводов</h2>
        <span className="mono-label">{solderedCount} / {wires.length}</span>
      </div>
      <p className="free-panel-intro">Выберите провод, самостоятельно найдите площадку по маркировке и припаяйте его.</p>

      <div className="wiring-selectors">
        <label>
          <span>1. Узел дрона</span>
          <select
            aria-label="Узел для подключения проводов"
            value={partId}
            onChange={(event) => setWiringPartId(event.target.value as SolderablePartId)}
          >
            {PART_ORDER.map((id) => {
              const available = id === "xt60"
                ? assembly.parts["stack.esc"].installed
                : wires.some((wire) => wire.partId === id && isDroneWireOwnerInstalled(assembly, wire.id));
              return <option key={id} value={id} disabled={!available}>{WIRING_PART_LABELS[id]}{available ? "" : " — не установлен"}</option>;
            })}
          </select>
        </label>
        <label>
          <span>2. Провод и сигнал</span>
          <select aria-label="Провод для подключения" value={selectedWireId ?? ""} onChange={(event) => selectWire(event.target.value || null)}>
            <option value="">Выберите провод</option>
            {partWires.map((wire) => (
              <option key={wire.id} value={wire.id} data-wire-id={wire.id} data-soldered={Boolean(assembly.solderedWires[wire.id])}>
                {wire.signal}{assembly.solderedWires[wire.id] ? " · припаян" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      {partId === "xt60" && assembly.parts["stack.esc"].installed && (
        <div
          className="power-lead-steps"
          role="group"
          aria-label="Разъём XT60 и термоусадка"
          data-heatshrink={assembly.xt60.heatshrinkFitted}
          data-insulated={assembly.xt60.insulated}
        >
          <span className="wire-step-label">Силовой жгут: разъём XT60</span>
          <button
            type="button"
            className={assembly.xt60.heatshrinkFitted ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={fitXt60Heatshrink}
            disabled={assembly.xt60.heatshrinkFitted}
          >
            <Shrink size={17} /> {assembly.xt60.heatshrinkFitted ? "Термоусадка надета на провода" : "Надеть термоусадку на провода"}
          </button>
          {POLARITIES.map((lead) => {
            const soldered = assembly.xt60.connector[lead];
            const name = lead === "positive" ? "красный провод" : "чёрный провод";
            return (
              <div className="power-lead-row" key={lead} data-lead={lead} data-soldered={soldered}>
                <select
                  aria-label={`Контакт XT60: ${name}`}
                  value={soldered ? lead : xt60Contacts[lead]}
                  onChange={(event) => setXt60Contacts({ ...xt60Contacts, [lead]: event.target.value as Polarity | "" })}
                  disabled={soldered}
                >
                  <option value="">Контакт разъёма</option>
                  <option value="positive">Контакт «+»</option>
                  <option value="negative">Контакт «−»</option>
                </select>
                <button
                  type="button"
                  className="secondary-action"
                  onClick={() => { if (xt60Contacts[lead]) solderXt60Lead(lead, xt60Contacts[lead]); }}
                  disabled={soldered || !xt60Contacts[lead]}
                  aria-label={`Припаять ${name} к XT60`}
                >
                  <Flame size={15} /> {soldered ? "Припаян" : "Припаять"}
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className={assembly.xt60.insulated ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={insulateXt60}
            disabled={assembly.xt60.insulated || !POLARITIES.every((lead) => assembly.xt60.connector[lead])}
          >
            <Shrink size={17} /> {assembly.xt60.insulated ? "Контакты закрыты термоусадкой" : "Закрыть контакты термоусадкой"}
          </button>
          {POLARITIES.some((lead) => assembly.xt60.connector[lead]) && (
            <button type="button" className="secondary-action power-lead-desolder" onClick={desolderXt60} disabled={assembly.poweredOn}>
              Отпаять провода от XT60
            </button>
          )}
        </div>
      )}
      {partId === "capacitor" && assembly.parts.capacitor.installed && (
        <div className="power-lead-steps" role="group" aria-label="Изоляция конденсатора" data-insulated={assembly.capacitorInsulated}>
          <span className="wire-step-label">Выводы конденсатора</span>
          <button
            type="button"
            className={assembly.capacitorInsulated ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={insulateCapacitor}
            disabled={assembly.capacitorInsulated || getCapacitorInsulationBlockReason(assembly) !== null}
          >
            <Shrink size={17} /> {assembly.capacitorInsulated ? "Выводы конденсатора изолированы" : "Изолировать выводы конденсатора"}
          </button>
          {!assembly.capacitorInsulated && <p className="wire-step-hint">Доступно, когда оба вывода припаяны. После изоляции закрепите его вместе с силовым вводом в блоке «Укладка жгутов».</p>}
        </div>
      )}

      {selectedWire ? (
        <div className="wire-connection-workspace" data-selected-wire={selectedWire.id}>
          <div className="wire-signal-heading">
            <span className="wire-color" style={{ backgroundColor: selectedWire.color }} />
            <div><strong>{selectedWire.signal}</strong>{!isExam && <small>{selectedWire.target.board === "fc" ? "Верхняя плата FC" : "Нижняя плата ESC"}</small>}</div>
            {selectedSoldered && <Check size={18} aria-label="Припаяно" />}
          </div>
          <p className="wire-purpose"><CircleHelp size={15} /> <span>{selectedWire.purpose}</span></p>
          <label className="wire-target-select">
            <span>3. Площадка назначения</span>
            <select
              aria-label="Площадка для подключения"
              value={pendingTarget ? droneTargetKey(pendingTarget) : ""}
              onChange={(event) => {
                const target = targets.find((item) => droneTargetKey(item) === event.target.value);
                if (target) selectWiringTarget(target);
              }}
              disabled={selectedSoldered}
            >
              <option value="">Выберите по маркировке</option>
              {targets.map((target) => <option key={droneTargetKey(target)} value={droneTargetKey(target)}>{getDroneTargetLabel(target)}</option>)}
            </select>
          </label>
          <p className="wire-scene-hint"><Cable size={14} /> Наведите на площадку в сцене, чтобы прочитать маркировку, и кликните её.</p>
          <button type="button" className="primary-action solder-wire-action" onClick={solderSelectedWire} disabled={selectedSoldered}>
            <Flame size={18} /> {selectedSoldered ? "Провод припаян" : `Припаять ${selectedWire.signal}`}
          </button>
        </div>
      ) : (
        <p className="wiring-empty">Выберите конкретный провод, чтобы увидеть его назначение и доступные площадки.</p>
      )}

      {feedback && <p className={`wiring-feedback ${feedback.type}`} role="status">{feedback.text}</p>}

      {partConnections.length > 0 && (
        <div className="soldered-connections" aria-label={`Припаяно: ${WIRING_PART_LABELS[partId]}`}>
          <span className="wire-step-label">Припаяно — {WIRING_PART_LABELS[partId]}</span>
          <ul>
            {partConnections.map(({ wire, targetLabel }) => (
              <li key={wire.id} data-soldered-wire={wire.id}>
                <span className="wire-color" style={{ backgroundColor: wire.color }} />
                <span><strong>{wire.signal} → {targetLabel}</strong><small>{wire.purpose}</small></span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <button
        type="button"
        className={schemeVisible ? "secondary-action scheme-toggle complete" : "secondary-action scheme-toggle"}
        onClick={toggleScheme}
        aria-pressed={schemeVisible}
        disabled={solderedCount === 0}
      >
        <Network size={16} /> {schemeVisible ? "Скрыть схему на плате" : `Схема: подписать все пайки (${solderedCount})`}
      </button>
    </section>
  );
}
