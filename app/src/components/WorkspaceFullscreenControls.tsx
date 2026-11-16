import { Maximize2, Minimize2, PanelRightClose, PanelRightOpen } from "./icons";
import { Toggle, ToggleIcon } from "@ui-sdk/react/toggle";
import { ToolbarGroup } from "@ui-sdk/react/toolbar";
import type { ImmersiveWorkspace } from "./use-immersive-workspace";

export function WorkspaceFullscreenControls({ workspace }: { workspace: ImmersiveWorkspace }) {
  const { active, panelsVisible, toggleFullscreen, togglePanels } = workspace;
  return (
    <ToolbarGroup className="workspace-fullscreen-controls" aria-label="Отображение рабочего стола">
      {active && (
        <Toggle
          className="fullscreen-panel-toggle"
          pressed={panelsVisible}
          onPressedChange={() => togglePanels()}
          aria-label="Рабочие панели"
          aria-keyshortcuts="p"
          title={`${panelsVisible ? "Скрыть" : "Показать"} рабочие панели · P`}
        >
          <ToggleIcon>
            {panelsVisible ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
          </ToggleIcon>
          <span>Панели</span>
        </Toggle>
      )}
      <Toggle
        className="fullscreen-toggle"
        pressed={active}
        onPressedChange={() => { void toggleFullscreen(); }}
        aria-label="Полный экран"
        aria-keyshortcuts={active ? "Escape" : "f"}
        title={active ? "Выйти из полноэкранного режима · Esc" : "Развернуть 3D-сцену · F"}
      >
        <ToggleIcon>
          {active ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
        </ToggleIcon>
        <span>Полный экран</span>
        <kbd>{active ? "Esc" : "F"}</kbd>
      </Toggle>
      <span className="sr-only" role="status">
        {active ? `Полноэкранный режим включён. Рабочие панели ${panelsVisible ? "показаны" : "скрыты"}.` : "Полноэкранный режим выключен."}
      </span>
    </ToolbarGroup>
  );
}
