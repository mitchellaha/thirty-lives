/**
 * The B, A, Start beat, paced from how fast the arrows were typed: the mean gap between key
 * presses, clamped so a slow typist does not get a ten-second overlay and a key-mashing one
 * still sees each letter. Pure: times in, schedule out.
 */

export const LABELS = ["B", "A", "Start"] as const
export type BeatLabel = (typeof LABELS)[number]

export interface Beat {
  readonly label: BeatLabel
  /** Milliseconds after the sequence completed. */
  readonly at: number
}

export interface Playback {
  /** The gap between beats, in milliseconds. */
  readonly pace: number
  readonly beats: readonly Beat[]
  /** How long Start stays up before the action. */
  readonly hold: number
  /** When the overlay is done and the caller's action runs. */
  readonly end: number
}

export interface PaceOptions {
  /** Default 90ms. */
  readonly min?: number
  /** Default 600ms. */
  readonly max?: number
  /** Used when fewer than two times are given. Default 250ms. */
  readonly fallback?: number
}

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))

/** The gaps between consecutive times, in order. */
export function gaps(times: readonly number[]): number[] {
  const out: number[] = []
  for (let i = 1; i < times.length; i++) out.push(times[i] - times[i - 1])
  return out
}

/** The mean gap between `times`, clamped to [min, max]. */
export function pace(
  times: readonly number[],
  { min = 90, max = 600, fallback = 250 }: PaceOptions = {},
): number {
  const g = gaps(times)
  const mean = g.length ? g.reduce((a, b) => a + b, 0) / g.length : fallback
  return Math.round(clamp(mean, min, max))
}

/**
 * B one pace after the last arrow, A one pace later, Start one pace after that. Start then holds
 * for two paces (at least 450ms, at most 1100ms) so it reads as the ending before the action runs.
 */
export function playback(times: readonly number[], options?: PaceOptions): Playback {
  const p = pace(times, options)
  const beats = LABELS.map((label, i) => ({ label, at: p * (i + 1) }))
  const h = hold(p)
  return { pace: p, beats, hold: h, end: p * LABELS.length + h }
}

/** How long Start stays up before the action: two paces, 450 to 1100ms. */
export function hold(pace: number): number {
  return clamp(pace * 2, 450, 1100)
}
