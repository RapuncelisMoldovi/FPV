import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useBatteryStore } from "../store/battery-store";
import { BatteryPanel } from "./BatteryPanel";

beforeEach(() => {
  useBatteryStore.getState().reset();
});

describe("BatteryPanel", () => {
  it("shows a balanced 6S LiPo as ready to charge", () => {
    const { container } = render(<BatteryPanel />);
    const panel = container.querySelector("[data-battery-panel]");
    expect(panel?.getAttribute("data-battery-status")).toBe("ok");
    expect(screen.getByText("22,8 В")).toBeTruthy();
    expect(screen.getByText(/Параметры в норме/)).toBeTruthy();
    expect(container.querySelectorAll(".battery-cell")).toHaveLength(6);
  });

  it("blocks charging when the balance lead is disconnected", () => {
    const { container } = render(<BatteryPanel />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Балансировочный разъём подключён" }));
    expect(container.querySelector("[data-battery-panel]")?.getAttribute("data-battery-status")).toBe("error");
    expect(screen.getByText(/Балансировочный разъём не подключён/)).toBeTruthy();
  });

  it("resets the parameters", () => {
    const { container } = render(<BatteryPanel />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Балансировочный разъём подключён" }));
    fireEvent.click(screen.getByRole("button", { name: "Сбросить параметры" }));
    expect(container.querySelector("[data-battery-panel]")?.getAttribute("data-battery-status")).toBe("ok");
  });
});
