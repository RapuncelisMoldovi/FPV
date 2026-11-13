import { Layers3 } from "lucide-react";
import { FLIGHT_STACKS, getFlightStack, type StackId } from "../config/flight-stacks";
import { useStackStore } from "../store/stack-store";

export function StackSelector() {
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const selectStack = useStackStore((state) => state.selectStack);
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
      <div className="stack-options" role="group" aria-label="Модель стека">
        {FLIGHT_STACKS.map((stack) => (
          <button
            type="button"
            key={stack.id}
            className={selectedStackId === stack.id ? "stack-option active" : "stack-option"}
            onClick={() => selectStack(stack.id as StackId)}
            aria-pressed={selectedStackId === stack.id}
          >
            <span className="stack-brand">{stack.brand}</span>
            <strong>{stack.model}</strong>
            <span className="stack-esc">{stack.escName}</span>
            <span className="stack-rating">{stack.current} · {stack.voltage}</span>
          </button>
        ))}
      </div>
      <div className="selected-stack-specs" aria-live="polite">
        <span><small>FC</small>{selected.fcName} · {selected.mcu}</span>
        <span><small>Гироскоп</small>{selected.gyro}</span>
        <span><small>Blackbox</small>{selected.blackbox}</span>
        <a href={selected.sourceUrl} target="_blank" rel="noreferrer">Официальная схема</a>
      </div>
    </section>
  );
}
