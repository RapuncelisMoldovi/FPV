import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultBetaflightSetup } from "../../../features/betaflight/betaflight.js";
import { useBetaflightStore } from "../store/betaflight-store";
import { BetaflightWorkspace } from "./BetaflightWorkspace";

beforeEach(() => {
  useBetaflightStore.setState({
    setup: createDefaultBetaflightSetup(),
    activeTab: "ports",
    mode: "training",
    checked: false,
  });
});

describe("BetaflightWorkspace", () => {
  it("shows eight tabs and live training hints", () => {
    const { container } = render(<BetaflightWorkspace />);
    expect(screen.getByRole("heading", { name: "Betaflight-тренажёр" })).toBeTruthy();
    expect(screen.getAllByRole("tab")).toHaveLength(9);
    expect(container.querySelector(".betaflight-status")?.getAttribute("data-betaflight-ready")).toBe("false");
    expect(container.querySelector('[data-signal-node="vtx"]')?.getAttribute("data-status")).toBe("error");

    fireEvent.click(screen.getByRole("tab", { name: /Приёмник/ }));
    expect(screen.getByText("Для ELRS нужен протокол CRSF.")).toBeTruthy();
    expect(screen.getByText("Выберите CRSF в разделе «Приёмник».")).toBeTruthy();
  });

  it("hides hints and the signal path in exam mode until checked", () => {
    const { container } = render(<BetaflightWorkspace />);
    fireEvent.click(screen.getByRole("tab", { name: /Приёмник/ }));
    fireEvent.click(screen.getByText("Экзамен"));
    expect(screen.queryByText("Для ELRS нужен протокол CRSF.")).toBeNull();
    expect(screen.getByText("В экзамене схема скрыта до проверки настроек.")).toBeTruthy();
    expect(container.querySelector(".betaflight-status")?.textContent).toContain("Проверка не выполнена");

    fireEvent.click(screen.getByRole("button", { name: /Проверить настройки/ }));
    expect(screen.getByText("Для ELRS нужен протокол CRSF.")).toBeTruthy();
    expect(screen.queryByText("Выберите CRSF в разделе «Приёмник».")).toBeNull();
  });

  it("runs CLI commands and saves the setup", () => {
    render(<BetaflightWorkspace />);
    fireEvent.click(screen.getByRole("tab", { name: /CLI/ }));
    fireEvent.click(screen.getByRole("button", { name: "diff" }));
    fireEvent.click(screen.getByRole("button", { name: "save" }));
    expect(screen.getByText("Настройки сохранены командой save.")).toBeTruthy();
    expect(screen.getByText(/\$ diff/)).toBeTruthy();
  });

  it("hides firmware statuses and training notes in exam mode until checked", () => {
    const { container } = render(<BetaflightWorkspace />);
    fireEvent.click(screen.getByText("Экзамен"));
    fireEvent.click(screen.getByRole("tab", { name: /Прошивка/ }));
    expect(container.querySelector('[data-firmware-step="backup"]')?.getAttribute("data-status")).toBe("hidden");
    expect(screen.queryByText("Выполните `diff` или `dump` до прошивки.")).toBeNull();
    expect(screen.queryByText("Сохраните `diff` или `dump` до любых изменений.")).toBeNull();
    expect(screen.getByText("Результат этапов скрыт до проверки.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Проверить настройки/ }));
    expect(container.querySelector('[data-firmware-step="backup"]')?.getAttribute("data-status")).toBe("error");
    expect(screen.queryByText("Выполните `diff` или `dump` до прошивки.")).toBeNull();
  });

  it("hides the CLI save status in exam mode until checked", () => {
    useBetaflightStore.setState((state) => ({
      setup: { ...state.setup, cli: { ...state.setup.cli, saved: true } },
    }));
    const { container } = render(<BetaflightWorkspace />);
    fireEvent.click(screen.getByText("Экзамен"));
    fireEvent.click(screen.getByRole("tab", { name: /CLI/ }));
    expect(screen.getByText("Статус сохранения скрыт до проверки.")).toBeTruthy();
    expect(screen.queryByText(/выполните save/)).toBeNull();
    expect(container.querySelector(".betaflight-cli-status")?.classList.contains("saved")).toBe(false);
  });
});
