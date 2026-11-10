import { Layers3, Link2, MoveVertical, Unplug } from "lucide-react";
import { isStackInstalled } from "../../../features/free-assembly/free-assembly.js";
import { areStackLayersDocked, useFreeAssemblyStore } from "../store/free-assembly-store";

export function StackInspectionPanel() {
  const stackInstalled = useFreeAssemblyStore((state) => isStackInstalled(state.assembly));
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const setStackLayerPosition = useFreeAssemblyStore((state) => state.setStackLayerPosition);
  const separateStackLayers = useFreeAssemblyStore((state) => state.separateStackLayers);
  const dockStackLayers = useFreeAssemblyStore((state) => state.dockStackLayers);
  const docked = areStackLayersDocked(stackLayers);

  return (
    <section className="panel stack-inspection-panel" aria-labelledby="stack-inspection-title">
      <div className="panel-heading">
        <h2 id="stack-inspection-title">Слои стека</h2>
        <Layers3 size={18} aria-hidden="true" />
      </div>
      <p className="free-panel-intro">
        Двигайте платы по вертикали независимо друг от друга, чтобы рассмотреть компоненты.
      </p>
      <div className="stack-layer-controls">
        <label className="stack-layer-control">
          <span><MoveVertical size={16} /><strong>Верхняя плата · FC</strong><output>{Math.round(stackLayers.upper[1] / 1.6 * 100)}%</output></span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={Math.round(stackLayers.upper[1] / 1.6 * 100)}
            onChange={(event) => setStackLayerPosition("upper", [stackLayers.upper[0], Number(event.target.value) * 1.6 / 100, stackLayers.upper[2]])}
            disabled={!stackInstalled}
            aria-label="Высота верхней платы FC"
          />
        </label>
        <label className="stack-layer-control">
          <span><MoveVertical size={16} /><strong>Нижняя плата · ESC</strong><output>{Math.round(stackLayers.lower[1] / 1.2 * 100)}%</output></span>
          <input
            type="range"
            min="-100"
            max="0"
            step="1"
            value={Math.round(stackLayers.lower[1] / 1.2 * 100)}
            onChange={(event) => setStackLayerPosition("lower", [stackLayers.lower[0], Number(event.target.value) * 1.2 / 100, stackLayers.lower[2]])}
            disabled={!stackInstalled}
            aria-label="Высота нижней платы ESC"
          />
        </label>
      </div>
      <button
        type="button"
        className="contact-button stack-dock-button"
        onClick={docked ? separateStackLayers : dockStackLayers}
        disabled={!stackInstalled}
      >
        {docked ? <Unplug size={17} /> : <Link2 size={17} />}
        {docked ? "Развести платы" : "Состыковать платы"}
      </button>
      <p className={docked ? "stack-layer-status" : "stack-layer-status separated"} aria-live="polite">
        {!stackInstalled
          ? "Сначала установите стек FC + ESC."
          : docked
            ? "Стек собран: клики по скрытой нижней плате отключены."
            : "Платы разведены: компоненты FC и ESC доступны для кликов."}
      </p>
    </section>
  );
}
