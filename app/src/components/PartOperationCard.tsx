import { Cable, Check, Droplet, Minus, Nut, RotateCw, TriangleAlert, Waves, X } from "lucide-react";
import { DRONE_PART_LABELS, getPartOperation } from "../../../features/free-assembly/free-assembly.js";
import { getOperationContext, useFreeAssemblyStore } from "../store/free-assembly-store";

/** Context card of the active part: its state, one main action and the reason the next step is blocked. */
export function PartOperationCard() {
  const activePartId = useFreeAssemblyStore((state) => state.activePartId);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const selectPart = useFreeAssemblyStore((state) => state.selectPart);
  const runPartOperation = useFreeAssemblyStore((state) => state.runPartOperation);
  const choosePartOption = useFreeAssemblyStore((state) => state.choosePartOption);
  if (!activePartId) return null;
  const { status, action, blockReason, choice, checks } = getPartOperation(assembly, activePartId, getOperationContext(stackLayers));
  const ActionIcon = action?.kind === "rotate" ? RotateCw : action?.kind === "threadlock" ? Droplet : action?.kind === "tuck" ? Cable : action?.kind === "attach" || action?.kind === "detach" ? Waves : Nut;

  return (
    <section
      className="panel part-operation-card"
      aria-labelledby="part-operation-title"
      data-part-id={activePartId}
      data-operation={action?.kind ?? ""}
    >
      <div className="part-operation-heading">
        <h3 id="part-operation-title">{DRONE_PART_LABELS[activePartId]}</h3>
        <button
          type="button"
          className="component-close"
          onClick={() => selectPart(null)}
          aria-label="Закрыть карточку детали"
          title="Закрыть карточку детали"
        >
          <X size={16} />
        </button>
      </div>
      <p className="part-operation-status" aria-live="polite">{status}</p>
      {checks && (
        <ul className="part-operation-checks" aria-label="Проверки монтажа">
          {checks.map((check) => (
            <li key={check.label} className={check.passed ? "passed" : undefined} data-passed={check.passed}>
              {check.passed ? <Check size={13} aria-label="Выполнено" /> : <Minus size={13} aria-label="Не выполнено" />}
              <span>{check.label}</span>
            </li>
          ))}
        </ul>
      )}
      {choice && (
        <div className="part-operation-choice" role="group" aria-label={choice.label}>
          <span>{choice.label}</span>
          <div>
            {choice.options.map((option) => (
              <button
                key={option.id}
                type="button"
                className={choice.selected === option.id ? "selected" : undefined}
                onClick={() => choosePartOption(activePartId, option.id)}
                aria-pressed={choice.selected === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {action && (
        <button type="button" className="part-operation-action" onClick={() => runPartOperation(activePartId)}>
          <ActionIcon size={16} />
          <span>{action.label}</span>
        </button>
      )}
      {blockReason && (
        <p className="part-operation-reason">
          <TriangleAlert size={14} aria-hidden="true" />
          <span>{blockReason}</span>
        </p>
      )}
    </section>
  );
}
