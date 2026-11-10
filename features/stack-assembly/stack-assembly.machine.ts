export type StackAssemblyState = "ASSEMBLED" | "CABLE_REMOVED" | "FC_REMOVED";

export type StackAssemblyEvent =
  | { type: "REMOVE_CABLE" }
  | { type: "REMOVE_FC" }
  | { type: "INSTALL_FC" }
  | { type: "CONNECT_CABLE" }
  | { type: "RESET" };

export function transitionStackAssembly(
  state: StackAssemblyState,
  event: StackAssemblyEvent,
): StackAssemblyState {
  if (event.type === "RESET") return "ASSEMBLED";
  if (event.type === "REMOVE_CABLE" && state === "ASSEMBLED") return "CABLE_REMOVED";
  if (event.type === "REMOVE_FC" && state === "CABLE_REMOVED") return "FC_REMOVED";
  if (event.type === "INSTALL_FC" && state === "FC_REMOVED") return "CABLE_REMOVED";
  if (event.type === "CONNECT_CABLE" && state === "CABLE_REMOVED") return "ASSEMBLED";
  return state;
}
