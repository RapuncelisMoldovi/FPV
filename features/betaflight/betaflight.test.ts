import { describe, expect, it } from "vitest";
import {
  BETAFLIGHT_TABS,
  createDefaultBetaflightSetup,
  evaluateBetaflightSetup,
  getCliOutput,
  getSignalPathStatus,
  getTabIssues,
  type BetaflightSetup,
} from "./betaflight.ts";

function fixedSetup(): BetaflightSetup {
  const setup = createDefaultBetaflightSetup();
  setup.ports.UART3 = "vtxSmartAudio";
  setup.receiver = { protocol: "crsf", serialRxPort: "UART2", channelMap: "AETR", modelMatch: true, bindPhrase: "FPV-Lab" };
  setup.modes = { armAux: "AUX1", armRange: "high", angleAux: "AUX2" };
  setup.failsafe = { stage: "drop", delaySeconds: 1, procedure: "auto" };
  setup.motors = { protocol: "dshot600", order: "standard", direction: "propsOut", bidirectionalDshot: true };
  setup.osd = { elements: ["voltage", "current", "rssi", "lq", "timer"], profile: "default" };
  setup.vtx = { protocol: "smartAudio", band: "R", channel: 7, power: "200", pitMode: false, tableLoaded: true };
  setup.cli = { commands: ["diff", "save"], saved: true };
  setup.firmware = {
    target: "speedybee-f405-v4",
    backupSaved: true,
    dfuEntered: true,
    flashed: true,
    restored: true,
    cliChecked: true,
    powerStable: true,
    releaseCandidate: false,
  };
  return setup;
}

