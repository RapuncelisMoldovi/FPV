import { useEffect, useRef, useState } from "react";
import { Camera, Settings2, Wrench } from "lucide-react";
import { getFlightStack } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useLessonStore, type CameraPreset } from "../store/lesson-store";
import { FreeDroneScene } from "../scene/FreeDroneScene";
import { EquipmentSetup } from "./EquipmentSetup";
import { FreePartsPanel, PreflightPanel } from "./FreeAssemblyPanels";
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

  useEffect(() => {
    dockStackLayers();
    resetWiring();
  }, [selectedStackId, dockStackLayers, resetWiring]);

  if (configuring) return <EquipmentSetup />;

  return (
    <main ref={immersiveWorkspaceRef} className={`lesson-layout free-assembly-layout ${immersiveWorkspace.workspaceClassName}`}>
      <section className="workspace" aria-labelledby="free-assembly-title">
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
        <FreePartsPanel />
        <WiringPanel />
        <HarnessPanel />
        <PreflightPanel />
      </aside>
    </main>
  );
}
