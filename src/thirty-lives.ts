/**
 * The Konami easter egg for one text input, as a Svelte 5 attachment:
 *
 *   <input {@attach thirtyLives({ action: () => toast("Up up down down...") })} />
 *
 * `thirtyLives()` builds the attachment; `attachThirtyLives(input, options)` is the same thing as
 * a plain function that returns its cleanup, for an `$effect` on a bound ref or for non-Svelte
 * callers.
 *
 * With the input focused, an ArrowUp as the first key enters sequence mode: the input shows the
 * arrows typed so far as large glyphs and the arrows do not move the caret (or reach the app's
 * own key handlers). A wrong key, a long pause or losing focus puts the input back and the key
 * behaves normally; the next ArrowUp can start over. The full sequence plays B, A, Start at the
 * typed pace, then runs `action`. `typeBA` has the player type B, A and Enter (Start) too, and
 * `showBA` puts B, A and Start in the full-screen overlay (default) or in the field after the
 * arrows, as small controller buttons. The two combine freely.
 */
import type { Attachment } from "svelte/attachments"
import { BUTTON } from "./controller.ts"
import { createGlyphLayer } from "./glyph-layer.ts"
import { winOf } from "./motion.ts"
import { type OverlayControls, type OverlayHandlers, openOverlay, playOverlay } from "./overlay.ts"
import { ARMED, ARROWS, ARROWS_BA, type SequenceState, step } from "./sequence.ts"
import { type PaceOptions, pace, playback } from "./timing.ts"

export interface ThirtyLivesOptions {
  /** What runs after "Start": a URL to navigate to, or any callback (open a menu, a toast...). */
  action: string | (() => void)
  /** A pause longer than this between two keys abandons the attempt. Default 2000ms. */
  timeoutMs?: number
  /** Clamp and fallback for the measured pace. */
  pace?: PaceOptions
  /** The player types B, A and Enter (Start) after the arrows. Default false: they play alone. */
  typeBA?: boolean
  /** Where B, A and Start show: the full-screen overlay (default) or the field, after the arrows. */
  showBA?: "overlay" | "field"
}

type Field = HTMLInputElement | HTMLTextAreaElement

const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn", "OS"])

export function attachThirtyLives(input: Field, options: ThirtyLivesOptions): () => void {
  const doc = input.ownerDocument
  const win = winOf(doc)
  const layer = createGlyphLayer(input)
  const pattern = options.typeBA ? ARROWS_BA : ARROWS
  const inField = options.showBA === "field"
  const timeoutMs = options.timeoutMs ?? 2000
  const listening = new AbortController()
  let state: SequenceState = ARMED
  // The overlay on screen, if any: typed into (typeBA) or playing on its own.
  let overlay: OverlayControls | null = null
  // In the field: B, A and Start's beats, and the hold before the action.
  let timers: number[] = []
  // Ends an attempt left idle past the timeout, so the glyphs or a typed overlay never wait on a
  // key that is not coming.
  let idle = 0

  /** Drop any field playback still pending and put the field back. */
  function stopPlayback() {
    for (const t of timers) win.clearTimeout(t)
    timers = []
    layer.hide()
  }

  /** Back to waiting for a first key: field restored, nothing scheduled. */
  function reset() {
    win.clearTimeout(idle)
    stopPlayback()
    state = ARMED
  }

  /** Stop the attempt. An open overlay cancels, and its `onCancel` resets. */
  function abandon() {
    if (overlay) overlay.cancel()
    else reset()
  }

  const handlers: OverlayHandlers = {
    onShow: () => layer.hide(),
    onEnd: () => {
      overlay = null
      run()
    },
    // Escape, a click, or an abandoned attempt: the next ArrowUp starts afresh.
    onCancel: () => {
      overlay = null
      reset()
    },
  }

  function run() {
    const { action } = options
    if (typeof action === "string") win.location.assign(action)
    else action()
  }

  /** After `ms`, put the field back and run the action. */
  function finish(ms: number) {
    timers.push(
      win.setTimeout(() => {
        layer.hide()
        run()
      }, ms),
    )
  }

  /** The keys typed so far: in the field, or past the arrows (typeBA) in the overlay. */
  function shown(keys: readonly string[], times: readonly number[]) {
    if (inField || keys.length <= ARROWS.length) return layer.show(keys)
    overlay ??= openOverlay(doc, handlers, pace(times, options.pace))
    overlay.show(BUTTON[keys[keys.length - 1]])
  }

  function complete(times: readonly number[]) {
    const p = playback(times, options.pace)
    if (overlay) {
      // typeBA in the overlay: Enter is Start.
      overlay.show("Start")
      overlay.end(p.hold)
      return
    }
    layer.show(pattern)
    if (options.typeBA) return finish(p.hold)
    if (!inField) {
      overlay = playOverlay(doc, p, handlers)
      return
    }
    // B, A and Start join the arrows in the field on the overlay's beats.
    p.beats.forEach((b, i) => {
      const keys = ARROWS_BA.slice(0, ARROWS.length + i + 1)
      timers.push(win.setTimeout(() => layer.show(keys), b.at))
    })
    finish(p.end)
  }

  // Window capture: ahead of every app handler (Svelte's delegated ones, a command list's
  // arrow navigation), so a held-back key reaches nothing else.
  function onKey(e: KeyboardEvent) {
    if (e.target !== input || doc.activeElement !== input) return
    if (MODIFIERS.has(e.key)) return
    if (e.repeat) {
      // A held arrow is one press, not several.
      if (state.status === "active") {
        e.preventDefault()
        e.stopPropagation()
      }
      return
    }
    // Shift may type a capital B or A, never a Shift+arrow.
    const plain =
      !(e.isComposing || e.metaKey || e.ctrlKey || e.altKey) && !(e.shiftKey && e.key.length > 1)
    const s = step(state, plain ? e.key : "Other", e.timeStamp, { timeoutMs, pattern })
    state = s.state
    win.clearTimeout(idle)
    if (s.consume) {
      e.preventDefault()
      e.stopPropagation()
    }
    // Field playback outlives a blur, so a refocused field can start over while it is pending:
    // the new attempt replaces it rather than having its glyphs and action land on top.
    if (s.event === "start" && timers.length) stopPlayback()
    if (s.state.status === "active") {
      idle = win.setTimeout(abandon, timeoutMs)
      shown(s.state.keys, s.state.times)
    } else if (s.event === "abort") abandon()
    else if (s.event === "complete") complete(s.times ?? [])
  }

  function onFocus() {
    state = ARMED
  }

  function onBlur() {
    if (state.status === "active") abandon()
    state = ARMED
  }

  // Text that arrives without a keydown (paste, IME, autocorrect, drag and drop) is a wrong key.
  function onInput() {
    if (state.status === "active") abandon()
  }

  const opts = { signal: listening.signal }
  win.addEventListener("keydown", onKey, { ...opts, capture: true })
  input.addEventListener("focus", onFocus, opts)
  input.addEventListener("blur", onBlur, opts)
  input.addEventListener("input", onInput, opts)

  return () => {
    listening.abort()
    // Unmounting mid-show (the dialog closed) stops it without running the action.
    abandon()
  }
}

/** `attachThirtyLives` as a Svelte 5 attachment: `<input {@attach thirtyLives({ action })} />`. */
export function thirtyLives(options: ThirtyLivesOptions): Attachment<Field> {
  return (input) => attachThirtyLives(input, options)
}
