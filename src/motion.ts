/** Shared motion constants and helpers. DOM only, no framework. */

/** Strong ease-out: quick start, soft landing. Every entrance and exit here uses it. */
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)"

/** Above any app layer (dialogs, popovers); the overlay sits one above the glyphs. */
export const Z_GLYPHS = "2147483646"
export const Z_OVERLAY = "2147483647"

export const winOf = (doc: Document): Window => doc.defaultView ?? window

export function prefersReducedMotion(win: Window): boolean {
  return win.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
}

/**
 * Fade `el` in or out with the house easing. With motion allowed, `transform` is where an
 * entrance starts or an exit ends; reduced motion drops it and takes 100ms.
 */
export function fade(
  el: Element,
  dir: "in" | "out",
  reduce: boolean,
  ms: number,
  transform?: string,
): Animation {
  const from: Keyframe = { opacity: dir === "in" ? 0 : 1 }
  const to: Keyframe = { opacity: dir === "in" ? 1 : 0 }
  if (transform && !reduce) {
    if (dir === "in") from.transform = transform
    else to.transform = transform
  }
  return el.animate([from, to], {
    duration: reduce ? 100 : ms,
    easing: EASE_OUT,
    fill: dir === "in" ? "both" : "forwards",
  })
}
