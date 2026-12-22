import { useEffect } from "react";
import { Button } from "@ui-sdk/react/button";
import { ArrowDownToLine, ArrowUpFromLine, Cable, Check, Droplet, Lock, LockOpen, Minus, Nut, RotateCw, TriangleAlert, Waves, X } from "./icons";
import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { Separator } from "@ui-sdk/react/separator";
import { Toggle, ToggleIcon } from "@ui-sdk/react/toggle";
import { DRONE_PART_LABELS, getPartInstallOptions, getPartOperation } from "../../../features/free-assembly/free-assembly.js";
import { describeBlockReason } from "../../../features/free-assembly/mistakes.js";
import { getPartReference } from "../../../features/free-assembly/part-reference.js";
import { getOperationContext, useFreeAssemblyStore } from "../store/free-assembly-store";
import { focusPartCardIfRequested, focusPartListEntry, PART_CARD_ID } from "./part-card-focus";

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
  useEffect(() => {
    if (activePartId) focusPartCardIfRequested();
  }, [activePartId]);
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
  const closeCard = () => {
    selectPart(null);
    focusPartListEntry(activePartId);
  };
  const runAndRestoreFocus = (run: () => void) => {
    const partId = activePartId;
    run();
    requestAnimationFrame(() => {
      const card = document.getElementById(PART_CARD_ID);
      if (card) {
        if ((!document.activeElement || document.activeElement === document.body) && !card.contains(document.activeElement)) card.focus();
      } else {
        focusPartListEntry(partId);
      }
    });
  };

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
        closeCard();
      }}
    >
      <div className="part-operation-heading">
        <h2 id="part-operation-title">{DRONE_PART_LABELS[activePartId]}</h2>
        <Button
          className="component-close"
          onClick={closeCard}
          aria-label="Закрыть карточку детали"
          title="Закрыть карточку детали"
        >
          <X size={16} />
        </Button>
      </div>
      <p className="part-operation-status" aria-live="polite">{status}</p>
      <div className="part-reference">
        <p>{reference.purpose}</p>
        {mode === "training" && (
          <>
            <p><strong>Типичная ошибка:</strong> {reference.typicalMistake}</p>
            {installed && reference.details && <p>{reference.details}</p>}
            {installed && <p><strong>Проверьте:</strong> {reference.checkpoint}</p>}
          </>
        )}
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
        <RadioGroup className="part-operation-choice" aria-label={choice.label} value={choice.selected} onValueChange={(next) => { if (next) choosePartOption(activePartId, next); }}>
          <span>{choice.label}</span>
          <div>
            {choice.options.map((option) => (
              <label className="part-operation-choice-option" key={option.id}>
                <Radio value={option.id}>
                  <RadioIndicator />
                </Radio>
                {option.label}
              </label>
            ))}
          </div>
        </RadioGroup>
      )}
      {action && (
        <Button className="part-operation-action" onClick={() => runAndRestoreFocus(() => runPartOperation(activePartId))}>
          <ActionIcon size={16} />
          <span>{action.label}</span>
        </Button>
      )}
      {installOptions.length > 0 && (
        <div className={installOptions[0]?.mountId ? "part-operation-install several" : "part-operation-install"} role="group" aria-label="Установка без перетаскивания">
          {installOptions[0]?.mountId && <span>На мотор</span>}
          {installOptions.map((option) => (
            <Button
              key={option.mountId ?? "own"}
              className="part-operation-action"
              data-install={option.mountId ?? "own"}
              onClick={() => runAndRestoreFocus(() => setPartInstalled(activePartId, true, option.mountId))}
              aria-label={option.mountId ? `Установить ${option.label.toLowerCase()}` : undefined}
              title={option.mountId ? `Установить ${option.label.toLowerCase()}` : undefined}
            >
              {option.mountId ? <span>{Number(option.mountId.split(".")[1]) + 1}</span> : <><ArrowDownToLine size={16} /><span>{option.label}</span></>}
            </Button>
          ))}
        </div>
      )}
      {installed && <Separator className="part-operation-separator" />}
      {installed && (
        <div className="part-operation-secondary">
          <Toggle
            className={locked ? "secondary-action part-lock locked" : "secondary-action part-lock"}
            pressed={locked}
            onPressedChange={() => togglePartLock(activePartId)}
            aria-label={`Замок детали: ${label}`}
            title={locked ? "Разблокировать для демонтажа" : "Заблокировать от случайного снятия"}
          >
            <ToggleIcon>{locked ? <Lock size={15} /> : <LockOpen size={15} />}</ToggleIcon>
            <span>{locked ? "Разблокировать" : "Заблокировать"}</span>
          </Toggle>
          <Button
            className="secondary-action part-remove"
            onClick={() => setPartInstalled(activePartId, false)}
            disabled={locked}
            title={locked ? "Сначала разблокируйте деталь" : "Вернуть деталь на стол"}
          >
            <ArrowUpFromLine size={15} />
            <span>Снять с дрона</span>
          </Button>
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
