// Render the real graph in memory, without playing through the user's speakers.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const source = readFileSync(new URL('../src/ride-sound.js', import.meta.url))
  const levels = await page.evaluate(async url => {
    const { createRideSound } = await import(url)
    const rate = 48000
    const ctx = new OfflineAudioContext(1, 6 * rate, rate)
    const sound = createRideSound(ctx)
    const station = { active: true, volume: 1, stop: 'central' }
    // Start the ride while standing still. Only the next arrival should ring.
    sound.update(station)
    const changes = [
      [1, { active: true, volume: 1, speed: 16 }],
      [2, { ...station, stop: 'jefferson' }],
      [2.8, { ...station, stop: 'jefferson' }],
      [3.4, { ...station, stop: 'jefferson', doors: 0.5 }],
      [3.9, { ...station, stop: 'jefferson', doors: 1 }],
      [4.5, { ...station, stop: 'jefferson', doors: 0.5 }],
      [5, { active: false }],
    ]
    const marks = changes.map(([time]) => ctx.suspend(time))
    const rendering = ctx.startRendering()
    for (const [index, mark] of marks.entries()) {
      await mark
      sound.update(changes[index][1])
      await ctx.resume()
    }
    const samples = (await rendering).getChannelData(0)
    function level(t) {
      const part = samples.slice(rate * t, rate * (t + 0.12))
      return Math.sqrt(part.reduce((sum, v) => sum + v * v, 0) / part.length)
    }
    return {
      still: level(0.6), moving: level(1.6), arrival: level(2.21),
      waiting: level(2.83), opening: level(3.61), open: level(4.22),
      closing: level(4.76), off: level(5.5),
      peak: samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0),
    }
  }, 'data:text/javascript;base64,' + source.toString('base64'))
  assert.ok(levels.still > 0)
  for (const state of ['moving', 'arrival', 'opening', 'closing']) {
    assert.ok(levels[state] > 3 * levels.still, state)
  }
  assert.ok(levels.waiting < 2 * levels.still, 'Arrival bell repeated during dwell')
  assert.ok(levels.open < 2 * levels.still, 'Door hiss continued while open')
  assert.equal(levels.off, 0, 'Leaving the train must silence the carriage')
  assert.ok(levels.peak < 1, 'Clipping')
  console.log('Ride sound passed at rest, underway, arriving, cycling doors and leaving the train')
} finally {
  await browser.close()
}
