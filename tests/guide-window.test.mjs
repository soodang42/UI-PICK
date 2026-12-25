import test from 'node:test'
import assert from 'node:assert/strict'
import {guideWindow} from './guide-window.mjs'

for (const duration of [0, 500, 5500]) {
  test('guide window, response latency ' + duration, async () => {
    let clock = 0
    const starts = []
    const gate = guideWindow(() => clock, async ms => { clock += ms })
    for (let i = 0; i < 60; i++) {
      await gate.ready()
      assert.ok(starts.filter(t => clock - t < 60000).length < 12)
      starts.push(clock)
      clock += duration
      gate.completed()
    }
    assert.equal(starts[11], 11 * duration)
    assert.equal(starts[12], Math.max(12 * duration, 60100 + duration))
    if (!duration) assert.equal(starts[19], 60100)
    if (duration >= 5500) assert.equal(clock, duration * 60)
  })
}
