import { Maximize2, Minimize2, PanelRightClose, PanelRightOpen } from "lucide-react";
import type { ImmersiveWorkspace } from "./use-immersive-workspace";

export function WorkspaceFullscreenControls({ workspace }: { workspace: ImmersiveWorkspace }) {
  const { active, panelsVisible, toggleFullscreen, togglePanels } = workspace;
  return (
    <div className="workspace-fullscreen-controls">
      {active && (
        <button
          type="button"
          className="fullscreen-panel-toggle"
          onClick={togglePanels}
          aria-label={panelsVisible ? "Скрыть рабочие панели" : "Показать рабочие панели"}
          aria-pressed={!panelsVisible}
          aria-keyshortcuts="p"
          title={`${panelsVisible ? "Скрыть" : "Показать"} рабочие панели · P`}
        >
          {panelsVisible ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
          <span>{panelsVisible ? "Скрыть панели" : "Показать панели"}</span>
        </button>
      )}
      <button
        type="button"
        className={active ? "fullscreen-toggle active" : "fullscreen-toggle"}
        onClick={() => void toggleFullscreen()}
        aria-label={active ? "Выйти из полноэкранного режима" : "Развернуть 3D-сцену на весь экран"}
        aria-pressed={active}
        aria-keyshortcuts="f"
        title={active ? "Выйти из полноэкранного режима · Esc" : "Развернуть 3D-сцену · F"}
      >
        {active ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        <span>{active ? "Выйти" : "Полный экран"}</span>
        <kbd>F</kbd>
      </button>
      {active && <span className="fullscreen-key-hint">P — панели · Esc — выход</span>}
      <span className="sr-only" role="status">
        {active ? `Полноэкранный режим включён. Рабочие панели ${panelsVisible ? "показаны" : "скрыты"}.` : "Полноэкранный режим выключен."}
      </span>
    </div>
  );
}
