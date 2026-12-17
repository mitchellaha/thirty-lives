import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  ARMED,
  ARROWS,
  ARROWS_BA,
  PASSIVE,
  type SequenceState,
  type Step,
  step,
} from "./sequence.ts"

/** Feed `keys` one per `gap` ms from t=0 and return every step. */
function run(keys: readonly string[], gap = 100, start: SequenceState = ARMED): Step[] {
  const out: Step[] = []
  let state = start
  keys.forEach((k, i) => {
    const s = step(state, k, i * gap)
    out.push(s)
    state = s.state
  })
  return out
}

describe("step", () => {
  it("completes on Up Up Down Down Left Right Left Right, consuming every arrow", () => {
    const steps = run(ARROWS)
    assert.deepEqual(
      steps.map((s) => s.event),
      ["start", "advance", "advance", "advance", "advance", "advance", "advance", "complete"],
    )
    assert.ok(steps.every((s) => s.consume))
    assert.deepEqual(steps.at(-1)?.times, [0, 100, 200, 300, 400, 500, 600, 700])
    assert.equal(steps.at(-1)?.state, PASSIVE)
  })

  it("does nothing special when the first key is not ArrowUp", () => {
    for (const first of ["a", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"]) {
      const s = step(ARMED, first, 0)
      assert.equal(s.consume, false, first)
      assert.equal(s.event, "none", first)
      assert.equal(s.state, PASSIVE, first)
    }
  })

  it("stays passive after a non-Up first key, so a later ArrowUp behaves normally", () => {
    const steps = run(["x", ...ARROWS])
    assert.ok(steps.every((s) => !s.consume && s.event === "none"))
  })

  it("aborts on a wrong key mid-sequence and lets that key through", () => {
    const steps = run(["ArrowUp", "ArrowUp", "ArrowLeft"])
    const last = steps.at(-1)
    assert.equal(last?.event, "abort")
    assert.equal(last?.consume, false)
    assert.equal(last?.state, ARMED)
  })

  it("re-arms after an abort: the next ArrowUp starts over, no refocus needed", () => {
    const steps = run(["ArrowUp", "ArrowUp", "x", ...ARROWS])
    assert.deepEqual(
      steps.map((s) => s.event),
      ["start", "advance", "abort", "start", ...Array(6).fill("advance"), "complete"],
    )
    assert.equal(steps[2].consume, false)
  })

  it("after an abort, a non-Up key leaves the field alone again", () => {
    const steps = run(["ArrowUp", "ArrowDown", "y", "ArrowUp"])
    assert.deepEqual(
      steps.map((s) => [s.event, s.consume]),
      [
        ["start", true],
        ["abort", false],
        ["none", false],
        ["none", false],
      ],
    )
  })

  it("re-arms after a timeout too", () => {
    const first = step(ARMED, "ArrowUp", 0)
    const late = step(first.state, "ArrowUp", 2500)
    assert.equal(late.state, ARMED)
    assert.equal(step(late.state, "ArrowUp", 2600).event, "start")
  })

  it("aborts on a typed letter mid-sequence", () => {
    const last = run(["ArrowUp", "ArrowUp", "ArrowDown", "b"]).at(-1)
    assert.equal(last?.event, "abort")
    assert.equal(last?.consume, false)
  })

  it("aborts when the gap between arrows exceeds the timeout", () => {
    const first = step(ARMED, "ArrowUp", 0)
    const late = step(first.state, "ArrowUp", 2500)
    assert.equal(late.event, "abort")
    assert.equal(late.consume, false)
    const custom = step(first.state, "ArrowUp", 2500, { timeoutMs: 3000 })
    assert.equal(custom.event, "advance")
  })

  it("is passive after completing, until re-armed", () => {
    const done = run(ARROWS).at(-1)?.state ?? ARMED
    assert.equal(step(done, "ArrowUp", 1000).consume, false)
  })
})

describe("step with the typeBA pattern", () => {
  const typed = (keys: readonly string[]) => {
    let state: SequenceState = ARMED
    return keys.map((k, i) => {
      const s = step(state, k, i * 100, { pattern: ARROWS_BA })
      state = s.state
      return s
    })
  }

  it("needs B, A and Enter after the arrows, consuming each", () => {
    const steps = typed([...ARROWS, "b", "a", "Enter"])
    assert.equal(steps[7].event, "advance")
    assert.deepEqual(
      steps.slice(8).map((s) => [s.event, s.consume]),
      [
        ["advance", true],
        ["advance", true],
        ["complete", true],
      ],
    )
    assert.equal(steps.at(-1)?.times?.length, 11)
  })

  it("takes B and A in either case", () => {
    assert.equal(typed([...ARROWS, "B", "A", "Enter"]).at(-1)?.event, "complete")
  })

  it("aborts on a wrong key after the arrows and lets it through", () => {
    const last = typed([...ARROWS, "b", "x"]).at(-1)
    assert.equal(last?.event, "abort")
    assert.equal(last?.consume, false)
    assert.equal(last?.state, ARMED)
  })

  it("aborts when Enter comes before B and A", () => {
    assert.equal(typed([...ARROWS, "Enter"]).at(-1)?.event, "abort")
  })

  it("keeps the pattern keys typed so far, B and A as lowercase", () => {
    const last = typed([...ARROWS, "B", "a"]).at(-1)?.state ?? ARMED
    assert.equal(last.status, "active")
    if (last.status === "active") assert.deepEqual(last.keys, ARROWS_BA.slice(0, 10))
  })
})

describe("active state", () => {
  it("holds the arrows typed so far", () => {
    const last = run(ARROWS.slice(0, 5)).at(-1)?.state ?? ARMED
    if (last.status !== "active") assert.fail("expected active")
    assert.deepEqual(last.keys, ARROWS.slice(0, 5))
  })
})
