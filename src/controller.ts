/** The B, A and Start buttons, styled after the controller. Used by the overlay and the field. */
import type { BeatLabel } from "./timing.ts"

const RED = "oklch(0.6 0.24 28)"

/** The key that types each button with `typeBA`. */
export const BUTTON: Readonly<Record<string, BeatLabel>> = { b: "B", a: "A", Enter: "Start" }

/**
 * One button, sized by its parent's font: a red circle (a red pill for Start) with a bold white
 * label.
 */
export function controllerButton(doc: Document, label: BeatLabel): HTMLSpanElement {
  const el = doc.createElement("span")
  el.textContent = label === "Start" ? "START" : label
  const shape =
    label === "Start"
      ? "font-size:0.3em;padding:0.25em 0.7em;border-radius:999px;letter-spacing:0.04em"
      : "font-size:0.55em;width:1.5em;height:1.5em;border-radius:50%;letter-spacing:0"
  el.style.cssText = `display:grid;place-items:center;background:${RED};color:white;${shape}`
  return el
}
