import { describe, expect, it } from "vitest";
import {
  clampToWorkbench,
  CONTACT_ZONES,
  getBoardPositionAccuracy,
  getIronZone,
  getSolderZone,
  getWirePositionAccuracy,
  WORKBENCH_BOUNDS,
} from "../geometry/interaction.zones.js";

describe("B02.04 — координатные интерактивные зоны", () => {
  it("распознаёт стык, площадку, изоляцию и подставку", () => {
    expect(getIronZone(CONTACT_ZONES.joint)).toBe("joint");
    expect(getIronZone({ x: CONTACT_ZONES.pad.x, z: CONTACT_ZONES.pad.z - 0.25 })).toBe("pad");
    expect(getIronZone(CONTACT_ZONES.insulation)).toBe("insulation");
    expect(getIronZone(CONTACT_ZONES.stand)).toBe("stand");
    expect(getIronZone({ x: 2, z: -2 })).toBe("other");
  });

  it("даёт стыку приоритет в пересечении с площадкой", () => {
    expect(getIronZone(CONTACT_ZONES.joint)).toBe("joint");
  });

  it("учитывает границу зоны включительно", () => {
    expect(getIronZone({ x: CONTACT_ZONES.joint.x + CONTACT_ZONES.joint.radius, z: CONTACT_ZONES.joint.z })).toBe("joint");
  });

  it("различает припой на стыке, соседней площадке и жале", () => {
    const iron = { x: 2, z: 2 };
    expect(getSolderZone(CONTACT_ZONES.joint, iron)).toBe("joint");
    expect(getSolderZone({ x: 0.1, z: CONTACT_ZONES.adjacentPad.z }, iron)).toBe("adjacentPad");
    expect(getSolderZone({ x: 2.2, z: 2 }, iron)).toBe("tip");
    expect(getSolderZone({ x: -2, z: 2 }, iron)).toBe("other");
  });

  it("вычисляет непрерывную точность положения провода", () => {
    expect(getWirePositionAccuracy(CONTACT_ZONES.joint)).toBe(1);
    expect(getWirePositionAccuracy({ x: CONTACT_ZONES.joint.x, z: CONTACT_ZONES.joint.z + 0.5 })).toBeCloseTo(0.4386, 3);
    expect(getWirePositionAccuracy({ x: CONTACT_ZONES.joint.x, z: CONTACT_ZONES.joint.z + 1 })).toBe(0);
  });

  it("оценивает установку полётного контроллера на монтажное место", () => {
    expect(getBoardPositionAccuracy({ x: 0, z: 0 })).toBe(1);
    expect(getBoardPositionAccuracy({ x: 0.5, z: 0 })).toBeCloseTo(0.5, 3);
    expect(getBoardPositionAccuracy({ x: 0.8, z: 0 })).toBe(0);
  });

  it("не позволяет вытолкнуть инструмент за пределы стола", () => {
    expect(clampToWorkbench({ x: 20, z: -20 })).toEqual({
      x: WORKBENCH_BOUNDS.maxX,
      z: WORKBENCH_BOUNDS.minZ,
    });
  });
});
