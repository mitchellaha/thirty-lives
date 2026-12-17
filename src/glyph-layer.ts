/**
 * Draws the keys typed so far over an input, in place of its text: arrows as block arrows, and
 * (in the field mode) B, A and Start as small controller buttons. The input's value is never
 * written (an app may bind it to a search term): its text, caret and placeholder go transparent
 * and a fixed layer, tracking the input's box every frame, shows the keys. `hide()` puts the
 * input back exactly as it was.
 */
import { BUTTON, controllerButton } from "./controller.ts"
import { fade, prefersReducedMotion, winOf, Z_GLYPHS } from "./motion.ts"

// One block arrow, pointing up, rotated for the other three so every direction is the same shape
// and size. A translucent copy sits a little lower as the 3D edge; both take the field's color.
const ARROW = "M12 2.5 21 12h-5v8.5H8V12H3z"
const TURN: Readonly<Record<string, number>> = {
  ArrowUp: 0,
  ArrowRight: 90,
  ArrowDown: 180,
  ArrowLeft: 270,
}
const arrowSvg = (deg: number) =>
  `<svg viewBox="0 0 24 25" width="1em" height="1em" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" style="display:block">` +
  `<path d="${ARROW}" opacity="0.45" transform="translate(0 2) rotate(${deg} 12 11.5)"/>` +
  `<path d="${ARROW}" transform="rotate(${deg} 12 11.5)"/></svg>`

export interface GlyphLayer {
  /** Draw `keys` (pattern keys: arrows, then b, a, Enter). */
  show(keys: readonly string[]): void
  hide(): void
}

type Field = HTMLInputElement | HTMLTextAreaElement

export function createGlyphLayer(input: Field): GlyphLayer {
  const doc = input.ownerDocument
  const win = winOf(doc)
  let frame = 0
  // The layer and the input styles it replaced, while it is up.
  let mounted: {
    el: HTMLDivElement
    color: string
    caret: string
    placeholder: string | null
  } | null = null

  // Per frame only the box is read; padding and font are read once, at mount.
  function place(el: HTMLDivElement) {
    const r = input.getBoundingClientRect()
    const s = el.style
    s.left = `${r.left}px`
    s.top = `${r.top}px`
    s.width = `${r.width}px`
    s.height = `${r.height}px`
    s.fontSize = `${Math.round(Math.min(r.height * 0.72, 44))}px`
    frame = win.requestAnimationFrame(() => place(el))
  }

  function mount(): HTMLDivElement {
    const cs = win.getComputedStyle(input)
    const el = doc.createElement("div")
    el.setAttribute("aria-hidden", "true")
    el.dataset.thirtyLivesGlyphs = ""
    Object.assign(el.style, {
      position: "fixed",
      zIndex: Z_GLYPHS,
      pointerEvents: "none",
      display: "flex",
      alignItems: "center",
      gap: "0.12em",
      overflow: "hidden",
      whiteSpace: "nowrap",
      boxSizing: "border-box",
      paddingLeft: `${parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth)}px`,
      color: cs.color,
      fontFamily: cs.fontFamily,
      fontWeight: "800",
      lineHeight: "1",
    } satisfies Partial<CSSStyleDeclaration>)
    mounted = {
      el,
      color: input.style.color,
      caret: input.style.caretColor,
      placeholder: input.getAttribute("placeholder"),
    }
    doc.body.append(el)
    input.style.color = "transparent"
    input.style.caretColor = "transparent"
    if (mounted.placeholder !== null) input.setAttribute("placeholder", "")
    place(el)
    return el
  }

  return {
    show(keys) {
      const el = mounted?.el ?? mount()
      // Keys only ever append, so add the new ones and leave the drawn ones still.
      while (el.childElementCount > keys.length) el.lastElementChild?.remove()
      const reduce = prefersReducedMotion(win)
      for (let i = el.childElementCount; i < keys.length; i++) {
        const key = keys[i]
        let item: HTMLElement
        if (key in TURN) {
          item = doc.createElement("span")
          item.innerHTML = arrowSvg(TURN[key])
        } else item = controllerButton(doc, BUTTON[key])
        el.append(item)
        fade(item, "in", reduce, 160, "translateY(35%) scale(0.85)")
      }
    },
    hide() {
      if (!mounted) return
      win.cancelAnimationFrame(frame)
      mounted.el.remove()
      input.style.color = mounted.color
      input.style.caretColor = mounted.caret
      if (mounted.placeholder !== null) input.setAttribute("placeholder", mounted.placeholder)
      mounted = null
    },
  }
}
