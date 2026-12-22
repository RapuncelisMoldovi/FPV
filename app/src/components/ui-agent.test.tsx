import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { createFreeAssemblyState } from "../../../features/free-assembly/free-assembly.js";
import { createAssemblyTimer } from "../../../features/free-assembly/mistakes.js";
import { createDefaultEquipment } from "../config/drone-equipment";
import { QUIZ_TESTS, getComponentQuiz, getQuizTestQuestions } from "../config/component-quiz";
import { DEFAULT_STACK_ID } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { recordQuizAttempt } from "../store/quiz-history";
import { recordQuizReviews } from "../store/quiz-review";
import { useStackStore } from "../store/stack-store";
import App from "../App";
import { ComponentQuiz } from "./ComponentQuiz";
import { ConfirmAction } from "./ConfirmAction";
import { EquipmentSetup } from "./EquipmentSetup";
import { FreeAssembly } from "./FreeAssembly";
import { MotorTestPanel } from "./MotorTestPanel";
import { PartLabels } from "../scene/PartLabels";
import { AppErrorBoundary } from "./AppErrorBoundary";
import { QuizWorkspace } from "./QuizWorkspace";

vi.mock("../scene/FreeDroneScene", () => ({
  FreeDroneScene: () => <div data-testid="free-drone-scene" />,
}));

let approve = false;
const agent = createAgent({ allow: (step) => !step.confirm || approve });

function AddressProbe() {
  const location = useLocation();
  return <output data-testid="address">{location.search}</output>;
}

function AddressChanger() {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/quiz?topics=power")}>address-topics</button>;
}

function expectNamedControls() {
  const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
  return components;
}

