import { describe, expect, it } from "vitest";
import { getPowerCompatibilityReason } from "../../../features/free-assembly/compatibility.js";
import { createDefaultEquipment, EQUIPMENT_GROUPS, getEquipmentCompatibilityReason, getPowerSpecs } from "./drone-equipment";
import { FLIGHT_STACKS } from "./flight-stacks";

const optionsOf = (id: string) => EQUIPMENT_GROUPS.find((group) => group.id === id)!.options;

describe("equipment compatibility", () => {
  it("knows the electrical rating of every motor and battery", () => {
    for (const motor of optionsOf("motors")) expect(motor.power?.motorCells, motor.id).toBeDefined();
    for (const battery of optionsOf("battery")) expect(battery.power?.batteryCells, battery.id).toBeDefined();
  });

  it("decides every motor and battery pair and has at least one incompatible pair", () => {
    const verdicts = optionsOf("motors").flatMap((motor) => optionsOf("battery").map((battery) => {
      const selection = { ...createDefaultEquipment(), motors: motor.id, battery: battery.id };
      return getPowerCompatibilityReason(getPowerSpecs(selection)) === null;
    }));
    expect(verdicts).toContain(true);
    expect(verdicts).toContain(false);
  });

  it("starts with a compatible default set", () => {
    expect(getPowerCompatibilityReason(getPowerSpecs(createDefaultEquipment()))).toBeNull();
  });

  it("refuses 6S on the 2400KV motors", () => {
    const selection = { ...createDefaultEquipment(), motors: "emax-eco-2207-2400", battery: "tattu-rline-1300" };
    expect(getPowerCompatibilityReason(getPowerSpecs(selection))?.type).toBe("power-safety");
  });

  it("checks every VTX and stack protocol pair", () => {
    for (const vtx of optionsOf("vtx")) expect(vtx.vtxProtocol, vtx.id).toBeDefined();
    const verdicts = FLIGHT_STACKS.flatMap((stack) => optionsOf("vtx").map((vtx) => {
      const selection = { ...createDefaultEquipment(), vtx: vtx.id };
      return getEquipmentCompatibilityReason(selection, stack.model, stack.vtxProtocol) === null;
    }));
    expect(verdicts).toContain(true);
    expect(verdicts).toContain(false);
    for (const stack of FLIGHT_STACKS.filter((item) => item.vtxProtocol === "tramp")) {
      expect(getEquipmentCompatibilityReason(createDefaultEquipment(), stack.model, stack.vtxProtocol)?.type).toBe("pad");
    }
  });
});
