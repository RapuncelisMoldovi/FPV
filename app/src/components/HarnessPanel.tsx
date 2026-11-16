import { Check, Link2, Scissors, TriangleAlert } from "lucide-react";
import { Button } from "@ui-sdk/react/button";
import { ChoiceSelect } from "./choice-select";
import {
  HARNESS_IDS,
  HARNESS_LABELS,
  HARNESS_ROUTES,
  getHarnessBlockReason,
  getHarnessRoute,
  type HarnessId,
} from "../../../features/free-assembly/free-assembly.js";
import { describeBlockReason } from "../../../features/free-assembly/mistakes.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";

/** Lays every wire bundle along a route and fixes it with a tie before the frame is closed. */
export function HarnessPanel() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const activeHarnessId = useFreeAssemblyStore((state) => state.activeHarnessId);
  const feedback = useFreeAssemblyStore((state) => state.harnessFeedback);
  const selectHarness = useFreeAssemblyStore((state) => state.selectHarness);
  const setHarnessRoute = useFreeAssemblyStore((state) => state.setHarnessRoute);
  const toggleHarnessTie = useFreeAssemblyStore((state) => state.toggleHarnessTie);
  const tiedCount = HARNESS_IDS.filter((id) => assembly.harnesses[id].tied).length;
  const harness = activeHarnessId ? assembly.harnesses[activeHarnessId] : null;
  const mode = useFreeAssemblyStore((state) => state.mode);
  const harnessReason = activeHarnessId ? getHarnessBlockReason(assembly, activeHarnessId) : null;
  const blockReason = harnessReason ? describeBlockReason(harnessReason, mode) : null;
  const route = activeHarnessId ? getHarnessRoute(assembly, activeHarnessId) : null;
  const routeDefect = route?.defect ? describeBlockReason(route.defect, mode) : null;

  return (
    <section className="panel harness-panel" aria-labelledby="harness-title" data-tied-count={tiedCount} data-active-harness={activeHarnessId ?? ""}>
      <div className="panel-heading">
        <h2 id="harness-title">Укладка жгутов</h2>
        <span className="mono-label">{tiedCount} / {HARNESS_IDS.length}</span>
      </div>
      <p className="free-panel-intro">Уложите каждый жгут по маршруту и закрепите стяжкой. Маршруты пронумерованы: выберите номер здесь, кликните его в 3D-сцене или перетащите на него точку жгута.</p>

      <div className="wiring-selectors">
        <div>
          <span>1. Жгут</span>
          <ChoiceSelect
            label="Жгут для укладки"
            value={activeHarnessId ?? ""}
            onValueChange={(next) => selectHarness((next || null) as HarnessId | null)}
            options={[
              { value: "", label: "Выберите жгут" },
              ...HARNESS_IDS.map((id) => ({
                value: id,
                label: `${HARNESS_LABELS[id]}${assembly.harnesses[id].tied ? " · закреплён" : ""}`,
              })),
            ]}
          />
        </div>
        {activeHarnessId && harness && (
          <div>
            <span>2. Маршрут</span>
            <ChoiceSelect
              label="Маршрут жгута"
              value={harness.routeId ?? ""}
              onValueChange={(next) => setHarnessRoute(activeHarnessId, next || null)}
              disabled={harness.tied || blockReason !== null}
              options={[
                { value: "", label: "Не уложен" },
                ...HARNESS_ROUTES[activeHarnessId].map((option, index) => ({ value: option.id, label: `${index + 1}. ${option.label}` })),
              ]}
            />
          </div>
        )}
      </div>

      {activeHarnessId && harness && (
        <div className="harness-workspace" data-route={harness.routeId ?? ""} data-tied={harness.tied} data-defect={Boolean(route?.defect)}>
          {blockReason && !harness.tied && (
            <p className="harness-defect"><TriangleAlert size={14} aria-hidden="true" /> <span>{blockReason}</span></p>
          )}
          {routeDefect && <p className="harness-defect"><TriangleAlert size={14} aria-hidden="true" /> <span>{routeDefect}</span></p>}
          {route && !route.defect && !harness.tied && mode === "training" && <p className="harness-ok"><Check size={14} aria-hidden="true" /> <span>Жгут лежит без натяжения, не мешает узлам и не выходит в зону пропеллеров.</span></p>}
          <Button
            className={harness.tied ? "secondary-action wire-routing-action complete" : "secondary-action wire-routing-action"}
            onClick={() => toggleHarnessTie(activeHarnessId)}
            disabled={!harness.tied && (!route || blockReason !== null)}
          >
            {harness.tied ? <Scissors size={17} aria-hidden="true" /> : <Link2 size={17} aria-hidden="true" />}
            {harness.tied ? "Срезать стяжку" : "Закрепить стяжкой"}
          </Button>
        </div>
      )}

      {feedback && <p className={`wiring-feedback ${feedback.type}`} role="status">{feedback.text}</p>}
    </section>
  );
}
