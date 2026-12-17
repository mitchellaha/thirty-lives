/**
 * The Konami sequence as a pure reducer: no DOM, no framework, no clock. The caller feeds it one
 * key at a time with the time it arrived; it answers whether the key belongs to the sequence
 * (and so should be held back from the input) and what happened.
 *
 * "First key" means the first key since the field gained focus, or since an attempt was
 * abandoned. `armed` waits for it: ArrowUp starts the sequence, anything else turns the field
 * `passive` until it is focused again, so an ArrowUp after typing behaves like a normal ArrowUp.
 * An abandoned attempt (a wrong key, a long pause) re-arms: the wrong key itself behaves
 * normally, and the next key decides again, so a retry needs no click out and back.
 */

export type Arrow = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight"

export const ARROWS: readonly Arrow[] = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
]

/** The arrows, then B, A and Start (Enter) typed by hand: the `typeBA` pattern. */
export const ARROWS_BA: readonly string[] = [...ARROWS, "b", "a", "Enter"]

export type SequenceState =
  | { readonly status: "armed" }
  | { readonly status: "passive" }
  | {
      readonly status: "active"
      readonly keys: readonly string[]
      readonly times: readonly number[]
    }

export type SequenceEvent = "none" | "start" | "advance" | "abort" | "complete"

export interface Step {
  /** The state to keep for the next key. */
  readonly state: SequenceState
  /** True when the key is part of the sequence: hold it back from the input. */
  readonly consume: boolean
  readonly event: SequenceEvent
  /** On `complete`: every key time, for `playback()`. */
  readonly times?: readonly number[]
}

export interface StepOptions {
  /** A gap longer than this between two arrows abandons the attempt. Default 2000ms. */
  readonly timeoutMs?: number
  /** The keys to match, as `KeyboardEvent.key`; letters match either case. Default `ARROWS`. */
  readonly pattern?: readonly string[]
}

/** Letters compare lowercase, so Shift or Caps Lock on B and A still counts. */
const norm = (key: string) => (key.length === 1 ? key.toLowerCase() : key)

export const ARMED: SequenceState = { status: "armed" }
export const PASSIVE: SequenceState = { status: "passive" }

/**
 * Advance `state` by one keydown. `key` is `KeyboardEvent.key`; the caller passes anything that
 * is not a plain arrow press (a modifier held, IME composition) as some other string. Bare
 * modifier presses and auto-repeats are the caller's to drop before calling: they are not keys
 * the user typed.
 */
export function step(
  state: SequenceState,
  key: string,
  at: number,
  { timeoutMs = 2000, pattern = ARROWS }: StepOptions = {},
): Step {
  key = norm(key)
  if (state.status === "passive") return { state, consume: false, event: "none" }

  if (state.status === "armed") {
    if (key === pattern[0]) {
      return {
        state: { status: "active", keys: [key], times: [at] },
        consume: true,
        event: "start",
      }
    }
    return { state: PASSIVE, consume: false, event: "none" }
  }

  const last = state.times[state.times.length - 1]
  const expected = pattern[state.keys.length]
  if (key !== expected || at - last > timeoutMs) {
    return { state: ARMED, consume: false, event: "abort" }
  }
  const keys = [...state.keys, expected]
  const times = [...state.times, at]
  if (keys.length === pattern.length) {
    return { state: PASSIVE, consume: true, event: "complete", times }
  }
  return { state: { status: "active", keys, times }, consume: true, event: "advance" }
}
