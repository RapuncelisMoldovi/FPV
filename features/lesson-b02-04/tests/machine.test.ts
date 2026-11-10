import { describe, expect, it } from "vitest";
import type { LessonMachineEvent, LessonMode } from "../lesson.events.js";
import { createLessonState, transitionLesson, type LessonState } from "../lesson.machine.js";

function send(state: LessonState, event: LessonMachineEvent): LessonState {
  return transitionLesson(state, event);
}

function atInspection(mode: LessonMode = "Guided"): LessonState {
  const events: LessonMachineEvent[] = [
    { type: "START" },
    { type: "CONFIRM_SAFETY" },
    { type: "CONFIRM_PREPARATION" },
    { type: "FIX_BOARD" },
    { type: "TIN_PAD" },
    { type: "POSITION_WIRE" },
    { type: "JOINT_READY" },
    { type: "SOLDER_VOLUME_REACHED" },
    { type: "STOP_SOLDER_FEED" },
    { type: "REMOVE_IRON" },
    { type: "JOINT_SOLIDIFIED" },
  ];
  return events.reduce(send, createLessonState(mode));
}

describe("B02.04 — конечный автомат", () => {
  it("проходит полный путь S00–S12 в Guided", () => {
    let state = atInspection();
    expect(state.step).toBe("S11");
    expect(state.phase).toBe("INSPECTION");
    expect(state.boardFixed).toBe(true);
    expect(state.padTinned).toBe(true);
    expect(state.jointSolid).toBe(true);

    state = send(state, { type: "VIEW_INSPECTION", view: "TOP" });
    state = send(state, { type: "VIEW_INSPECTION", view: "SIDE" });
    state = send(state, { type: "COMPLETE_INSPECTION" });
    expect(state.step).toBe("S12");
    expect(state.phase).toBe("COMPLETE");
    expect(state.inspectionCompleted).toBe(true);
    expect(state.resultReached).toBe(true);
  });

  it("не позволяет пропустить обязательные этапы", () => {
    const initial = createLessonState();
    expect(send(initial, { type: "FIX_BOARD" })).toBe(initial);
    expect(send(initial, { type: "JOINT_SOLIDIFIED" })).toBe(initial);
    expect(send(initial, { type: "COMPLETE_INSPECTION" })).toBe(initial);
  });

  it("требует два ракурса осмотра в Guided", () => {
    let state = atInspection();
    const withoutViews = send(state, { type: "COMPLETE_INSPECTION" });
    expect(withoutViews).toBe(state);

    state = send(state, { type: "VIEW_INSPECTION", view: "TOP" });
    expect(send(state, { type: "COMPLETE_INSPECTION" })).toBe(state);
    state = send(state, { type: "VIEW_INSPECTION", view: "TOP" });
    expect(state.inspectionViews).toEqual(["TOP"]);

    state = send(state, { type: "VIEW_INSPECTION", view: "SIDE" });
    expect(send(state, { type: "COMPLETE_INSPECTION" }).step).toBe("S12");
  });

  it.each(["Practice", "Assessment"] as const)(
    "позволяет завершить осмотр без обязательных ракурсов в %s",
    (mode) => {
      const state = send(atInspection(mode), { type: "COMPLETE_INSPECTION" });
      expect(state.step).toBe("S12");
      expect(state.inspectionCompleted).toBe(true);
    },
  );

  it("сохраняет этап при паузе и блокирует рабочие события", () => {
    const beforePause = atInspection();
    const paused = send(beforePause, { type: "PAUSE" });
    expect(paused.phase).toBe("PAUSED");
    expect(paused.resumeStep).toBe("S11");
    expect(send(paused, { type: "VIEW_INSPECTION", view: "TOP" })).toBe(paused);

    const resumed = send(paused, { type: "RESUME" });
    expect(resumed.step).toBe(beforePause.step);
    expect(resumed.phase).toBe(beforePause.phase);
    expect(resumed.resumeStep).toBeNull();
  });

  it("повтор рабочего этапа очищает только его состояние", () => {
    const beforeRetry = atInspection();
    const cooling = send(beforeRetry, { type: "PAUSE" });
    const resumed = send(cooling, { type: "RESUME" });
    const retrySource = { ...resumed, step: "S10", phase: "COOLING" } as const;
    const retried = send(retrySource, { type: "RETRY_STEP" });

    expect(retried.step).toBe("S06");
    expect(retried.boardFixed).toBe(true);
    expect(retried.padTinned).toBe(true);
    expect(retried.jointReady).toBe(false);
    expect(retried.jointSolid).toBe(false);
    expect(retried.inspectionViews).toEqual([]);
  });

  it("запрещает повтор этапа в Assessment", () => {
    const state = atInspection("Assessment");
    expect(send(state, { type: "RETRY_STEP" })).toBe(state);
  });

  it("новая попытка полностью сбрасывает состояние", () => {
    const state = send(atInspection(), { type: "RESTART" });
    expect(state.attempt).toBe(2);
    expect(state.step).toBe("S00");
    expect(state.boardFixed).toBe(false);
    expect(state.padTinned).toBe(false);
    expect(state.defects).toEqual([]);
  });

  it("перемычка открывает восстановление, а не автоматический успех", () => {
    const source = atInspection();
    const remediation = send(source, { type: "DEFECT_DETECTED", defect: "JOINT-BRIDGE" });
    expect(remediation.phase).toBe("REMEDIATION");
    expect(remediation.remediationReturnStep).toBe("S11");
    expect(remediation.defects).toContain("JOINT-BRIDGE");

    const returned = send(remediation, { type: "RETURN_FROM_REMEDIATION" });
    expect(returned.step).toBe(source.step);
    expect(returned.phase).toBe(source.phase);
    expect(returned.defects).toContain("JOINT-BRIDGE");
  });

  it("повреждение площадки завершает текущую попытку", () => {
    const state = send(atInspection(), { type: "DEFECT_DETECTED", defect: "PAD-LIFT" });
    expect(state.step).toBe("S12");
    expect(state.phase).toBe("COMPLETE");
    expect(state.resultReached).toBe(true);
    expect(state.attemptEnded).toBe(true);
  });
});
