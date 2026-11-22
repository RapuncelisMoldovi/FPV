import { render, screen, within } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import { createFreeAssemblyState } from "../../../features/free-assembly/free-assembly.js";
import { createAssemblyTimer } from "../../../features/free-assembly/mistakes.js";
import { createDefaultEquipment } from "../config/drone-equipment";
import { DEFAULT_STACK_ID } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { useWorkspaceStore } from "../store/workspace-store";
import { ComponentQuiz } from "./ComponentQuiz";
import { ConfirmAction } from "./ConfirmAction";
import { EquipmentSetup } from "./EquipmentSetup";
import { FreeAssembly } from "./FreeAssembly";
import { MotorTestPanel } from "./MotorTestPanel";
import { QuizWorkspace } from "./QuizWorkspace";

vi.mock("../scene/FreeDroneScene", () => ({
  FreeDroneScene: () => <div data-testid="free-drone-scene" />,
}));

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

function expectNamedControls() {
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
  return components;
}

beforeEach(() => {
  approve = false;
  useStackStore.setState({ selectedStackId: DEFAULT_STACK_ID });
  useWorkspaceStore.setState({ workspace: "free", quizTopics: null, quizStackId: null });
  useFreeAssemblyStore.setState({
    assembly: createFreeAssemblyState(),
    stackLayers: { upper: [0, 0, 0], lower: [0, 0, 0] },
    equipment: createDefaultEquipment(),
    configuring: true,
    activeSection: "parts",
    activePartId: null,
    activeHarnessId: null,
    selectedWireId: null,
    pendingTarget: null,
    mode: "training",
    mistakes: [],
    timer: createAssemblyTimer(),
    summaryDismissed: false,
    lastAttempt: null,
    schemeVisible: false,
    history: [],
    historyGroup: null,
  });
});

test("equipment controls are named and update their store through the agent", async () => {
  render(<EquipmentSetup />);
  const labels = expectNamedControls().map((entry) => entry.label);
  for (const label of ["Модель стека", "Модель: Рама", "Режим сборки", "Начать сборку"]) {
    expect(labels, `${label} is missing in ${JSON.stringify(labels)}`).toContain(label);
  }

  const options = await agent.query({ within: "Модель: Рама", text: "Nazgul" });
  expect(JSON.stringify(options)).toContain("iflight-nazgul5");
  const result = await agent.act({
    steps: [{ ref: "Модель: Рама", action: "setValue", args: ["iflight-nazgul5"] }],
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(useFreeAssemblyStore.getState().equipment.frame).toBe("iflight-nazgul5");
});

test("workbench navigation is visible to the agent and switches real panels", async () => {
  useFreeAssemblyStore.setState({ configuring: false });
  render(<FreeAssembly />);
  const labels = expectNamedControls().map((entry) => entry.label);
  for (const label of ["Разделы панели", "Полный экран", "Состояние узлов свободной сборки"]) {
    expect(labels, `${label} is missing in ${JSON.stringify(labels)}`).toContain(label);
  }

  const tabs = await agent.query({ within: "Разделы панели", text: "Провода" });
  expect(JSON.stringify(tabs)).toContain("wiring");
  const result = await agent.act({
    steps: [{ ref: "Разделы панели", action: "setValue", args: ["wiring"] }],
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(useFreeAssemblyStore.getState().activeSection).toBe("wiring");
  const panelSections = screen.getByRole("radiogroup", { name: "Разделы панели" });
  expect(within(panelSections).getByRole("radio", { name: /Провода/ }).getAttribute("aria-checked")).toBe("true");
  expectNamedControls();
});

test("quiz can be started and answered through the agent", async () => {
  render(<ComponentQuiz />);
  expectNamedControls();
  let result = await agent.act({ steps: [{ ref: "Начать самопроверку", action: "press" }] });
  expect(result.ok, result.error?.message).toBe(true);

  const choices = await agent.query({ within: "Варианты ответа", text: "Гироскоп" });
  expect(JSON.stringify(choices)).toContain("Гироскоп");
  result = await agent.act({
    steps: [{ ref: "Варианты ответа", action: "setValue", args: ["Гироскоп"] }],
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(screen.getByText("Верно")).toBeTruthy();
});

test("motor controls are named and stop the active motor through the agent", async () => {
  const assembly = { ...createFreeAssemblyState(), poweredOn: true, testingMotorId: "motor.0" as const };
  useFreeAssemblyStore.setState({ assembly });
  render(<MotorTestPanel />);
  const labels = expectNamedControls().map((entry) => entry.label);
  for (const label of ["Остановить Мотор 1", "CW · по часовой", "CCW · против часовой"]) {
    expect(labels, `${label} is missing in ${JSON.stringify(labels)}`).toContain(label);
  }

  expect(screen.getByRole("status").textContent).toBe("Ротор: CW · по часовой");
  const result = await agent.act({ steps: [{ ref: "Остановить Мотор 1", action: "press" }] });
  expect(result.ok, result.error?.message).toBe(true);
  expect(useFreeAssemblyStore.getState().assembly.testingMotorId).toBeNull();
  expect(screen.queryByRole("group", { name: "Наблюдаемое направление: Мотор 1" })).toBeNull();
});

test("quiz stack selection does not reset the current assembly", async () => {
  const assembly = {
    ...createFreeAssemblyState(),
    solderedWires: { ...createFreeAssemblyState().solderedWires, "camera:0": true },
  };
  const history = [{ assembly: createFreeAssemblyState(), stackLayers: { upper: [0, 0, 0] as [number, number, number], lower: [0, 0, 0] as [number, number, number] } }];
  useFreeAssemblyStore.setState({ assembly, history, configuring: false });
  render(<QuizWorkspace />);

  const result = await agent.act({
    steps: [{ ref: "Модель стека", action: "setValue", args: ["tmotor-f7-se"] }],
  });

  expect(result.ok, result.error?.message).toBe(true);
  expect(useStackStore.getState().selectedStackId).toBe(DEFAULT_STACK_ID);
  expect(useFreeAssemblyStore.getState().assembly).toBe(assembly);
  expect(useFreeAssemblyStore.getState().history).toBe(history);
  expect(screen.getByText(/Вопросы о компонентах T-Motor Velox F7 SE/)).toBeTruthy();
});

test("a destructive reset requires approval before its confirming action runs", async () => {
  const onConfirm = vi.fn();
  render(
    <ConfirmAction
      needsConfirmation
      title="Начать сборку заново?"
      description="Все детали вернутся на стол."
      confirmLabel="Сбросить сборку"
      onConfirm={onConfirm}
      className="secondary-action"
    >
      Начать заново
    </ConfirmAction>,
  );
  expectNamedControls();

  const reset = { steps: [{ ref: "Начать заново", action: "press", args: ["Сбросить сборку"] }] };
  let result = await agent.act(reset);
  expect(result.ok).toBe(false);
  expect(onConfirm).not.toHaveBeenCalled();

  approve = true;
  result = await agent.act(reset);
  expect(result.ok, result.error?.message).toBe(true);
  expect(onConfirm).toHaveBeenCalledOnce();
});
