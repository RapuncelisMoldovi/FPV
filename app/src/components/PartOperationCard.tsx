import { ArrowDownToLine, ArrowUpFromLine, Cable, Check, Droplet, Lock, LockOpen, Minus, Nut, RotateCw, TriangleAlert, Waves, X } from "lucide-react";
import { DRONE_PART_LABELS, getPartInstallOptions, getPartOperation } from "../../../features/free-assembly/free-assembly.js";
import { describeBlockReason } from "../../../features/free-assembly/mistakes.js";
import { getPartReference } from "../../../features/free-assembly/part-reference.js";
import { getOperationContext, useFreeAssemblyStore } from "../store/free-assembly-store";
import { focusPartListEntry, PART_CARD_ID } from "./part-card-focus";

/** Context card of the active part: its state, one main action and the reason the next step is blocked. */
export function PartOperationCard() {
  const activePartId = useFreeAssemblyStore((state) => state.activePartId);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const selectPart = useFreeAssemblyStore((state) => state.selectPart);
  const runPartOperation = useFreeAssemblyStore((state) => state.runPartOperation);
  const choosePartOption = useFreeAssemblyStore((state) => state.choosePartOption);
  const partRejection = useFreeAssemblyStore((state) => state.partRejection);
  const setPartInstalled = useFreeAssemblyStore((state) => state.setPartInstalled);
  const togglePartLock = useFreeAssemblyStore((state) => state.togglePartLock);
  const mode = useFreeAssemblyStore((state) => state.mode);
  if (!activePartId) return null;
  const operation = getPartOperation(assembly, activePartId, getOperationContext(stackLayers));
  const { status, action, choice, checks } = operation;
  // In an exam the card tells why only after an attempt: a reason shown in advance would name the mistake before it is made.
  const blockReason = operation.blockReason && mode === "training" ? describeBlockReason(operation.blockReason, mode) : null;
  const label = DRONE_PART_LABELS[activePartId];
  const reference = getPartReference(activePartId);
  const { installed, locked } = assembly.parts[activePartId];
  const installOptions = getPartInstallOptions(assembly, activePartId);
  const rejection = partRejection?.partId === activePartId && partRejection.assembly === assembly && partRejection.text !== blockReason ? partRejection.text : null;
  const ActionIcon = action?.kind === "rotate" ? RotateCw : action?.kind === "threadlock" ? Droplet : action?.kind === "tuck" ? Cable : action?.kind === "attach" || action?.kind === "detach" ? Waves : Nut;

  return (
    <section
      id={PART_CARD_ID}
      tabIndex={-1}
      className="panel part-operation-card"
      aria-labelledby="part-operation-title"
      data-part-id={activePartId}
      data-operation={action?.kind ?? ""}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        selectPart(null);
        focusPartListEntry(activePartId);
      }}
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
      <div className="part-reference">
        <p>{reference.purpose}</p>
        {mode === "training" && <p><strong>Типичная ошибка:</strong> {reference.typicalMistake}</p>}
      </div>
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
      {installOptions.length > 0 && (
        <div className={installOptions[0]?.mountId ? "part-operation-install several" : "part-operation-install"} role="group" aria-label="Установка без перетаскивания">
          {installOptions[0]?.mountId && <span>На мотор</span>}
          {installOptions.map((option) => (
            <button
              key={option.mountId ?? "own"}
              type="button"
              className="part-operation-action"
              data-install={option.mountId ?? "own"}
              onClick={() => setPartInstalled(activePartId, true, option.mountId)}
              aria-label={option.mountId ? `Установить ${option.label.toLowerCase()}` : undefined}
              title={option.mountId ? `Установить ${option.label.toLowerCase()}` : undefined}
            >
              {option.mountId ? <span>{Number(option.mountId.split(".")[1]) + 1}</span> : <><ArrowDownToLine size={16} /><span>{option.label}</span></>}
            </button>
          ))}
        </div>
      )}
      {installed && (
        <div className="part-operation-secondary">
          <button
            type="button"
            className={locked ? "secondary-action part-lock locked" : "secondary-action part-lock"}
            onClick={() => togglePartLock(activePartId)}
            aria-label={`${locked ? "Разблокировать" : "Заблокировать"}: ${label}`}
            aria-pressed={locked}
            title={locked ? "Разблокировать для демонтажа" : "Заблокировать от случайного снятия"}
          >
            {locked ? <Lock size={15} /> : <LockOpen size={15} />}
            <span>{locked ? "Разблокировать" : "Заблокировать"}</span>
          </button>
          <button
            type="button"
            className="secondary-action part-remove"
            onClick={() => setPartInstalled(activePartId, false)}
            disabled={locked}
            title={locked ? "Сначала разблокируйте деталь" : "Вернуть деталь на стол"}
          >
            <ArrowUpFromLine size={15} />
            <span>Снять с дрона</span>
          </button>
        </div>
      )}
      {rejection && (
        <p className="part-operation-reason" data-rejection="true">
          <TriangleAlert size={14} aria-hidden="true" />
          <span>{rejection}</span>
        </p>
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
