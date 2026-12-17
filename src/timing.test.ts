import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { gaps, hold, pace, playback } from "./timing.ts"

describe("gaps", () => {
  it("is the difference between consecutive times", () => {
    assert.deepEqual(gaps([0, 100, 250, 300]), [100, 150, 50])
    assert.deepEqual(gaps([5]), [])
  })
})

describe("pace", () => {
  it("is the mean gap", () => {
    assert.equal(pace([0, 100, 300, 400]), 133)
  })

  it("clamps a slow typist to the max and a fast one to the min", () => {
    assert.equal(pace([0, 2000, 4000]), 600)
    assert.equal(pace([0, 10, 20]), 90)
    assert.equal(pace([0, 2000], { max: 1000 }), 1000)
  })

  it("falls back when there are no gaps", () => {
    assert.equal(pace([]), 250)
    assert.equal(pace([42], { fallback: 300 }), 300)
  })
})

describe("hold", () => {
  it("is two paces, clamped to 450 to 1100ms", () => {
    assert.equal(hold(300), 600)
    assert.equal(hold(90), 450)
    assert.equal(hold(600), 1100)
  })
})

describe("playback", () => {
  it("spaces B, A and Start one pace apart, then holds Start before the action", () => {
    const p = playback([0, 200, 400, 600, 800, 1000, 1200, 1400])
    assert.equal(p.pace, 200)
    assert.deepEqual(p.beats, [
      { label: "B", at: 200 },
      { label: "A", at: 400 },
      { label: "Start", at: 600 },
    ])
    assert.equal(p.end, 600 + 450)
  })

  it("a slower run plays slower", () => {
    const fast = playback([0, 100, 200, 300])
    const slow = playback([0, 400, 800, 1200])
    assert.ok(slow.beats[2].at > fast.beats[2].at)
    assert.ok(slow.end > fast.end)
    assert.equal(slow.end, 1200 + 800)
  })
})
