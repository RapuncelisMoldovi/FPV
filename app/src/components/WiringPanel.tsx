import { Cable, Check, CircleHelp, Flame, Network, Shrink } from "./icons";
import { Button } from "@ui-sdk/react/button";
import { Toggle, ToggleIcon } from "@ui-sdk/react/toggle";
import { ChoiceSelect } from "./choice-select";
import { useMemo, useState } from "react";
import { getFlightStack } from "../config/flight-stacks";
import {
  POLARITIES,
  getCapacitorInsulationBlockReason,
  getXt60LeadContact,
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
        <div>
          <span>1. Узел дрона</span>
          <ChoiceSelect
            label="Узел для подключения проводов"
            value={partId}
            onValueChange={(next) => { if (next) setWiringPartId(next as SolderablePartId); }}
            options={PART_ORDER.map((id) => {
              const available = id === "xt60"
                ? assembly.parts["stack.esc"].installed
                : wires.some((wire) => wire.partId === id && isDroneWireOwnerInstalled(assembly, wire.id));
              return { value: id, label: `${WIRING_PART_LABELS[id]}${available ? "" : " — не установлен"}`, disabled: !available };
            })}
          />
        </div>
        <div>
          <span>2. Провод и сигнал</span>
          <ChoiceSelect
            label="Провод для подключения"
            value={selectedWireId ?? ""}
            onValueChange={(next) => selectWire(next || null)}
            options={[
              { value: "", label: "Выберите провод" },
              ...partWires.map((wire) => ({
                value: wire.id,
                label: `${wire.signal}${assembly.solderedWires[wire.id] ? " · припаян" : ""}`,
              })),
            ]}
          />
        </div>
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
          <Button
            className={assembly.xt60.heatshrinkFitted ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={fitXt60Heatshrink}
            disabled={assembly.xt60.heatshrinkFitted}
          >
            <Shrink size={17} /> {assembly.xt60.heatshrinkFitted ? "Термоусадка надета на провода" : "Надеть термоусадку на провода"}
          </Button>
          {POLARITIES.map((lead) => {
            const soldered = assembly.xt60.connector[lead];
            const contact = getXt60LeadContact(assembly, lead);
            const name = lead === "positive" ? "красный провод" : "чёрный провод";
            return (
              <div className="power-lead-row" key={lead} data-lead={lead} data-soldered={soldered} data-contact={contact ?? ""}>
                <ChoiceSelect
                  label={`Контакт XT60: ${name}`}
                  value={contact ?? xt60Contacts[lead]}
                  onValueChange={(next) => setXt60Contacts({ ...xt60Contacts, [lead]: next as Polarity | "" })}
                  disabled={soldered}
                  options={[
                    { value: "", label: "Контакт разъёма" },
                    { value: "positive", label: "Контакт «+»" },
                    { value: "negative", label: "Контакт «−»" },
                  ]}
                />
                <Button
                  className="secondary-action"
                  onClick={() => { if (xt60Contacts[lead]) solderXt60Lead(lead, xt60Contacts[lead]); }}
                  disabled={soldered || !xt60Contacts[lead]}
                  aria-label={`Припаять ${name} к XT60`}
                >
                  <Flame size={15} /> <span>{soldered ? "Припаян" : "Припаять"}</span>
                </Button>
              </div>
            );
          })}
          <Button
            className={assembly.xt60.insulated ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={insulateXt60}
            disabled={assembly.xt60.insulated || !POLARITIES.every((lead) => assembly.xt60.connector[lead])}
          >
            <Shrink size={17} /> {assembly.xt60.insulated ? "Контакты закрыты термоусадкой" : "Закрыть контакты термоусадкой"}
          </Button>
          {POLARITIES.some((lead) => assembly.xt60.connector[lead]) && (
            <Button className="secondary-action power-lead-desolder" onClick={desolderXt60} disabled={assembly.poweredOn}>
              Отпаять провода от XT60
            </Button>
          )}
        </div>
      )}
      {partId === "capacitor" && assembly.parts.capacitor.installed && (
        <div className="power-lead-steps" role="group" aria-label="Изоляция конденсатора" data-insulated={assembly.capacitorInsulated}>
          <span className="wire-step-label">Выводы конденсатора</span>
          <Button
            className={assembly.capacitorInsulated ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={insulateCapacitor}
            disabled={assembly.capacitorInsulated || getCapacitorInsulationBlockReason(assembly) !== null}
          >
            <Shrink size={17} /> {assembly.capacitorInsulated ? "Выводы конденсатора изолированы" : "Изолировать выводы конденсатора"}
          </Button>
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
          <div className="wire-target-select">
            <span>3. Площадка назначения</span>
            <ChoiceSelect
              label="Площадка для подключения"
              value={pendingTarget ? droneTargetKey(pendingTarget) : ""}
              onValueChange={(next) => {
                const target = targets.find((item) => droneTargetKey(item) === next);
                if (target) selectWiringTarget(target);
              }}
              disabled={selectedSoldered}
              options={[
                { value: "", label: "Выберите по маркировке" },
                ...targets.map((target) => ({ value: droneTargetKey(target), label: getDroneTargetLabel(target) })),
              ]}
            />
          </div>
          <p className="wire-scene-hint"><Cable size={14} /> Наведите на площадку в сцене, чтобы прочитать маркировку, и кликните её.</p>
          <Button className="primary-action solder-wire-action" onClick={solderSelectedWire} disabled={selectedSoldered} data-variant="solid">
            <Flame size={18} /> {selectedSoldered ? "Провод припаян" : `Припаять ${selectedWire.signal}`}
          </Button>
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
      <Toggle
        className={schemeVisible ? "secondary-action scheme-toggle complete" : "secondary-action scheme-toggle"}
        pressed={schemeVisible}
        onPressedChange={() => toggleScheme()}
        disabled={solderedCount === 0}
        aria-label="Схема соединений"
        title={schemeVisible ? "Скрыть подписи пайки" : "Подписать все пайки на плате"}
      >
        <ToggleIcon><Network size={16} /></ToggleIcon>
        <span>{`Схема соединений (${solderedCount})`}</span>
      </Toggle>
    </section>
  );
}
