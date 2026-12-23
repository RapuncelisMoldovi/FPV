import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  HARNESS_ROUTES,
  MOTOR_PART_IDS,
  MOTOR_SPIN,
  createFreeAssemblyState,
  type FreeAssemblyState,
} from "../../../features/free-assembly/free-assembly.js";
import { createAssemblyTimer } from "../../../features/free-assembly/mistakes.js";
import { createDefaultEquipment } from "../config/drone-equipment";
import { DEFAULT_STACK_ID } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { AssemblySummary } from "./AssemblySummary";
import { PreflightExamPanel } from "./PreflightExamPanel";

function createFlightReadyAssembly(): FreeAssemblyState {
  const base = createFreeAssemblyState();
  return {
    ...base,
    parts: Object.fromEntries(Object.entries(base.parts).map(([id, part]) => [id, {
      ...part,
      installed: true,
      locked: true,
      orientation: part.orientation === undefined ? undefined : 0,
      fastenersInstalled: part.fastenersInstalled === undefined ? undefined : true,
      screwLength: part.screwLength === undefined ? undefined : "m3x8",
      balanceLeadTucked: part.balanceLeadTucked === undefined ? undefined : true,
      antennaInstalled: part.antennaInstalled === undefined ? undefined : true,
    }])) as FreeAssemblyState["parts"],
    motorDirections: { ...MOTOR_SPIN },
    motorDirectionChecks: Object.fromEntries(MOTOR_PART_IDS.map((id) => [id, true])) as FreeAssemblyState["motorDirectionChecks"],
    testingMotorId: null,
    solderedWires: Object.fromEntries(Object.keys(base.solderedWires).map((id) => [id, true])),
    harnesses: Object.fromEntries(Object.entries(base.harnesses).map(([id]) => [id, {
      routeId: HARNESS_ROUTES[id as keyof typeof HARNESS_ROUTES].find((route) => route.defect === null)!.id,
      tied: true,
    }])) as FreeAssemblyState["harnesses"],
    xt60: { heatshrinkFitted: true, connector: { positive: true, negative: true }, reversed: false, insulated: true },
    capacitorInsulated: true,
    flightChecks: { propellers: true, battery: true, control: true, area: true },
    powerTested: true,
  };
}

beforeEach(() => {
  useStackStore.setState({ selectedStackId: DEFAULT_STACK_ID });
  useFreeAssemblyStore.setState({
    assembly: createFreeAssemblyState(),
    stackLayers: { upper: [0, 0, 0], lower: [0, 0, 0] },
    equipment: createDefaultEquipment(),
    configuring: false,
    mode: "training",
    mistakes: [],
    timer: createAssemblyTimer(),
    summaryDismissed: false,
    lastAttempt: null,
  });
});

describe("preflight exam panel", () => {
  it("shows a training hint after a failed check", () => {
    render(<PreflightExamPanel />);
    const step = screen.getByText("Рама и крепёж").closest("li")!;
    fireEvent.click(within(step).getByRole("button", { name: "Проверить" }));
    expect(within(step).getByText("Не выполнено")).toBeTruthy();
    expect(within(step).getByText(/Соберите раму полностью/)).toBeTruthy();
  });

  it("hides the hint in exam mode", () => {
    useFreeAssemblyStore.setState({ mode: "exam" });
    render(<PreflightExamPanel />);
    const step = screen.getByText("Рама и крепёж").closest("li")!;
    fireEvent.click(within(step).getByRole("button", { name: "Проверить" }));
    expect(within(step).getByText("Рама не готова.")).toBeTruthy();
    expect(within(step).queryByText(/Соберите раму полностью/)).toBeNull();
  });
});

describe("assembly summary passport", () => {
  it("offers a Markdown passport for a finished build", () => {
    useFreeAssemblyStore.setState({
      assembly: createFlightReadyAssembly(),
      timer: { elapsedMs: 159_000, runningSince: null, started: false, finished: true },
      summaryDismissed: false,
    });
    render(<MemoryRouter><AssemblySummary /></MemoryRouter>);
    expect(screen.getByText("Дрон собран")).toBeTruthy();
    expect(screen.getByText("Паспорт сборки")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Скачать .md" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Скачать .json" })).toBeTruthy();
    expect(screen.getByLabelText("Паспорт сборки в Markdown").textContent).toContain("SpeedyBee F405 V4");
  });

  it("downloads and copies the passport", async () => {
    useFreeAssemblyStore.setState({
      assembly: createFlightReadyAssembly(),
      timer: { elapsedMs: 159_000, runningSince: null, started: false, finished: true },
      summaryDismissed: false,
    });
    const createObjectURL = vi.fn(() => "blob:passport");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    render(<MemoryRouter><AssemblySummary /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Скачать .md" }));
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("сохранён");

    fireEvent.click(screen.getByRole("button", { name: "Скопировать Markdown" }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(screen.getByRole("status").textContent).toContain("скопирован");
    click.mockRestore();
  });
});
