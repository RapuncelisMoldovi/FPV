export const PART_CARD_ID = "part-operation-card";

/** Moves focus into the part card after it renders, so a keyboard user lands on its actions. */
export function focusPartCard() {
  requestAnimationFrame(() => document.getElementById(PART_CARD_ID)?.focus());
}

/** Returns focus to the part's entry in the list once its card closes. */
export function focusPartListEntry(partId: string) {
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-part-id="${partId}"] .assembly-part-select`)?.focus());
}
