// GAME_URL=http://127.0.0.1:4173/ [BASELINE_URL=...] node scripts/everbank-bench.mjs
// Use real playback, with no screenshots, forced clock or GPU readback during sampling.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const { GAME_URL = 'http://127.0.0.1:5173/', BASELINE_URL } = process.env
const browser = await chromium.launch({ channel: 'chrome' })

async function run(url, label, tablet) {
  const viewport = tablet ? { width: 1024, height: 768 } : { width: 1440, height: 810 }
  const page = await browser.newPage({ viewport, hasTouch: tablet, isMobile: tablet })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || /WebGLProgram|INVALID_OPERATION|context lost/i.test(m.text()))
      errors.push(m.text())
  })
  await page.addInitScript(() => {
    localStorage.setItem(
      'skyway.settings',
      JSON.stringify({ low: true, reduce: false, briefed: true, sound: false, intercom: false }),
    )
    const tools = (window.__THREE_DEVTOOLS__ = new EventTarget())
    tools.addEventListener('observe', ({ detail: scene }) => {
      if (!scene.isScene) return
      scene.onAfterRender = (renderer) => {
        if (!scene.userData.hdFootTraffic || !window.framesSeen) return
        const { calls, triangles } = renderer.info.render
        window.framesSeen.push([performance.now(), calls, triangles, renderer.shadowMap.enabled])
      }
    })
  })
  const target = new URL(url)
  target.hash = 'everbank-replay'
  await page.goto(target.href)
  await page.waitForSelector('#replayControls:not([aria-busy])')
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => {
    const play = document.querySelector('[data-replay="play"]')
    window.framesSeen = []
    play.click()
  })
  await page.waitForSelector('[data-replay="play"][aria-label="Replay"]', { timeout: 45000 })
  const frames = await page.evaluate(() => window.framesSeen)
  await page.close()
  assert.deepEqual(errors, [])
  assert.ok(frames.length > 1, 'No WebGL frames recorded')
  const intervals = frames.slice(1).map(([time], i) => time - frames[i][0])
  const elapsed = frames.at(-1)[0] - frames[0][0]
  const p95 = intervals.sort((a, b) => a - b)[Math.ceil(intervals.length * 0.95) - 1]
  console.log({
    label,
    width: viewport.width,
    fps: +(intervals.length * 1000 / elapsed).toFixed(2),
    p95ms: +p95.toFixed(2),
    over33ms: intervals.filter((ms) => ms > 33.33).length,
    maxMs: +intervals.at(-1).toFixed(2),
    peakCalls: Math.max(...frames.map((frame) => frame[1])),
    peakTriangles: Math.max(...frames.map((frame) => frame[2])),
    shadowsAtEnd: frames.at(-1)[3],
  })
}

try {
  for (const tablet of [false, true]) {
    if (BASELINE_URL) await run(BASELINE_URL, 'baseline', tablet)
    await run(GAME_URL, 'reduced', tablet)
  }
} finally {
  await browser.close()
}
