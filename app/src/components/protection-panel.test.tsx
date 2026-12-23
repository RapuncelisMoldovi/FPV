import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useProtectionStore } from "../store/protection-store";
import { ProtectionPanel } from "./ProtectionPanel";

beforeEach(() => {
  useProtectionStore.getState().reset();
});

describe("ProtectionPanel", () => {
  it("starts with an unsafe setup and updates when the drone is powered off", () => {
    const { container } = render(<ProtectionPanel />);
    expect(container.querySelector("[data-protection-panel]")?.getAttribute("data-protection-status")).toBe("error");
    expect(screen.getByText("Дрон под питанием.")).toBeTruthy();
    expect(container.querySelectorAll("[data-protection-step]")).toHaveLength(6);

    fireEvent.click(screen.getByRole("checkbox", { name: "Дрон обесточен" }));
    expect(screen.queryByText("Дрон под питанием.")).toBeNull();
  });
});
