import { useEffect } from "react";
import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import {
  PROTECTION_COATINGS,
  PROTECTION_COATING_LABELS,
  PROTECTION_CURE_HOURS,
  PROTECTION_MASKS,
  PROTECTION_MASK_LABELS,
  PROTECTION_STEPS,
  PROTECTION_STEP_LABELS,
  evaluateProtection,
  getProtectionCoatingVisual,
  type ProtectionCoating,
  type ProtectionMask,
} from "../../../features/free-assembly/protection.js";
import { hasAssemblyProgress } from "../../../features/free-assembly/free-assembly.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useProtectionStore } from "../store/protection-store";
import { Check, Droplet, RotateCcw, TriangleAlert } from "./icons";
import { ChoiceSelect } from "./choice-select";

const COATING_OPTIONS = PROTECTION_COATINGS.map((coating) => ({ value: coating, label: PROTECTION_COATING_LABELS[coating] }));
const CURE_OPTIONS = PROTECTION_CURE_HOURS.map((hours) => ({
  value: String(hours),
  label: hours === 0 ? "0 ч" : hours === 1 ? "1 ч · акрил" : "24 ч · силикон",
}));

export function ProtectionPanel() {
  const setup = useProtectionStore((state) => state.setup);
  const update = useProtectionStore((state) => state.update);
  const toggleMask = useProtectionStore((state) => state.toggleMask);
  const reset = useProtectionStore((state) => state.reset);
  const hasProgress = useFreeAssemblyStore((state) => hasAssemblyProgress(state.assembly));
  const result = evaluateProtection(setup);
  const coatingVisual = getProtectionCoatingVisual(setup);
  const statusLabel = result.status === "error" ? "Ошибка" : result.status === "warning" ? "Внимание" : "Норма";

  useEffect(() => {
    if (!hasProgress) reset();
  }, [hasProgress, reset]);

  return (
    <details className="protection-panel" data-protection-panel data-protection-status={result.status} data-protection-coating={coatingVisual.visible ? (coatingVisual.ready ? "ready" : "pending") : "none"}>
      <summary>
        <Droplet size={18} aria-hidden="true" />
        <span>Гидроизоляция</span>
        <small>{statusLabel} · {result.completedSteps}/{result.totalSteps}</small>
      </summary>
      <div className="protection-panel-body">
        <p className="protection-intro">
          Подготовьте дрон к конформному покрытию: обесточьте, разберите, очистите платы, закройте разъёмы и барометр, нанесите тонкий слой и проверьте УФ.
        </p>
        <div className="protection-checks">
          <ProtectionCheck label="Дрон обесточен" checked={setup.poweredOff} onChange={(checked) => update("poweredOff", checked)} />
          <ProtectionCheck label="Дрон разобран" checked={setup.disassembled} onChange={(checked) => update("disassembled", checked)} />
          <ProtectionCheck label="Платы очищены спиртом" checked={setup.cleaned} onChange={(checked) => update("cleaned", checked)} />
          <ProtectionCheck label="Тонкий равномерный слой" checked={setup.thinLayer} onChange={(checked) => update("thinLayer", checked)} />
          <ProtectionCheck label="Проверено УФ-лампой" checked={setup.uvChecked} onChange={(checked) => update("uvChecked", checked)} />
          <ProtectionCheck label="Дрон собран после сушки" checked={setup.reassembled} onChange={(checked) => update("reassembled", checked)} />
        </div>
        <div className="protection-masks" role="group" aria-label="Что заклеить перед покрытием">
          <span className="protection-group-label">Заклеить малярным скотчем</span>
          {PROTECTION_MASKS.map((mask) => (
            <ProtectionCheck
              key={mask}
              label={PROTECTION_MASK_LABELS[mask]}
              checked={setup.masks.includes(mask)}
              onChange={() => toggleMask(mask)}
              dataMask={mask}
            />
          ))}
        </div>
        <div className="protection-controls">
          <div className="protection-field">
            <span>Покрытие</span>
            <ChoiceSelect
              label="Тип покрытия"
              value={setup.coating}
              onValueChange={(next) => update("coating", next as ProtectionCoating)}
              options={COATING_OPTIONS}
            />
          </div>
          <div className="protection-field">
            <span>Сушка</span>
            <ChoiceSelect
              label="Время сушки"
              value={String(setup.cureHours)}
              onValueChange={(next) => update("cureHours", Number(next))}
              options={CURE_OPTIONS}
            />
          </div>
        </div>
        <ol className="protection-steps" aria-label="Этапы гидроизоляции">
          {PROTECTION_STEPS.map((step) => (
            <li key={step} className={result.stepStatus[step]} data-protection-step={step} data-status={result.stepStatus[step]}>
              <span>{PROTECTION_STEP_LABELS[step]}</span>
            </li>
          ))}
        </ol>
        <ul className="protection-issues" aria-live="polite">
          {result.issues.map((issue) => (
            <li key={issue.code} className={issue.severity}>
              {issue.severity === "error" ? <TriangleAlert size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
              <div>
                <strong>{issue.text}</strong>
                <p>{issue.fix}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="protection-note">
          Не заливайте контакты разъёмов и отверстие барометра; толстое покрытие мешает охлаждению.
          {coatingVisual.visible && " Покрытые зоны подсвечены на 3D-модели: зелёным — готово, янтарным — проверьте слой, сушку и УФ."}
        </p>
        <Button className="secondary-action protection-reset" onClick={reset}>
          <RotateCcw size={15} aria-hidden="true" /> <span>Сбросить</span>
        </Button>
      </div>
    </details>
  );
}

function ProtectionCheck({ label, checked, onChange, dataMask }: { label: string; checked: boolean; onChange: (checked: boolean) => void; dataMask?: ProtectionMask }) {
  return (
    <label className="protection-check" data-mask={dataMask}>
      <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} aria-label={label}>
        <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
      </Checkbox>
      <span>{label}</span>
    </label>
  );
}
