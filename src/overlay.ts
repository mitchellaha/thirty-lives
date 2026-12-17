/**
 * The B, A, Start overlay. Timeline (t = when the eighth arrow landed, p = the typed pace):
 *
 *   element    role        starts        motion
 *   backdrop   decoration  B (t + p)     fade, together with B
 *   B          lead        t + p         fade + scale 0.8 to 1 (ease-out)
 *   A          lead        t + 2p        same; B leaves at once (crossfade in one grid cell)
 *   Start      lead        t + 3p        same; A leaves at once
 *   all        exit        playback.end  one fade together; the action runs as it starts
 *
 * Reduced motion keeps the pacing (the rhythm is the joke) and drops every transform: the
 * letters swap with a short opacity change. Escape or a click cancels it, no action. Every timer
 * and animation is owned here, so `cancel()` leaves nothing behind.
 *
 * `openOverlay` is the same overlay driven by hand, one `show()` per key the player types (the
 * `typeBA` mode); `playOverlay` drives it from a timed schedule.
 */
import { controllerButton } from "./controller.ts"
import { fade, prefersReducedMotion, winOf, Z_OVERLAY } from "./motion.ts"
import { type BeatLabel, clamp, type Playback } from "./timing.ts"

export interface OverlayHandlers {
  /** At the first `show()`, when the overlay appears. */
  onShow?: () => void
  /** When the overlay starts to fade out (`end()`), unless cancelled first. */
  onEnd: () => void
  /** On Escape, a click, or `cancel()` before the end. */
  onCancel?: () => void
}

export interface OverlayHandle {
  /** Stop and remove the overlay now. A no-op once it has ended. */
  cancel(): void
}

export interface OverlayControls extends OverlayHandle {
  /** Show one button; the first call fades the overlay in. */
  show(label: BeatLabel): void
  /** After `afterMs`, fade out and call `onEnd`. */
  end(afterMs?: number): void
}

/** Open the overlay, empty until the first `show()`. `pace` sets how quickly a button arrives. */
export function openOverlay(doc: Document, on: OverlayHandlers, pace: number): OverlayControls {
  const win = winOf(doc)
  const reduce = prefersReducedMotion(win)
  const enter = Math.round(clamp(pace * 0.8, 140, 260))
  const listening = new AbortController()
  let timer = 0
  let current: HTMLElement | null = null
  let started = false
  // Ended or cancelled: every later call is a no-op.
  let done = false

  const root = doc.createElement("div")
  root.setAttribute("aria-hidden", "true")
  root.dataset.thirtyLivesOverlay = ""
  Object.assign(root.style, {
    position: "fixed",
    inset: "0",
    zIndex: Z_OVERLAY,
    display: "grid",
    placeItems: "center",
    background: "color-mix(in oklab, var(--background, Canvas) 72%, transparent)",
    backdropFilter: "blur(6px)",
    color: "var(--foreground, CanvasText)",
    fontWeight: "900",
    letterSpacing: "-0.04em",
    lineHeight: "1",
    fontSize: "clamp(5rem, 20vw, 15rem)",
    userSelect: "none",
    opacity: "0",
  } satisfies Partial<CSSStyleDeclaration>)

  function show(label: BeatLabel) {
    if (done) return
    if (!started) {
      started = true
      on.onShow?.()
      fade(root, "in", reduce, 180)
    }
    const prev = current
    const el = controllerButton(doc, label)
    el.style.gridArea = "1 / 1"
    root.append(el)
    current = el
    fade(el, "in", reduce, enter, "scale(0.8)")
    if (prev) {
      // The old letter leaves while the new one arrives: one beat, not a queue.
      fade(prev, "out", reduce, 120, "scale(1.06)").finished.then(
        () => prev.remove(),
        () => prev.remove(),
      )
    }
  }

  function finish() {
    done = true
    win.clearTimeout(timer)
    listening.abort()
  }

  function cancel() {
    if (done) return
    finish()
    for (const a of root.getAnimations({ subtree: true })) a.cancel()
    root.remove()
    on.onCancel?.()
  }

  function end(afterMs = 0) {
    if (done) return
    win.clearTimeout(timer)
    timer = win.setTimeout(() => {
      finish()
      root.style.pointerEvents = "none"
      fade(root, "out", reduce, 200)
      // A timer, not the animation's promise: a background tab can stall animations, and the
      // overlay must still leave.
      win.setTimeout(() => root.remove(), reduce ? 100 : 200)
      on.onEnd()
    }, afterMs)
  }

  // The overlay owns the keyboard while it is up: the B, A and Enter a player types after the
  // arrows must not land in the field or open a result. Escape cancels (without also closing
  // the app's dialog); browser shortcuts (Cmd or Ctrl) pass.
  win.addEventListener(
    "keydown",
    (e) => {
      if (e.metaKey || e.ctrlKey) return
      e.preventDefault()
      e.stopPropagation()
      if (e.key === "Escape") cancel()
    },
    { capture: true, signal: listening.signal },
  )
  root.addEventListener(
    "pointerdown",
    (e) => {
      e.preventDefault()
      cancel()
    },
    { signal: listening.signal },
  )
  doc.body.append(root)

  return { show, end, cancel }
}

/** The overlay on a schedule: B, A and Start at their beats, then the end. */
export function playOverlay(
  doc: Document,
  playback: Playback,
  on: OverlayHandlers,
): OverlayControls {
  const win = winOf(doc)
  const overlay = openOverlay(doc, on, playback.pace)
  const timers = playback.beats.map((b) => win.setTimeout(() => overlay.show(b.label), b.at))
  overlay.end(playback.end)
  return {
    ...overlay,
    cancel() {
      for (const t of timers) win.clearTimeout(t)
      overlay.cancel()
    },
  }
}
