import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Camera, RotateCcw, Settings2, Undo2, Waves, Wrench } from "./icons";
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
} from "@ui-sdk/react/segmented-control";
import { Button } from "@ui-sdk/react/button";
import { Toolbar, ToolbarGroup, ToolbarSeparator } from "@ui-sdk/react/toolbar";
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
import { BatteryPanel } from "./BatteryPanel";
import { ConfirmAction } from "./ConfirmAction";
import { ProtectionPanel } from "./ProtectionPanel";
import { BuildStageTracker, FreePartsPanel, NextStepHint, PreflightPanel } from "./FreeAssemblyPanels";
import { HarnessPanel } from "./HarnessPanel";
import { PreflightExamPanel } from "./PreflightExamPanel";
import { useImmersiveWorkspace } from "./use-immersive-workspace";
import { WiringPanel } from "./WiringPanel";
import { WorkspaceLoading } from "./WorkspaceLoading";
import { WorkspaceFullscreenControls } from "./WorkspaceFullscreenControls";
import { MULTIMETER_PANEL_ID } from "./MultimeterPanel";

const FreeDroneScene = lazy(() => import("../scene/FreeDroneScene").then((module) => ({ default: module.FreeDroneScene })));
const EquipmentSetup = lazy(() => import("./EquipmentSetup").then((module) => ({ default: module.EquipmentSetup })));

const FREE_CAMERA_BUTTONS: Array<[CameraPreset, string]> = [
  ["ISO", "Общий вид"],
  ["TOP", "Сверху"],
];

const SECTION_LABELS: Record<PanelSection, string> = { parts: "Детали", wiring: "Провода", harness: "Жгуты", launch: "Запуск" };

export function FreeAssembly() {
  const [camera, setCamera] = useState<CameraPreset>("ISO");
  const headingRef = useRef<HTMLHeadingElement>(null);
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
  const persistenceNotice = useFreeAssemblyStore((state) => state.persistenceNotice);
  const dismissPersistenceNotice = useFreeAssemblyStore((state) => state.dismissPersistenceNotice);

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

  useEffect(() => {
    if (!configuring) headingRef.current?.focus();
  }, [configuring]);

  if (configuring) return <Suspense fallback={<WorkspaceLoading />}><EquipmentSetup /></Suspense>;

  return (
    <main id="main-content" ref={immersiveWorkspaceRef} className={`lesson-layout free-assembly-layout ${immersiveWorkspace.workspaceClassName}`}>
      <div className="lesson-heading">
          <div>
            <div className="lesson-code">FREE BUILD · ШАГ 2 — РАБОЧИЙ СТОЛ</div>
            <h1 ref={headingRef} id="free-assembly-title" tabIndex={-1}>Свободная сборка FPV-дрона</h1>
          </div>
          <div className="free-heading-actions">
            <span className="prototype-badge" data-mode={mode}><Wrench size={13} /> {ASSEMBLY_MODE_LABELS[mode]} · {stack.brand} · {stack.model}</span>
            <Button
              className="secondary-action equipment-edit multimeter-shortcut"
              onClick={() => {
                setActiveSection("launch");
                requestAnimationFrame(() => document.getElementById(MULTIMETER_PANEL_ID)?.focus());
              }}
              aria-label="Мультиметр"
              title="Открыть мультиметр"
            >
              <Waves size={15} />
            </Button>
            <Button
              className="secondary-action equipment-edit"
              onClick={undo}
              disabled={!canUndo}
              title="Отменить последнее действие (Ctrl+Z)"
              aria-keyshortcuts="Control+Z"
            >
              <Undo2 size={15} /> Отменить
            </Button>
            <ConfirmAction
              needsConfirmation={hasProgress}
              title="Начать сборку заново?"
              description="Все детали вернутся на стол, пайка и укладка жгутов будут сброшены. Комплектация сохранится."
              confirmLabel="Сбросить сборку"
              onConfirm={startAssembly}
              className="secondary-action equipment-edit"
            >
              <RotateCcw size={15} /> Начать заново
            </ConfirmAction>
            <ConfirmAction
              needsConfirmation={hasProgress}
              title="Вернуться к комплектации?"
              description="Текущая сборка будет сброшена: после выбора оборудования дрон собирается с нуля."
              confirmLabel="Сбросить и выбрать оборудование"
              onConfirm={reset}
              className="secondary-action equipment-edit"
            >
              <Settings2 size={15} /> Комплектация
            </ConfirmAction>
          </div>
      </div>
      {persistenceNotice && (
        <p className="persistence-notice" role="alert">
          <span>{persistenceNotice}</span>
          <Button className="secondary-action" onClick={dismissPersistenceNotice}>Понятно</Button>
        </p>
      )}
      <section className="workspace" aria-labelledby="free-assembly-title">
        <BuildStageTracker />
        <Suspense fallback={<div className="scene-shell free-drone-scene"><ScenePoster /></div>}>
          <FreeDroneScene camera={camera} />
        </Suspense>
        <Toolbar className="camera-toolbar" aria-label="Камеры свободной сборки">
          <ToolbarGroup className="camera-view-group" aria-label="Ракурс камеры">
            <span className="camera-label" aria-hidden="true"><Camera size={17} /></span>
            <SegmentedControl
              aria-label="Камера"
              value={camera}
              onValueChange={(next) => { if (next === "ISO" || next === "TOP") setCamera(next); }}
            >
              <SegmentedControlIndicator />
              {FREE_CAMERA_BUTTONS.map(([id, label]) => (
                <SegmentedControlItem key={id} value={id}>{label}</SegmentedControlItem>
              ))}
            </SegmentedControl>
          </ToolbarGroup>
          <ToolbarSeparator />
          <WorkspaceFullscreenControls workspace={immersiveWorkspace} />
        </Toolbar>
      </section>
      <aside className="lesson-sidebar free-assembly-sidebar">
        <NextStepHint />
        <div className="panel-tabs">
          <SegmentedControl
            className="panel-sections"
            aria-label="Разделы панели"
            value={activeSection}
            onValueChange={(next) => { if (isPanelSection(next)) setActiveSection(next); }}
          >
            <SegmentedControlIndicator />
            {PANEL_SECTIONS.map((section) => (
              <SegmentedControlItem key={section} value={section} data-section-tab={section} aria-controls={`panel-section-${section}`}>
                <span>{SECTION_LABELS[section]}</span>
                <small>{sectionProgress[section]}</small>
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          {/* Every section stays mounted, so its state and the controls the scene refers to survive a switch. */}
          {PANEL_SECTIONS.map((section) => (
            <div
              key={section}
              id={`panel-section-${section}`}
              className="panel-section"
              role="group"
              aria-label={SECTION_LABELS[section]}
              hidden={activeSection !== section}
              data-panel-section={section}
            >
              {SECTION_CONTENT[section]}
            </div>
          ))}
        </div>
      </aside>
      <AssemblySummary />
    </main>
  );
}

const SECTION_CONTENT: Record<PanelSection, ReactNode> = {
  parts: <FreePartsPanel />,
  wiring: <WiringPanel />,
  harness: <HarnessPanel />,
  launch: <LaunchSection />,
};

function LaunchSection() {
  const hasProgress = useFreeAssemblyStore((state) => hasAssemblyProgress(state.assembly));
  return (
    <>
      <PreflightExamPanel key={hasProgress ? "active" : "empty"} />
      <PreflightPanel />
      <BatteryPanel />
      <ProtectionPanel />
      <MistakeCounter />
    </>
  );
}

function isPanelSection(value: string | null): value is PanelSection {
  return value === "parts" || value === "wiring" || value === "harness" || value === "launch";
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}
