import { Eye, EyeOff, X } from "lucide-react";
import { getBoardComponent } from "../config/board-components";
import { useComponentStore } from "../store/component-store";
import { useLessonStore } from "../store/lesson-store";

export function ComponentPanel() {
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const selectedComponentId = useComponentStore((state) => state.selectedComponentId);
  const selectComponent = useComponentStore((state) => state.selectComponent);
  const hiddenComponentIds = useComponentStore((state) => state.hiddenComponentIds);
  const toggleComponentVisibility = useComponentStore((state) => state.toggleComponentVisibility);
  const showComponent = useComponentStore((state) => state.showComponent);
  const selected = selectedComponentId ? getBoardComponent(selectedComponentId, selectedStackId) : null;
  const selectedVisible = selected && !hiddenComponentIds.includes(selected.id) ? selected : null;
  const hiddenComponents = hiddenComponentIds.map((id) => getBoardComponent(id, selectedStackId));

  if (!selectedVisible && hiddenComponents.length === 0) return null;

  return (
    <div className="component-panels">
      {selectedVisible && (
        <section className="panel component-panel component-detail-panel" aria-labelledby="component-title" data-component-hidden="false">
          <div className="component-description-heading">
            <span className="mono-label">{selectedVisible.category}</span>
            <div className="component-card-actions">
              <button
                type="button"
                className="component-visibility"
                onClick={() => toggleComponentVisibility(selectedVisible.id)}
                aria-label={`Скрыть компонент: ${selectedVisible.label}`}
                aria-pressed="false"
                title="Скрыть компонент со сцены"
              >
                <EyeOff size={15} />
                <span>Скрыть</span>
              </button>
              <button
                type="button"
                className="component-close"
                onClick={() => selectComponent(null)}
                aria-label="Закрыть описание компонента"
                title="Закрыть описание и снять фокус"
              >
                <X size={16} />
              </button>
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
                <button
                  type="button"
                  className="hidden-component-show"
                  onClick={() => showComponent(component.id)}
                  aria-label={`Показать компонент: ${component.label}`}
                  title="Вернуть компонент на 3D-сцену"
                >
                  <Eye size={17} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
