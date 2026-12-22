import { getSolderedConnections } from "../config/drone-wiring";
import { getFlightStack } from "../config/flight-stacks";
import { useFreeAssemblyStore } from "../store/free-assembly-store";
import { useStackStore } from "../store/stack-store";
import { droneTargetToWorld } from "./esc-layout";
import { SceneHtml } from "./SceneHtml";

/** Signal names at soldered pads: every joint while the scheme is shown, otherwise only the selected wire. */
export function SolderedLabels() {
  const selectedStackId = useStackStore((state) => state.selectedStackId);
  const solderedWires = useFreeAssemblyStore((state) => state.assembly.solderedWires);
  const selectedWireId = useFreeAssemblyStore((state) => state.selectedWireId);
  const schemeVisible = useFreeAssemblyStore((state) => state.schemeVisible);
  const config = getFlightStack(selectedStackId);
  const connections = getSolderedConnections(config, solderedWires).filter(({ wire }) => schemeVisible || wire.id === selectedWireId);
  if (connections.length === 0) return null;
  return (
    <group userData={{ solderedLabels: connections.length }}>
      {connections.map(({ wire, targetLabel }) => {
        const [x, y, z] = droneTargetToWorld(config, wire.target);
        return (
          <SceneHtml key={wire.id} position={[x, y + 0.12, z]} center zIndexRange={[3, 0]} className="solder-label" style={{ pointerEvents: "none" }}>
            <span data-solder-label={wire.id} title={`${targetLabel}: ${wire.purpose}`}>
              <i style={{ backgroundColor: wire.color }} />
              {wire.signal}
            </span>
          </SceneHtml>
        );
      })}
    </group>
  );
}
