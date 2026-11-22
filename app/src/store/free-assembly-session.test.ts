import { describe, expect, it } from "vitest";
import {
  createFreeAssemblyState,
  setDronePartInstalled,
} from "../../../features/free-assembly/free-assembly.js";
import { createDefaultEquipment } from "../config/drone-equipment";
import { parseSession, serializeSession, SESSION_VERSION, type FreeAssemblySession } from "./free-assembly-session";

function createSession(): FreeAssemblySession {
  const assembly = setDronePartInstalled(createFreeAssemblyState(), "frame.bottom", true);
  return {
    assembly: { ...assembly, solderedWires: { ...assembly.solderedWires, "camera:0": true }, poweredOn: true, testingMotorId: "motor.2" },
    stackLayers: { upper: [0, 1.6, 0], lower: [0, 0, 0] },
    equipment: createDefaultEquipment(),
    stackId: "tmotor-f7-se",
    activeSection: "wiring",
    configuring: false,
    mode: "exam",
    mistakes: [{ type: "order", subject: "Верхняя пластина", atMs: 1200, problem: "Рама закрыта рано.", consequence: "Стек недоступен.", fix: "Сначала завершите монтаж." }],
    timer: { elapsedMs: 5000, runningSince: 1000, started: true, finished: false },
    summaryDismissed: false,
    lastAttempt: null,
  };
}

describe("free assembly session", () => {
  it("restores the workbench it saved", () => {
    const session = createSession();
    const restored = parseSession(serializeSession(session));
    expect(restored?.assembly.parts["frame.bottom"].installed).toBe(true);
    expect(restored?.assembly.solderedWires["camera:0"]).toBe(true);
    expect(restored?.stackLayers).toEqual(session.stackLayers);
    expect(restored?.stackId).toBe("tmotor-f7-se");
    expect(restored?.activeSection).toBe("wiring");
    expect(restored?.configuring).toBe(false);
  });

  it("restores the mode and the mistake journal", () => {
    const restored = parseSession(serializeSession(createSession()));
    expect(restored?.mode).toBe("exam");
    expect(restored?.mistakes).toEqual(createSession().mistakes);
  });

  it("restores the previous completed attempt", () => {
    const session = createSession();
    session.lastAttempt = { finishedAt: 4000, elapsedMs: 5000, mode: "training", mistakes: session.mistakes };
    expect(parseSession(serializeSession(session))?.lastAttempt).toEqual(session.lastAttempt);
  });

  it("does not count the time the page was closed", () => {
    const saved = serializeSession(createSession(), 3000);
    const restored = parseSession(saved, 60_000);
    expect(restored?.timer).toEqual({ elapsedMs: 7000, runningSince: 60_000, started: true, finished: false });
  });

  it("always restores the drone switched off and stops the active motor", () => {
    const assembly = parseSession(serializeSession(createSession()))?.assembly;
    expect(assembly?.poweredOn).toBe(false);
    expect(assembly?.testingMotorId).toBeNull();
    expect(assembly?.motorDirections["motor.2"]).toBe("cw");
  });

  it("discards a save of another version", () => {
    const data = JSON.parse(serializeSession(createSession()));
    expect(parseSession(JSON.stringify({ ...data, version: SESSION_VERSION + 1 }))).toBeNull();
  });

  it("discards broken or incomplete data", () => {
    expect(parseSession(null)).toBeNull();
    expect(parseSession("{not json")).toBeNull();
    const data = JSON.parse(serializeSession(createSession()));
    delete data.assembly.parts["frame.top"];
    expect(parseSession(JSON.stringify(data))).toBeNull();
  });

  it("falls back to a known option for an unknown equipment id", () => {
    const data = JSON.parse(serializeSession(createSession()));
    data.equipment.frame = "removed-frame";
    expect(parseSession(JSON.stringify(data))?.equipment.frame).toBe(createDefaultEquipment().frame);
  });
});
