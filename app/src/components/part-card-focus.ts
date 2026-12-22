export const PART_CARD_ID = "part-operation-card";

let cardFocusRequested = false;

/** Asks the part card to take focus once it has rendered after a keyboard activation. */
export function requestPartCardFocus() {
  cardFocusRequested = true;
}

/** Focuses the card if a keyboard activation asked for it. Call after the card commits. */
export function focusPartCardIfRequested() {
  if (!cardFocusRequested) return;
  cardFocusRequested = false;
  document.getElementById(PART_CARD_ID)?.focus();
}

/** Returns focus to the part's entry in the list once its card closes. */
export function focusPartListEntry(partId: string) {
  requestAnimationFrame(() => {
    if (document.activeElement && document.activeElement !== document.body) return;
    const entry = document.querySelector<HTMLElement>(`[data-part-id="${partId}"].assembly-part-select`);
    if (entry) {
      entry.focus();
      return;
    }
    document.getElementById("free-assembly-title")?.focus();
  });
}
