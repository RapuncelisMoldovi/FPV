import { beforeEach, describe, expect, it } from "vitest";
import { createDefaultBetaflightSetup, evaluateBetaflightSetup } from "../../../features/betaflight/betaflight.js";
import { useBetaflightStore } from "./betaflight-store";

beforeEach(() => {
  useBetaflightStore.setState({
    setup: createDefaultBetaflightSetup(),
    activeTab: "ports",
    mode: "training",
    checked: false,
  });
});

describe("BetaflightStore", () => {
  it("marks saved settings as unsaved and the diff as stale after a change", () => {
    useBetaflightStore.getState().runCliCommand("diff");
    useBetaflightStore.getState().runCliCommand("save");
    expect(useBetaflightStore.getState().setup.cli.saved).toBe(true);
    expect(useBetaflightStore.getState().setup.cli.diffStale).toBe(false);

    useBetaflightStore.getState().setVtx({ power: "200" });
    expect(useBetaflightStore.getState().setup.cli.saved).toBe(false);
    expect(useBetaflightStore.getState().setup.cli.diffStale).toBe(true);

    const result = evaluateBetaflightSetup(useBetaflightStore.getState().setup);
    expect(result.issues.some((issue) => issue.code === "cli-diff-stale")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "cli-save")).toBe(true);

    useBetaflightStore.getState().runCliCommand("diff");
    expect(useBetaflightStore.getState().setup.cli.diffStale).toBe(false);
    expect(useBetaflightStore.getState().setup.cli.saved).toBe(false);
  });

  it("keeps the diff output from the moment the command ran", () => {
    useBetaflightStore.getState().runCliCommand("diff");
    const before = useBetaflightStore.getState().setup.cli.outputs?.diff;
    expect(before).toContain("R7");

    useBetaflightStore.getState().setVtx({ band: "F" });
    expect(useBetaflightStore.getState().setup.cli.outputs?.diff).toBe(before);
  });
});
