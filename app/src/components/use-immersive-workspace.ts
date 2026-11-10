import { useCallback, useEffect, useState, type RefObject } from "react";

export interface ImmersiveWorkspace {
  active: boolean;
  panelsVisible: boolean;
  workspaceClassName: string;
  toggleFullscreen: () => Promise<void>;
  togglePanels: () => void;
}

export function useImmersiveWorkspace<T extends HTMLElement>(ref: RefObject<T | null>): ImmersiveWorkspace {
  const [nativeActive, setNativeActive] = useState(false);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [panelsVisible, setPanelsVisible] = useState(true);
  const active = nativeActive || fallbackActive;

  useEffect(() => {
    const fullscreenChange = () => {
      const element = ref.current;
      const isActive = Boolean(element && document.fullscreenElement === element);
      setNativeActive(isActive);
      if (!isActive) setPanelsVisible(true);
    };
    document.addEventListener("fullscreenchange", fullscreenChange);
    return () => document.removeEventListener("fullscreenchange", fullscreenChange);
  }, [ref]);

  useEffect(() => {
    if (!active) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [active]);

  const toggleFullscreen = useCallback(async () => {
    const element = ref.current;
    if (!element) return;
    if (document.fullscreenElement === element) {
      await document.exitFullscreen();
      return;
    }
    if (fallbackActive) {
      setFallbackActive(false);
      setPanelsVisible(true);
      return;
    }

    setPanelsVisible(true);
    if (typeof element.requestFullscreen === "function") {
      try {
        await element.requestFullscreen();
        return;
      } catch {
        // Embedded previews and some mobile browsers only allow the fixed-layout fallback.
      }
    }
    setFallbackActive(true);
  }, [fallbackActive, ref]);

  const togglePanels = useCallback(() => setPanelsVisible((visible) => !visible), []);

  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (!ref.current || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "Escape" && fallbackActive) {
        setFallbackActive(false);
        setPanelsVisible(true);
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, select, textarea, [contenteditable='true']")) return;
      const key = event.key.toLowerCase();
      if (key === "f") {
        event.preventDefault();
        void toggleFullscreen();
      } else if (key === "p" && active) {
        event.preventDefault();
        togglePanels();
      }
    };
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, [active, fallbackActive, ref, toggleFullscreen, togglePanels]);

  const workspaceClassName = [
    active ? "fullscreen-active" : "",
    fallbackActive ? "is-immersive" : "",
    active && !panelsVisible ? "interface-hidden" : "",
  ].filter(Boolean).join(" ");

  return { active, panelsVisible, workspaceClassName, toggleFullscreen, togglePanels };
}
