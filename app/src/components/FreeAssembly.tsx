import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, Settings2, Undo2, Wrench } from "lucide-react";
import { getFlightStack } from "../config/flight-stacks";
import {
  DRONE_PART_IDS,
  DRONE_WIRE_IDS,
  FLIGHT_CHECK_IDS,
  HARNESS_IDS,
  hasAssemblyProgress,
} from "../../../features/free-assembly/free-assembly.js";
import { ASSEMBLY_MODE_LABELS } from "../../../features/free-assembly/mistakes.js";
import { PANEL_SECTIONS, useFreeAssemblyStore, type PanelSection } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import type { CameraPreset } from "../scene/FreeDroneScene";
import { ScenePoster } from "../scene/ScenePoster";
import { AssemblySummary, MistakeCounter } from "./AssemblySummary";
import { ConfirmAction } from "./ConfirmAction";
import { BuildStageTracker, FreePartsPanel, NextStepHint, PreflightPanel } from "./FreeAssemblyPanels";
import { HarnessPanel } from "./HarnessPanel";
import { useImmersiveWorkspace } from "./use-immersive-workspace";
import { WiringPanel } from "./WiringPanel";
import { WorkspaceLoading } from "./WorkspaceLoading";
import { WorkspaceFullscreenControls } from "./WorkspaceFullscreenControls";

const FreeDroneScene = lazy(() => import("../scene/FreeDroneScene").then((module) => ({ default: module.FreeDroneScene })));
const EquipmentSetup = lazy(() => import("./EquipmentSetup").then((module) => ({ default: module.EquipmentSetup })));

const FREE_CAMERA_BUTTONS: Array<[CameraPreset, string]> = [
  ["ISO", "Общий вид"],
  ["TOP", "Сверху"],
];

const SECTION_LABELS: Record<PanelSection, string> = { parts: "Детали", wiring: "Провода", harness: "Жгуты", launch: "Запуск" };

export function FreeAssembly() {
  const [camera, setCamera] = useState<CameraPreset>("ISO");
  const immersiveWorkspaceRef = useRef<HTMLElement>(null);
  const immersiveWorkspace = useImmersiveWorkspace(immersiveWorkspaceRef);
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const configuring = useFreeAssemblyStore((state) => state.configuring);
  const reset = useFreeAssemblyStore((state) => state.reset);
  const startAssembly = useFreeAssemblyStore((state) => state.startAssembly);
  const undo = useFreeAssemblyStore((state) => state.undo);
  const canUndo = useFreeAssemblyStore((state) => state.history.length > 0);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const stack = getFlightStack(selectedStackId);
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const activeSection = useFreeAssemblyStore((state) => state.activeSection);
  const setActiveSection = useFreeAssemblyStore((state) => state.setActiveSection);
  const sectionProgress: Record<PanelSection, string> = {
    parts: `${DRONE_PART_IDS.filter((id) => assembly.parts[id].installed).length}/${DRONE_PART_IDS.length}`,
    wiring: `${DRONE_WIRE_IDS.filter((id) => assembly.solderedWires[id]).length}/${DRONE_WIRE_IDS.length}`,
    harness: `${HARNESS_IDS.filter((id) => assembly.harnesses[id].tied).length}/${HARNESS_IDS.length}`,
    launch: `${FLIGHT_CHECK_IDS.filter((id) => assembly.flightChecks[id]).length}/${FLIGHT_CHECK_IDS.length}`,
  };

  const hasProgress = hasAssemblyProgress(assembly);

  useEffect(() => {
    if (configuring) return;
    const keyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.code !== "KeyZ") return;
      if (isTextEntry(event.target)) return;
      event.preventDefault();
      undo();
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [configuring, undo]);

  if (configuring) return <Suspense fallback={<WorkspaceLoading />}><EquipmentSetup /></Suspense>;

  return (
    <main ref={immersiveWorkspaceRef} className={`lesson-layout free-assembly-layout ${immersiveWorkspace.workspaceClassName}`}>
      <div className="lesson-heading">
          <div>
            <div className="lesson-code">FREE BUILD · ШАГ 2 — РАБОЧИЙ СТОЛ</div>
            <h1 id="free-assembly-title">Свободная сборка FPV-дрона</h1>
          </div>
          <div className="free-heading-actions">
            <span className="prototype-badge" data-mode={mode}><Wrench size={13} /> {ASSEMBLY_MODE_LABELS[mode]} · {stack.brand} · {stack.model}</span>
            <button
              type="button"
              className="secondary-action equipment-edit"
              onClick={undo}
              disabled={!canUndo}
              title="Отменить последнее действие (Ctrl+Z)"
              aria-keyshortcuts="Control+Z"
            >
              <Undo2 size={15} /> Отменить
            </button>
            <ConfirmAction
              needsConfirmation={hasProgress}
              title="Начать сборку заново?"
              description="Все детали вернутся на стол, пайка и укладка жгутов будут сброшены. Комплектация сохранится."
              confirmLabel="Начать заново"
              onConfirm={startAssembly}
              className="secondary-action equipment-edit"
            >
              <RotateCcw size={15} /> Начать заново
            </ConfirmAction>
            <ConfirmAction
              needsConfirmation={hasProgress}
              title="Вернуться к комплектации?"
              description="Текущая сборка будет сброшена: после выбора оборудования дрон собирается с нуля."
              confirmLabel="К комплектации"
              onConfirm={reset}
              className="secondary-action equipment-edit"
            >
              <Settings2 size={15} /> Комплектация
            </ConfirmAction>
          </div>
      </div>
      <section className="workspace" aria-labelledby="free-assembly-title">
        <BuildStageTracker />
        <Suspense fallback={<div className="scene-shell free-drone-scene"><ScenePoster /></div>}>
          <FreeDroneScene camera={camera} />
        </Suspense>
        <div className="camera-toolbar" role="group" aria-label="Камеры свободной сборки">
          <span className="camera-label" aria-hidden="true"><Camera size={17} /></span>
          {FREE_CAMERA_BUTTONS.map(([id, label]) => (
            <button type="button" key={id} className={camera === id ? "active" : ""} onClick={() => setCamera(id)} aria-pressed={camera === id}>
              {label}
            </button>
          ))}
          <WorkspaceFullscreenControls workspace={immersiveWorkspace} />
        </div>
      </section>
      <aside className="lesson-sidebar free-assembly-sidebar">
        <NextStepHint />
        <div className="panel-sections" role="group" aria-label="Разделы панели">
          {PANEL_SECTIONS.map((section) => (
            <button
              type="button"
              key={section}
              className={activeSection === section ? "active" : ""}
              onClick={() => setActiveSection(section)}
              aria-pressed={activeSection === section}
              data-section-tab={section}
            >
              <span>{SECTION_LABELS[section]}</span>
              <small>{sectionProgress[section]}</small>
            </button>
          ))}
        </div>
        <div className="panel-section" data-panel-section="parts" hidden={activeSection !== "parts"}><FreePartsPanel /></div>
        <div className="panel-section" data-panel-section="wiring" hidden={activeSection !== "wiring"}><WiringPanel /></div>
        <div className="panel-section" data-panel-section="harness" hidden={activeSection !== "harness"}><HarnessPanel /></div>
        <div className="panel-section" data-panel-section="launch" hidden={activeSection !== "launch"}><PreflightPanel /><MistakeCounter /></div>
      </aside>
      <AssemblySummary />
    </main>
  );
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}
