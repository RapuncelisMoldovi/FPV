import { Layers3 } from "./icons";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { VTX_PROTOCOL_LABELS } from "../../../features/free-assembly/compatibility.js";
import { FLIGHT_STACKS, getFlightStack, type StackId } from "../config/flight-stacks";
import { useStackStore } from "../store/stack-store";

interface StackSelectorProps {
  stackId?: StackId;
  onStackChange?: (id: StackId) => void;
}

export function StackSelector({ stackId, onStackChange }: StackSelectorProps) {
  const globalStackId = useStackStore((state) => state.selectedStackId);
  const selectGlobalStack = useStackStore((state) => state.selectStack);
  const selectedStackId = stackId ?? globalStackId;
  const selectStack = onStackChange ?? selectGlobalStack;
  const selected = getFlightStack(selectedStackId);

  return (
    <section className="stack-selector" aria-labelledby="stack-selector-title">
      <div className="stack-selector-heading">
        <div>
          <span className="mono-label">ОБОРУДОВАНИЕ</span>
          <h2 id="stack-selector-title">Выберите стек полётного контроллера</h2>
        </div>
        <span className="stack-format"><Layers3 size={15} /> FC + ESC · 30.5 × 30.5</span>
      </div>
      <RadioGroup
        className="stack-options"
        aria-label="Модель стека"
        value={selectedStackId}
        onValueChange={(next) => { if (next) selectStack(next as StackId); }}
      >
        {FLIGHT_STACKS.map((stack) => (
          <label className="stack-option" key={stack.id}>
            <Radio value={stack.id}>
              <RadioIndicator />
            </Radio>
            <span className="stack-option-copy">
              <span className="stack-brand">{stack.brand}</span>
              <strong>{stack.model}</strong>
              <span className="stack-esc">{stack.escName}</span>
              <span className="stack-rating">{stack.current} · {stack.voltage} · {VTX_PROTOCOL_LABELS[stack.vtxProtocol]}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
      <div className="selected-stack-specs" aria-live="polite">
        <span><small>FC</small>{selected.fcName} · {selected.mcu}</span>
        <span><small>Гироскоп</small>{selected.gyro}</span>
        <span><small>Blackbox</small>{selected.blackbox}</span>
        <a href={selected.sourceUrl} target="_blank" rel="noreferrer">Официальная схема</a>
      </div>
    </section>
  );
}
