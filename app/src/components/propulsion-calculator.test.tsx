import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PropulsionCalculator } from "./PropulsionCalculator";

describe("PropulsionCalculator", () => {
  it("shows the default 5-inch setup as balanced", () => {
    const { container } = render(<PropulsionCalculator />);
    expect(container.querySelector("[data-propulsion-panel]")?.getAttribute("data-propulsion-status")).toBe("ok");
    expect(screen.getByText("7,38 к 1")).toBeTruthy();
    expect(screen.getByText("4,88 г/Вт")).toBeTruthy();
    expect(container.querySelectorAll(".propulsion-slider")).toHaveLength(6);
  });
});