describe("betaflight trainer rules", () => {
  it("starts with a setup that needs work", () => {
    const result = evaluateBetaflightSetup(createDefaultBetaflightSetup());
    expect(result.ready).toBe(false);
    expect(result.completedTabs).toBeLessThan(BETAFLIGHT_TABS.length);
    expect(result.issues.some((issue) => issue.code === "receiver-protocol")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "vtx-table")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "cli-save")).toBe(true);
  });

  it("accepts a complete setup", () => {
    const result = evaluateBetaflightSetup(fixedSetup());
    expect(result.ready).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.completedTabs).toBe(BETAFLIGHT_TABS.length);
    for (const tab of BETAFLIGHT_TABS) expect(result.tabStatus[tab]).toBe("ok");
  });

  it("catches UART conflicts and missing VTX port", () => {
    const setup = fixedSetup();
    setup.ports.UART2 = "none";
    setup.ports.UART3 = "serialRx";
    const result = evaluateBetaflightSetup(setup);
    expect(result.issues.some((issue) => issue.code === "serial-port-function")).toBe(true);
    expect(result.issues.some((issue) => issue.code === "serial-port-mismatch")).toBe(true);

    const multiple = fixedSetup();
    multiple.ports.UART4 = "serialRx";
    expect(evaluateBetaflightSetup(multiple).issues.some((issue) => issue.code === "serial-port-multiple")).toBe(true);

    const noVtxPort = fixedSetup();
    noVtxPort.ports.UART3 = "none";
    expect(evaluateBetaflightSetup(noVtxPort).issues.some((issue) => issue.code === "vtx-port-missing")).toBe(true);
  });

  it("checks receiver, modes, failsafe and motors", () => {
    const setup = fixedSetup();
    setup.receiver = { ...setup.receiver, protocol: "sbus", channelMap: "TAER", modelMatch: false, bindPhrase: "FPV Lab" };
    setup.modes = { armAux: "AUX2", armRange: "low", angleAux: "none" };
    setup.failsafe = { stage: "land", delaySeconds: 2, procedure: "manual" };
    setup.motors = { protocol: "pwm", order: "reversed", direction: "propsIn", bidirectionalDshot: false };
    const result = evaluateBetaflightSetup(setup);
    const codes = result.issues.map((issue) => issue.code);
    expect(codes).toEqual(expect.arrayContaining([
      "receiver-protocol", "channel-map", "model-match", "bind-phrase-space",
      "arm-aux", "arm-range", "angle-aux",
      "failsafe-stage", "failsafe-delay", "failsafe-procedure",
      "motor-protocol", "motor-order", "bidirectional-dshot",
    ]));
    expect(result.tabStatus.modes).toBe("error");
  });

  it("lists missing OSD elements and VTX mistakes", () => {
    const setup = fixedSetup();
    setup.osd = { elements: ["voltage"], profile: "default" };
    setup.vtx = { ...setup.vtx, tableLoaded: false, power: "25", pitMode: true, channel: 9 };
    const result = evaluateBetaflightSetup(setup);
    const osd = getTabIssues(result, "osd");
    expect(osd.find((issue) => issue.code === "osd-missing")?.text).toContain("Ток");
    const vtx = getTabIssues(result, "vtx");
    expect(vtx.map((issue) => issue.code)).toEqual(expect.arrayContaining(["vtx-table", "vtx-power", "vtx-pit-mode", "vtx-channel"]));
  });

  it("draws the signal path from the current setup", () => {
    const good = getSignalPathStatus(fixedSetup());
    expect(good.video.every((node) => node.status === "ok")).toBe(true);
    expect(good.control.every((node) => node.status === "ok")).toBe(true);

    const bad = getSignalPathStatus(createDefaultBetaflightSetup());
    expect(bad.video.find((node) => node.id === "vtx")?.status).toBe("error");
    expect(bad.control.find((node) => node.id === "tx")?.status).toBe("error");
    expect(bad.control.find((node) => node.id === "rx")?.status).toBe("error");
  });

  it("keeps the signal path in sync with validation", () => {
    const channelMap = fixedSetup();
    channelMap.receiver.channelMap = "TAER";
    expect(getSignalPathStatus(channelMap).control.find((node) => node.id === "rx")?.status).toBe("error");

    const armRange = fixedSetup();
    armRange.modes.armRange = "low";
    expect(getSignalPathStatus(armRange).control.find((node) => node.id === "fc")?.status).toBe("error");

    const failsafeDelay = fixedSetup();
    failsafeDelay.failsafe.delaySeconds = 2;
    expect(getSignalPathStatus(failsafeDelay).control.find((node) => node.id === "fc")?.status).toBe("error");

    const vtxPower = fixedSetup();
    vtxPower.vtx.power = "25";
    expect(getSignalPathStatus(vtxPower).video.find((node) => node.id === "vtx")?.status).toBe("error");

    const vtxChannel = fixedSetup();
    vtxChannel.vtx.channel = 9;
    expect(getSignalPathStatus(vtxChannel).video.find((node) => node.id === "vtx")?.status).toBe("error");

    const motorProtocol = fixedSetup();
    motorProtocol.motors.protocol = "pwm";
    expect(getSignalPathStatus(motorProtocol).control.find((node) => node.id === "motors")?.status).toBe("error");
  });

  it("warns when every OSD element is selected and when the diff is stale", () => {
    const setup = fixedSetup();
    setup.osd = { elements: ["voltage", "current", "rssi", "lq", "timer", "altitude", "home", "vtxChannel"], profile: "default" };
    const osd = evaluateBetaflightSetup(setup);
    expect(osd.issues.some((issue) => issue.code === "osd-overload")).toBe(true);
    expect(getSignalPathStatus(setup).video.find((node) => node.id === "fc-osd")?.status).toBe("warning");

    const stale = fixedSetup();
    stale.cli = { commands: ["diff", "save"], saved: true, diffStale: true };
    const result = evaluateBetaflightSetup(stale);
    expect(result.issues.some((issue) => issue.code === "cli-diff-stale")).toBe(true);
    expect(result.tabStatus.cli).toBe("error");
  });

  it("prints CLI output for backup and save", () => {
    const setup = fixedSetup();
    expect(getCliOutput("diff", setup)).toContain("CRSF");
    expect(getCliOutput("diff", setup)).toContain("smartAudio");
    expect(getCliOutput("diff", setup)).not.toContain("# save");
    expect(getCliOutput("save", setup)).toContain("Done");
    expect(getCliOutput("help", setup)).toContain("save");
  });
});
