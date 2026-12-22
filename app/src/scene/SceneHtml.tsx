import type { ComponentProps } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";

type SceneHtmlProps = ComponentProps<typeof Html>;

/**
 * drei's Html chooses its DOM host when it mounts and rebuilds its React root when the host changes.
 * The canvas connects its events only after the first render of a scene, so a label present in that
 * first render would change host right after mounting and lose its content. Such a label mounts later.
 */
export function SceneHtml(props: SceneHtmlProps) {
  const connected = useThree((state) => Boolean(state.events.connected));
  return connected ? <Html {...props} /> : null;
}
