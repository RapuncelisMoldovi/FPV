import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { createFreeAssemblyState } from "../../../features/free-assembly/free-assembly.js";
import { createAssemblyTimer } from "../../../features/free-assembly/mistakes.js";
import { createBuildPassport, formatBuildPassportJson, type PassportStack } from "../../../features/free-assembly/passport.js";
import { createDefaultEquipment } from "../config/drone-equipment";
import { DEFAULT_STACK_ID } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { TeacherWorkspace } from "./TeacherWorkspace";

const stack: PassportStack = {
  brand: "SpeedyBee",
  model: "F405 V4",
  fcName: "F405 V4",
  escName: "BLS 55A 4-in-1",
  mcu: "STM32F405",
  gyro: "ICM42688P",
  current: "55A × 4",
  voltage: "3–6S",
  vtxProtocol: "SmartAudio",
  blackbox: "microSD",
  dimensions: "41.6 × 39.4 mm",
};

function studentJson(mode: "training" | "exam", elapsedMs: number, mistakes: number) {
  return formatBuildPassportJson(createBuildPassport({
    stack,
    equipment: [],
    assembly: createFreeAssemblyState(),
    mode,
    elapsedMs,
    mistakes: Array.from({ length: mistakes }, (_, index) => ({
      type: "order" as const,
      subject: "Деталь",
      atMs: index * 1000,
      problem: "Проблема",
      consequence: "Последствие",
      fix: "Исправление",
    })),
    lastAttempt: null,
    generatedAt: "2026-12-23T10:00:00.000Z",
  }));
}

beforeEach(() => {
  window.localStorage.clear();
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

describe("TeacherWorkspace", () => {
  it("shows the current build and exports its passport", () => {
    render(<TeacherWorkspace />);
    expect(screen.getByRole("heading", { name: "Режим преподавателя" })).toBeTruthy();
    expect(screen.getAllByText("SpeedyBee F405 V4").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Скачать паспорт \.json/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Скачать .md" })).toBeTruthy();
    expect(screen.getByText(/Задание: свободная сборка FPV-дрона/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Скопировать задание" })).toBeTruthy();
  });

  it("loads student passports and compares the group", async () => {
    const { container } = render(<TeacherWorkspace />);
    const input = screen.getByLabelText("JSON-паспорта учеников");
    const files = [
      new File([studentJson("training", 300_000, 2)], "ivanov.json", { type: "application/json" }),
      new File([studentJson("exam", 120_000, 0)], "petrov.json", { type: "application/json" }),
    ];
    fireEvent.change(input, { target: { files } });
    await waitFor(() => expect(container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("2"));
    expect(screen.getByText("ivanov")).toBeTruthy();
    expect(screen.getByText("petrov")).toBeTruthy();
    expect(screen.getByText("Среднее время")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Скачать CSV" })).toBeTruthy();
  });

  it("restores the group after a reload and clears it on request", async () => {
    const first = render(<TeacherWorkspace />);
    const input = screen.getByLabelText("JSON-паспорта учеников");
    fireEvent.change(input, {
      target: {
        files: [
          new File([studentJson("training", 300_000, 2)], "ivanov.json", { type: "application/json" }),
          new File([studentJson("exam", 120_000, 0)], "petrov.json", { type: "application/json" }),
        ],
      },
    });
    await waitFor(() => expect(first.container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("2"));
    first.unmount();

    const second = render(<TeacherWorkspace />);
    expect(second.container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("2");
    expect(screen.getByText("ivanov")).toBeTruthy();
    expect(screen.getByText("petrov")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Очистить группу" }));
    expect(second.container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("0");
    second.unmount();

    const third = render(<TeacherWorkspace />);
    expect(third.container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("0");
  });

  it("discards a corrupted saved group without crashing", () => {
    window.localStorage.setItem("fpv-teacher-group", "{broken");
    const { container } = render(<TeacherWorkspace />);
    expect(container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("0");
    expect(window.localStorage.getItem("fpv-teacher-group")).toBeNull();
  });

  it("reports a broken file without dropping valid results", async () => {
    const { container } = render(<TeacherWorkspace />);
    const input = screen.getByLabelText("JSON-паспорта учеников");
    const files = [
      new File(["{broken"], "broken.json", { type: "application/json" }),
      new File([studentJson("training", 60_000, 1)], "sidorov.json", { type: "application/json" }),
    ];
    fireEvent.change(input, { target: { files } });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("broken.json"));
    expect(container.querySelector("[data-teacher-result-count]")?.getAttribute("data-teacher-result-count")).toBe("1");
    expect(screen.getByText("sidorov")).toBeTruthy();
  });
});
