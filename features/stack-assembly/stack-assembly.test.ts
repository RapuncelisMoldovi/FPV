import { describe, expect, it } from "vitest";
import { transitionStackAssembly } from "./stack-assembly.machine.js";

describe("stack assembly", () => {
  it("disassembles in the safe order", () => {
    const cableRemoved = transitionStackAssembly("ASSEMBLED", { type: "REMOVE_CABLE" });
    expect(cableRemoved).toBe("CABLE_REMOVED");
    expect(transitionStackAssembly(cableRemoved, { type: "REMOVE_FC" })).toBe("FC_REMOVED");
  });

  it("does not remove FC while the cable connects both boards", () => {
    expect(transitionStackAssembly("ASSEMBLED", { type: "REMOVE_FC" })).toBe("ASSEMBLED");
  });

  it("reassembles in reverse order", () => {
    const installed = transitionStackAssembly("FC_REMOVED", { type: "INSTALL_FC" });
    expect(installed).toBe("CABLE_REMOVED");
    expect(transitionStackAssembly(installed, { type: "CONNECT_CABLE" })).toBe("ASSEMBLED");
  });

  it("does not connect the cable before FC is installed", () => {
    expect(transitionStackAssembly("FC_REMOVED", { type: "CONNECT_CABLE" })).toBe("FC_REMOVED");
  });

  it("resets to an assembled stack", () => {
    expect(transitionStackAssembly("FC_REMOVED", { type: "RESET" })).toBe("ASSEMBLED");
  });
});
