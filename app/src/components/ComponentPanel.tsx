import { useEffect } from "react";
import { Eye, EyeOff, X } from "./icons";
import { Button } from "@ui-sdk/react/button";
import { getBoardComponent } from "../config/board-components";
import { useComponentStore } from "../store/component-store";
import { useStackStore } from "../store/stack-store";
import { COMPONENT_PANEL_ID, focusBoardComponentPicker, focusComponentPanelIfRequested } from "./component-panel-focus";

export function ComponentPanel() {
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const selectedComponentId = useComponentStore((state) => state.selectedComponentId);
  const selectComponent = useComponentStore((state) => state.selectComponent);
  const hiddenComponentIds = useComponentStore((state) => state.hiddenComponentIds);
  const toggleComponentVisibility = useComponentStore((state) => state.toggleComponentVisibility);
  const showComponent = useComponentStore((state) => state.showComponent);
  const selected = selectedComponentId ? getBoardComponent(selectedComponentId, selectedStackId) : null;
  const selectedVisible = selected && !hiddenComponentIds.includes(selected.id) ? selected : null;
  const hiddenComponents = hiddenComponentIds.map((id) => getBoardComponent(id, selectedStackId));

  useEffect(() => {
    if (selectedVisible) focusComponentPanelIfRequested();
  }, [selectedVisible]);

  if (!selectedVisible && hiddenComponents.length === 0) return null;

  const focusAfterVisibilityChange = (preferredHiddenId: string | null) => {
    requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const preferred = preferredHiddenId
        ? document.querySelector<HTMLElement>(`.hidden-component-show[data-component-id="${preferredHiddenId}"]`)
        : null;
      const nextHidden = document.querySelector<HTMLElement>(".hidden-component-show");
      const picker = document.querySelector<HTMLElement>("#board-component-picker .choice-select-trigger");
      (preferred ?? nextHidden ?? picker ?? document.getElementById("free-assembly-title"))?.focus();
    });
  };
  const closeDescription = () => {
    selectComponent(null);
    focusBoardComponentPicker();
  };

  return (
    <div className="component-panels">
      {selectedVisible && (
        <section
          id={COMPONENT_PANEL_ID}
          tabIndex={-1}
          className="panel component-panel component-detail-panel"
          aria-labelledby="component-title"
          data-component-hidden="false"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            closeDescription();
          }}
        >
          <div className="component-description-heading">
            <span className="mono-label">{selectedVisible.category}</span>
            <div className="component-card-actions">
              <Button
                className="component-visibility"
                onClick={() => {
                  const hiddenId = selectedVisible.id;
                  toggleComponentVisibility(hiddenId);
                  focusAfterVisibilityChange(hiddenId);
                }}
                aria-label={`Скрыть компонент: ${selectedVisible.label}`}
                title="Скрыть компонент со сцены"
              >
                <EyeOff size={15} />
                <span>Скрыть</span>
              </Button>
              <Button
                className="component-close"
                onClick={closeDescription}
                aria-label="Закрыть описание компонента"
                title="Закрыть описание и снять фокус"
              >
                <X size={16} />
              </Button>
            </div>
          </div>
          <div className="component-description" aria-live="polite" aria-atomic="true">
            <h3 id="component-title">{selectedVisible.label}</h3>
            <p>{selectedVisible.description}</p>
          </div>
        </section>
      )}
      {hiddenComponents.length > 0 && (
        <section className="panel component-panel hidden-components-panel" aria-labelledby="hidden-components-title" data-component-hidden="true">
          <div className="hidden-components-heading">
            <h3 id="hidden-components-title">Скрытые компоненты</h3>
            <span className="mono-label">{hiddenComponents.length}</span>
          </div>
          <ul className="hidden-components-list">
            {hiddenComponents.map((component) => (
              <li key={component.id}>
                <span>{component.label}</span>
                <Button
                  className="hidden-component-show"
                  data-component-id={component.id}
                  onClick={() => {
                    showComponent(component.id);
                    focusAfterVisibilityChange(null);
                  }}
                  aria-label={`Показать компонент: ${component.label}`}
                  title="Вернуть компонент на 3D-сцену"
                >
                  <Eye size={17} />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
