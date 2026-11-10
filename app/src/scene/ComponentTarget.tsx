import { useState, type ReactNode } from "react";
import type { ThreeEvent } from "@react-three/fiber";
import type { BoardComponentId } from "../config/board-components";
import type { Point3 } from "../config/flight-stacks";
import { useComponentStore } from "../store/component-store";
import { useLessonStore } from "../store/lesson-store";

interface ComponentTargetProps {
  id: BoardComponentId;
  position: Point3;
  size: Point3;
  disabled?: boolean;
}

export function ComponentVisual({ id, children }: { id: BoardComponentId; children: ReactNode }) {
  const hidden = useComponentStore((state) => state.hiddenComponentIds.includes(id));
  return <group visible={!hidden} userData={{ componentVisualId: id, hidden }}>{children}</group>;
}

export function ComponentTarget({ id, position, size, disabled = false }: ComponentTargetProps) {
  const selected = useComponentStore((state) => state.selectedComponentId === id);
  const hidden = useComponentStore((state) => state.hiddenComponentIds.includes(id));
  const selectComponent = useComponentStore((state) => state.selectComponent);
  const [hovered, setHovered] = useState(false);

  const select = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    selectComponent(id);
  };

  if (hidden || disabled) return null;

  return (
    <mesh
      position={position}
      userData={{ componentId: id }}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={select}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        setHovered(false);
        if (!useLessonStore.getState().draggingPart) document.body.style.cursor = "default";
      }}
    >
      <boxGeometry args={size} />
      <meshBasicMaterial
        color={hovered && !selected ? "#dcffa0" : "#c8f57a"}
        transparent
        opacity={selected ? 0.55 : hovered ? 0.16 : 0}
        wireframe={selected}
        depthWrite={false}
        depthTest={!selected && !hovered}
      />
    </mesh>
  );
}
