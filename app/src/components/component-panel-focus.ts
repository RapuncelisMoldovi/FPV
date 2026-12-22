export const COMPONENT_PANEL_ID = "component-detail-panel";

let panelFocusRequested = false;

export function requestComponentPanelFocus() {
  panelFocusRequested = true;
}

export function focusComponentPanelIfRequested() {
  if (!panelFocusRequested) return;
  panelFocusRequested = false;
  document.getElementById(COMPONENT_PANEL_ID)?.focus();
}

export function focusBoardComponentPicker() {
  requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    const picker = document.querySelector<HTMLElement>("#board-component-picker .choice-select-trigger");
    if (picker) picker.focus();
    else document.getElementById("free-assembly-title")?.focus();
  });
}
