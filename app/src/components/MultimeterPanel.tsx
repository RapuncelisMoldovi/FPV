import { useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { ChoiceSelect } from "./choice-select";
import { InlineFeedback } from "./InlineFeedback";
import { Waves } from "./icons";
import {
  PROBE_MODE_LABELS,
  PROBE_MODES,
  PROBE_POINTS,
  PROBE_POINT_LABELS,
  getMultimeterBlockReason,
  type ProbeMode,
  type ProbePoint,
} from "../../../features/free-assembly/free-assembly.js";
import { describeBlockReason } from "../../../features/free-assembly/mistakes.js";
import { areStackLayersDocked, useFreeAssemblyStore } from "../store/free-assembly-store";

export const MULTIMETER_PANEL_ID = "multimeter-panel";

const MODE_HINTS: Record<ProbeMode, string> = {
  continuity: "Прозвонка — без питания. Напряжение измеряют при подключённом аккумуляторе.",
  resistance: "Сопротивление измеряют без питания. Под напряжением прибор может выйти из строя.",
  voltage: "Напряжение измеряют параллельно. При отключённой АКБ на щупах 0 В.",
  current: "Ток измеряют последовательно, в разрыве цепи. Подключите аккумулятор и разорвите один силовой провод.",
};

const PROBE_ACTION_LABELS: Record<ProbeMode, string> = {
  continuity: "Прозвонить",
  resistance: "Измерить сопротивление",
  voltage: "Измерить напряжение",
  current: "Измерить ток",
};

export function MultimeterPanel() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const stackLayers = useFreeAssemblyStore((state) => state.stackLayers);
  const assemblyMode = useFreeAssemblyStore((state) => state.mode);
  const probe = useFreeAssemblyStore((state) => state.probe);
  const probeFeedback = useFreeAssemblyStore((state) => state.probeFeedback);
  const clearProbeFeedback = useFreeAssemblyStore((state) => state.clearProbeFeedback);
  const [probeMode, setProbeMode] = useState<ProbeMode>("continuity");
  const [probePoints, setProbePoints] = useState<{ red: ProbePoint | ""; black: ProbePoint | "" }>({ red: "", black: "" });
  const stackDocked = areStackLayersDocked(stackLayers);
  const baseBlockReason = getMultimeterBlockReason(assembly, probeMode);
  const selectedPoints = probePoints.red && probePoints.black ? [probePoints.red, probePoints.black] as const : undefined;
  const blockReason = getMultimeterBlockReason(assembly, probeMode, selectedPoints);
  const controlsDisabled = !stackDocked || baseBlockReason?.type === "order";
  const reading = probeFeedback?.assembly === assembly ? probeFeedback : null;
  const probeOptions = (placeholder: string) => [
    { value: "", label: placeholder },
    ...PROBE_POINTS.map((point) => ({ value: point, label: PROBE_POINT_LABELS[point] })),
  ];
  const hint = !stackDocked
    ? "Состыкуйте платы стека, чтобы измерять цепь."
    : blockReason
      ? describeBlockReason(blockReason, assemblyMode)
      : MODE_HINTS[probeMode];
  const changeMode = (next: ProbeMode) => {
    if (next === probeMode) return;
    setProbeMode(next);
    clearProbeFeedback();
  };
  const choosePoint = (which: "red" | "black", next: ProbePoint | "") => {
    setProbePoints((current) => ({ ...current, [which]: next }));
    clearProbeFeedback();
  };

  return (
    <div
      id={MULTIMETER_PANEL_ID}
      className="multimeter"
      role="group"
      aria-label="Мультиметр"
      data-can-probe={!controlsDisabled}
      data-probe-mode={probeMode}
      data-stack-docked={stackDocked}
      tabIndex={-1}
    >
      <span className="wire-step-label">Мультиметр · измерения</span>
      <div className="multimeter-modes" role="group" aria-label="Режим мультиметра">
        {PROBE_MODES.map((mode) => (
          <Button
            key={mode}
            className="multimeter-mode"
            aria-pressed={probeMode === mode}
            onClick={() => changeMode(mode)}
          >
            {PROBE_MODE_LABELS[mode]}
          </Button>
        ))}
      </div>
      <ChoiceSelect
        label="Красный щуп"
        value={probePoints.red}
        onValueChange={(next) => choosePoint("red", next as ProbePoint | "")}
        disabled={controlsDisabled}
        options={probeOptions("Красный щуп")}
      />
      <ChoiceSelect
        label="Чёрный щуп"
        value={probePoints.black}
        onValueChange={(next) => choosePoint("black", next as ProbePoint | "")}
        disabled={controlsDisabled}
        options={probeOptions("Чёрный щуп")}
      />
      <Button
        className="secondary-action multimeter-probe"
        onClick={() => { if (probePoints.red && probePoints.black) probe(probePoints.red, probePoints.black, probeMode); }}
        disabled={controlsDisabled || blockReason !== null || !probePoints.red || !probePoints.black}
        data-probe
      >
        <Waves size={17} />
        <span>{PROBE_ACTION_LABELS[probeMode]}</span>
      </Button>
      <p className="multimeter-hint">{hint}</p>
      <div data-probe-reading={reading?.type ?? ""}><InlineFeedback feedback={reading} /></div>
    </div>
  );
}
