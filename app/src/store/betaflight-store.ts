import { create } from "zustand";
import {
  createDefaultBetaflightSetup,
  getCliOutput,
  type BetaflightSetup,
  type BetaflightTab,
  type CliCommand,
  type OsdElementId,
  type UartFunction,
  type UartId,
} from "../../../features/betaflight/betaflight.js";
import type { FirmwareSetup } from "../../../features/betaflight/firmware.js";

export type BetaflightMode = "training" | "exam";

export interface BetaflightStore {
  setup: BetaflightSetup;
  activeTab: BetaflightTab;
  mode: BetaflightMode;
  checked: boolean;
  setActiveTab: (tab: BetaflightTab) => void;
  setMode: (mode: BetaflightMode) => void;
  setUartFunction: (uart: UartId, fn: UartFunction) => void;
  setReceiver: (patch: Partial<BetaflightSetup["receiver"]>) => void;
  setModes: (patch: Partial<BetaflightSetup["modes"]>) => void;
  setFailsafe: (patch: Partial<BetaflightSetup["failsafe"]>) => void;
  setMotors: (patch: Partial<BetaflightSetup["motors"]>) => void;
  toggleOsdElement: (id: OsdElementId) => void;
  setVtx: (patch: Partial<BetaflightSetup["vtx"]>) => void;
  setFirmware: (patch: Partial<FirmwareSetup>) => void;
  runCliCommand: (command: CliCommand) => void;
  reset: () => void;
  check: () => void;
}

function markUnsaved(setup: BetaflightSetup): BetaflightSetup {
  const { cli } = setup;
  return {
    ...setup,
    cli: {
      ...cli,
      saved: false,
      diffStale: cli.commands.includes("diff") ? true : cli.diffStale,
    },
  };
}

export const useBetaflightStore = create<BetaflightStore>()((set) => ({
  setup: createDefaultBetaflightSetup(),
  activeTab: "ports",
  mode: "training",
  checked: false,
  setActiveTab: (activeTab) => set({ activeTab }),
  setMode: (mode) => set({ mode, checked: false }),
  setUartFunction: (uart, fn) => set((state) => ({
    setup: markUnsaved({ ...state.setup, ports: { ...state.setup.ports, [uart]: fn } }),
    checked: false,
  })),
  setReceiver: (patch) => set((state) => ({
    setup: markUnsaved({ ...state.setup, receiver: { ...state.setup.receiver, ...patch } }),
    checked: false,
  })),
  setModes: (patch) => set((state) => ({
    setup: markUnsaved({ ...state.setup, modes: { ...state.setup.modes, ...patch } }),
    checked: false,
  })),
  setFailsafe: (patch) => set((state) => ({
    setup: markUnsaved({ ...state.setup, failsafe: { ...state.setup.failsafe, ...patch } }),
    checked: false,
  })),
  setMotors: (patch) => set((state) => ({
    setup: markUnsaved({ ...state.setup, motors: { ...state.setup.motors, ...patch } }),
    checked: false,
  })),
  toggleOsdElement: (id) => set((state) => {
    const elements = state.setup.osd.elements.includes(id)
      ? state.setup.osd.elements.filter((element) => element !== id)
      : [...state.setup.osd.elements, id];
    return {
      setup: markUnsaved({ ...state.setup, osd: { ...state.setup.osd, elements } }),
      checked: false,
    };
  }),
  setVtx: (patch) => set((state) => ({
    setup: markUnsaved({ ...state.setup, vtx: { ...state.setup.vtx, ...patch } }),
    checked: false,
  })),
  setFirmware: (patch) => set((state) => ({
    setup: markUnsaved({ ...state.setup, firmware: { ...state.setup.firmware, ...patch } }),
    checked: false,
  })),
  runCliCommand: (command) => set((state) => {
    const commands = state.setup.cli.commands.includes(command)
      ? state.setup.cli.commands
      : [...state.setup.cli.commands, command];
    return {
      setup: {
        ...state.setup,
        cli: {
          ...state.setup.cli,
          commands,
          outputs: { ...state.setup.cli.outputs, [command]: getCliOutput(command, state.setup) },
          saved: state.setup.cli.saved || command === "save",
          diffStale: command === "diff" ? false : state.setup.cli.diffStale,
        },
      },
      checked: false,
    };
  }),
  reset: () => set({ setup: createDefaultBetaflightSetup(), checked: false }),
  check: () => set({ checked: true }),
}));
