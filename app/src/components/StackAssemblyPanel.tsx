import { Cable, Check, Layers3, MoveUp, RotateCcw } from "lucide-react";
import { getFlightStack } from "../config/flight-stacks";
import { useLessonStore } from "../store/lesson-store";

export function StackAssemblyPanel() {
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const stackAssembly = useLessonStore((state) => state.stackAssembly);
  const dispatchStackAssembly = useLessonStore((state) => state.dispatchStackAssembly);
  const stack = getFlightStack(selectedStackId);

  return (
    <section className="panel stack-assembly-panel" aria-labelledby="stack-assembly-title">
      <div className="panel-heading">
        <h2 id="stack-assembly-title">Разборка стека</h2>
        <Layers3 size={18} aria-hidden="true" />
      </div>
      <p className="stack-assembly-intro">
        {stackAssembly === "FC_REMOVED"
          ? `${stack.escName} доступен для осмотра. Установите FC обратно перед подключением жгута.`
          : `Разберите ${stack.fcName} и ${stack.escName} в правильном порядке.`}
      </p>

      <ol className="stack-assembly-steps" aria-label="Порядок разборки">
        <li className={stackAssembly !== "ASSEMBLED" ? "complete" : "current"}>
          <span>{stackAssembly !== "ASSEMBLED" ? <Check size={14} /> : "1"}</span>
          <div><strong>8-pin жгут</strong><small>{stackAssembly === "ASSEMBLED" ? "Соединяет FC и ESC" : "Жгут отсоединён"}</small></div>
        </li>
        <li className={stackAssembly === "FC_REMOVED" ? "complete" : stackAssembly === "CABLE_REMOVED" ? "current" : ""}>
          <span>{stackAssembly === "FC_REMOVED" ? <Check size={14} /> : "2"}</span>
          <div><strong>Полётный контроллер</strong><small>{stackAssembly === "FC_REMOVED" ? "FC снят со стоек" : "Снимается после жгута"}</small></div>
        </li>
      </ol>

      {stackAssembly === "ASSEMBLED" && (
        <button type="button" className="primary-action" onClick={() => dispatchStackAssembly({ type: "REMOVE_CABLE" })}>
          <Cable size={18} /> Отсоединить 8-pin жгут
        </button>
      )}
      {stackAssembly === "CABLE_REMOVED" && (
        <>
          <button type="button" className="primary-action" onClick={() => dispatchStackAssembly({ type: "REMOVE_FC" })}>
            <MoveUp size={18} /> Снять полётный контроллер
          </button>
          <button type="button" className="contact-button" onClick={() => dispatchStackAssembly({ type: "CONNECT_CABLE" })}>
            <RotateCcw size={17} /> Подключить жгут
          </button>
        </>
      )}
      {stackAssembly === "FC_REMOVED" && (
        <button type="button" className="primary-action" onClick={() => dispatchStackAssembly({ type: "INSTALL_FC" })}>
          <Layers3 size={18} /> Установить FC на стойки
        </button>
      )}
      <p className="control-note stack-assembly-note">Действия также доступны нажатием на жгут и плату в 3D-сцене.</p>
    </section>
  );
}
