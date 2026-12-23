import { useMemo } from "react";
import { VTX_PROTOCOL_LABELS } from "../../../features/free-assembly/compatibility.js";
import { createBuildPassport, type BuildPassport } from "../../../features/free-assembly/passport.js";
import { EQUIPMENT_GROUPS, getEquipmentOption } from "../config/drone-equipment";
import { getFlightStack } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";

export function useBuildPassport(): BuildPassport {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const timer = useFreeAssemblyStore((state) => state.timer);
  const mistakes = useFreeAssemblyStore((state) => state.mistakes);
  const mode = useFreeAssemblyStore((state) => state.mode);
  const lastAttempt = useFreeAssemblyStore((state) => state.lastAttempt);
  const equipment = useFreeAssemblyStore((state) => state.equipment);
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const stack = getFlightStack(selectedStackId);
  const { brand, model, fcName, escName, mcu, gyro, current, voltage, vtxProtocol, blackbox, dimensions } = stack;
  return useMemo(() => createBuildPassport({
    stack: {
      brand,
      model,
      fcName,
      escName,
      mcu,
      gyro,
      current,
      voltage,
      vtxProtocol: VTX_PROTOCOL_LABELS[vtxProtocol],
      blackbox,
      dimensions,
    },
    equipment: EQUIPMENT_GROUPS.map((group) => {
      const option = getEquipmentOption(group.id, equipment[group.id]);
      return { category: group.id, label: group.label, name: option.name, spec: option.spec };
    }),
    assembly,
    mode,
    elapsedMs: timer.elapsedMs,
    mistakes,
    lastAttempt,
    generatedAt: new Date().toISOString(),
  }), [assembly, blackbox, brand, current, dimensions, equipment, escName, fcName, gyro, lastAttempt, mcu, mistakes, mode, model, timer.elapsedMs, voltage, vtxProtocol]);
}