beforeEach(() => {
  approve = false;
  useStackStore.setState({ selectedStackId: DEFAULT_STACK_ID });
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

test("workspace links expose skip navigation and move focus to the new view", async () => {
  render(<MemoryRouter><App /></MemoryRouter>);
  expect(screen.getByRole("link", { name: "К содержимому" }).getAttribute("href")).toBe("#main-content");

  fireEvent.click(screen.getByRole("link", { name: "Самопроверка" }));
  const heading = await screen.findByRole("heading", { name: "Самопроверка по устройству стека и сборке" });
  expect(document.title).toBe("Самопроверка — FPV / SOLDER LAB");
  await waitFor(() => expect(document.activeElement).toBe(heading));
});

test("quiz pauses the assembly timer and returning to the workbench resumes it", async () => {
  useFreeAssemblyStore.setState({ timer: { elapsedMs: 1000, runningSince: 2000, started: true, finished: false } });
  render(<MemoryRouter><App /></MemoryRouter>);
  fireEvent.click(screen.getByRole("link", { name: "Самопроверка" }));
  await screen.findByRole("heading", { name: "Самопроверка по устройству стека и сборке" });
  expect(useFreeAssemblyStore.getState().timer.runningSince).toBeNull();

  fireEvent.click(screen.getByRole("link", { name: "Свободная сборка" }));
  await screen.findByRole("heading", { name: "Соберите комплект оборудования" });
  expect(useFreeAssemblyStore.getState().timer.runningSince).not.toBeNull();
});

test("leaving the workbench through browser history stops the motor test", async () => {
  useFreeAssemblyStore.setState({ assembly: { ...createFreeAssemblyState(), poweredOn: true, testingMotorId: "motor.0" } });
  function HistoryBack() {
    const navigate = useNavigate();
    return <button onClick={() => navigate(-1)}>history-back</button>;
  }
  render(<MemoryRouter initialEntries={["/quiz", "/"]}><HistoryBack /><App /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "history-back" }));
  await screen.findByRole("heading", { name: "Самопроверка по устройству стека и сборке" });
  expect(useFreeAssemblyStore.getState().assembly.testingMotorId).toBeNull();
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
  render(<MemoryRouter><FreeAssembly /></MemoryRouter>);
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

test("selected part is announced through a polite live region", () => {
  useFreeAssemblyStore.setState({ activePartId: "frame.bottom" });
  render(<PartLabels setElement={() => {}} />);
  expect(screen.getByText("Выбрана деталь: Нижняя пластина").getAttribute("role")).toBe("status");
});

test("quiz can be started and answered through the agent", async () => {
  render(<ComponentQuiz topics={null} />);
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

test("quiz can repeat only the previous incorrect questions", () => {
  recordQuizAttempt({ stackId: DEFAULT_STACK_ID, topics: null, score: 0, total: 1, incorrectQuestionIds: ["orientation-fc-arrow"], completedAt: 1000 });
  render(<ComponentQuiz topics={null} />);
  fireEvent.click(screen.getByRole("button", { name: "Повторить ошибки прошлой попытки" }));
  expect(screen.getByRole("heading", { name: "Куда должна смотреть стрелка на полётном контроллере при стандартной установке?" })).toBeTruthy();
  expect(screen.getByText("Вопрос 1 / 1")).toBeTruthy();
});

test("quiz intro filters questions by a theory topic", () => {
  const bank = getComponentQuiz(DEFAULT_STACK_ID);
  const solderingCount = bank.filter((question) => question.topic === "soldering").length;
  render(<ComponentQuiz topics={null} />);
  fireEvent.click(screen.getByRole("button", { name: "Пайка и монтаж" }));
  expect(screen.getByText(`Вопросов по выбору: ${solderingCount} из ${bank.length}`)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Начать самопроверку" }));
  expect(screen.getByText(`Вопрос 1 / ${solderingCount}`)).toBeTruthy();
});

test("ready-made quiz test starts with its own questions", () => {
  const test = QUIZ_TESTS[0]!;
  const firstQuestion = getQuizTestQuestions(DEFAULT_STACK_ID, test.id)[0]!;
  render(<ComponentQuiz topics={null} />);
  expect(screen.getByRole("heading", { name: "Готовые тесты" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: new RegExp(test.title) }));
  expect(screen.getByText(`Вопрос 1 / ${test.questionIds.length}`)).toBeTruthy();
  expect(screen.getByRole("heading", { name: firstQuestion.prompt })).toBeTruthy();
});

test("quiz offers questions whose review interval has come due", () => {
  window.localStorage.clear();
  recordQuizReviews({
    stackId: DEFAULT_STACK_ID,
    questionIds: ["gyro", "esc"],
    incorrectQuestionIds: [],
    completedAt: Date.now() - 4 * 86_400_000,
  });
  render(<ComponentQuiz topics={null} />);
  expect(screen.getByRole("heading", { name: "Повторение" })).toBeTruthy();
  expect(screen.getByText("К повторению: 2. За одну сессию — до 10 вопросов.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Повторить просроченные" }));
  expect(screen.getByText("Вопрос 1 / 2")).toBeTruthy();
  window.localStorage.clear();
});

test("quiz topics are written to the address bar and cleared with it", async () => {
  render(<MemoryRouter initialEntries={["/quiz"]}><QuizWorkspace /><AddressProbe /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Пайка и монтаж" }));
  await waitFor(() => expect(screen.getByTestId("address").textContent).toBe("?topics=soldering"));
  fireEvent.click(screen.getByRole("button", { name: "Сбросить выбор" }));
  await waitFor(() => expect(screen.getByTestId("address").textContent).toBe(""));
});

test("a running quiz is left when the address bar changes the topics", async () => {
  render(<MemoryRouter initialEntries={["/quiz"]}><QuizWorkspace /><AddressChanger /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "Начать самопроверку" }));
  expect(screen.getByText(`Вопрос 1 / ${getComponentQuiz(DEFAULT_STACK_ID).length}`)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "address-topics" }));
  const intro = await screen.findByRole("heading", { name: "Темы теста" });
  expect(screen.getByRole("button", { name: "Аккумуляторы и питание" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByText(/^Вопрос \d+ \/ /)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(intro));
});

test("motor controls are named and stop the active motor through the agent", async () => {
  const assembly = { ...createFreeAssemblyState(), poweredOn: true, testingMotorId: "motor.0" as const };
  useFreeAssemblyStore.setState({ assembly });
  render(<MotorTestPanel />);
  const labels = expectNamedControls().map((entry) => entry.label);
  for (const label of ["Остановить Мотор 1", "CW · по часовой", "CCW · против часовой"]) {
    expect(labels, `${label} is missing in ${JSON.stringify(labels)}`).toContain(label);
  }

  expect(screen.getByText("Ротор: CW · по часовой").getAttribute("role")).toBe("status");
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
  render(<MemoryRouter><QuizWorkspace /></MemoryRouter>);

  const result = await agent.act({
    steps: [{ ref: "Модель стека", action: "setValue", args: ["tmotor-f7-se"] }],
  });

  expect(result.ok, result.error?.message).toBe(true);
  expect(useStackStore.getState().selectedStackId).toBe(DEFAULT_STACK_ID);
  expect(useFreeAssemblyStore.getState().assembly).toBe(assembly);
  expect(useFreeAssemblyStore.getState().history).toBe(history);
  expect(screen.getByText(/Вопросы по устройству, сборке, пайке, настройке и проверке FPV-дрона на примере T-Motor Velox F7 SE/)).toBeTruthy();
});

test("render failures show a recovery action instead of a blank screen", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  function BrokenView() { throw new Error("WebGL context lost"); return null; }
  render(<AppErrorBoundary><BrokenView /></AppErrorBoundary>);
  expect(screen.getByRole("heading", { name: "Не удалось открыть рабочий стол" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Перезагрузить страницу" })).toBeTruthy();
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
