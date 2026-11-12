import { useEffect, useRef, useState } from "react";
import { Camera, Settings2, Wrench } from "lucide-react";
import { getFlightStack } from "../config/flight-stacks";
import { DRONE_PART_IDS, DRONE_WIRE_IDS, FLIGHT_CHECK_IDS, HARNESS_IDS } from "../../../features/free-assembly/free-assembly.js";
import { PANEL_SECTIONS, useFreeAssemblyStore, type PanelSection } from "../store/free-assembly-store";
import { useLessonStore, type CameraPreset } from "../store/lesson-store";
import { FreeDroneScene } from "../scene/FreeDroneScene";
import { EquipmentSetup } from "./EquipmentSetup";
import { BuildStageTracker, FreePartsPanel, NextStepHint, PreflightPanel } from "./FreeAssemblyPanels";
import { HarnessPanel } from "./HarnessPanel";
import { useImmersiveWorkspace } from "./use-immersive-workspace";
import { WiringPanel } from "./WiringPanel";
import { WorkspaceFullscreenControls } from "./WorkspaceFullscreenControls";

const FREE_CAMERA_BUTTONS: Array<[CameraPreset, string]> = [
  ["ISO", "Общий вид"],
  ["TOP", "Сверху"],
  ["CLOSE", "Крупно"],
  ["SIDE", "Сбоку"],
];

const SECTION_LABELS: Record<PanelSection, string> = { parts: "Детали", wiring: "Провода", harness: "Жгуты", launch: "Запуск" };

export function FreeAssembly() {
  const [camera, setCamera] = useState<CameraPreset>("ISO");
  const immersiveWorkspaceRef = useRef<HTMLElement>(null);
  const immersiveWorkspace = useImmersiveWorkspace(immersiveWorkspaceRef);
  const selectedStackId = useLessonStore((state) => state.selectedStackId);
  const configuring = useFreeAssemblyStore((state) => state.configuring);
  const reset = useFreeAssemblyStore((state) => state.reset);
  const resetWiring = useFreeAssemblyStore((state) => state.resetWiring);
  const dockStackLayers = useFreeAssemblyStore((state) => state.dockStackLayers);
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

  useEffect(() => {
    dockStackLayers();
    resetWiring();
  }, [selectedStackId, dockStackLayers, resetWiring]);

  if (configuring) return <EquipmentSetup />;

  return (
    <main ref={immersiveWorkspaceRef} className={`lesson-layout free-assembly-layout ${immersiveWorkspace.workspaceClassName}`}>
      <div className="lesson-heading">
          <div>
            <div className="lesson-code">FREE BUILD · ШАГ 2 — РАБОЧИЙ СТОЛ</div>
            <h1 id="free-assembly-title">Свободная сборка FPV-дрона</h1>
          </div>
          <div className="free-heading-actions">
            <span className="prototype-badge"><Wrench size={13} /> {stack.brand} · {stack.model}</span>
            <button type="button" className="secondary-action equipment-edit" onClick={reset}>
              <Settings2 size={15} /> Комплектация
            </button>
          </div>
      </div>
      <section className="workspace" aria-labelledby="free-assembly-title">
        <BuildStageTracker />
        <FreeDroneScene camera={camera} />
        <div className="camera-toolbar" role="group" aria-label="Камеры свободной сборки">
          <span className="camera-label"><Camera size={17} /> Камера</span>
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
        <div className="panel-section" data-panel-section="launch" hidden={activeSection !== "launch"}><PreflightPanel /></div>
      </aside>
    </main>
  );
}
