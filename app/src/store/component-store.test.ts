import { beforeEach, describe, expect, it } from "vitest";
import { useComponentStore } from "./component-store";

describe("component focus and visibility", () => {
  beforeEach(() => {
    useComponentStore.setState({ selectedComponentId: null, hiddenComponentIds: [] });
  });

  it("keeps a hidden component marked after its description is closed", () => {
    useComponentStore.getState().selectComponent("mcu");
    useComponentStore.getState().toggleComponentVisibility("mcu");
    useComponentStore.getState().selectComponent(null);

    expect(useComponentStore.getState().selectedComponentId).toBeNull();
    expect(useComponentStore.getState().hiddenComponentIds).toEqual(["mcu"]);
  });

  it("restores a hidden component without duplicating visibility markers", () => {
    useComponentStore.getState().selectComponent("gyro");
    useComponentStore.getState().toggleComponentVisibility("gyro");
    useComponentStore.getState().showComponent("gyro");
    useComponentStore.getState().showComponent("gyro");

    expect(useComponentStore.getState().hiddenComponentIds).toEqual([]);
    expect(useComponentStore.getState().selectedComponentId).toBeNull();
  });

  it("tracks several hidden components independently", () => {
    useComponentStore.getState().toggleComponentVisibility("mcu");
    useComponentStore.getState().toggleComponentVisibility("usb");
    useComponentStore.getState().toggleComponentVisibility("mcu");

    expect(useComponentStore.getState().hiddenComponentIds).toEqual(["usb"]);
  });

  it("selects a hidden component for inspection and makes it visible", () => {
    useComponentStore.getState().toggleComponentVisibility("mcu");
    useComponentStore.getState().inspectComponent("mcu");

    expect(useComponentStore.getState().selectedComponentId).toBe("mcu");
    expect(useComponentStore.getState().hiddenComponentIds).toEqual([]);
  });
});
