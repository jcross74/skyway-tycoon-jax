// Compare two builds with the same camera sequence, traffic and elapsed time.
// GAME_URL=http://127.0.0.1:5173/ [BASELINE_URL=...] [SHOTS=...] node scripts/city-bench.mjs
import { chromium } from 'playwright'
import { controlClock } from '../tests/clock.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const { BASELINE_URL, GAME_URL = 'http://127.0.0.1:5173/', SHOTS } = process.env
const cameras = [
  'traffic',
  'ride',
  'city',
  'commute',
  'gameday',
  'river',
  'landmark/csx',
  'landmark/uf-lavilla',
  'landmark/hotel',
  'landmark/unf',
  'night/csx',
]
if (SHOTS) await mkdir(SHOTS, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })

async function measure(url, touch, tag) {
  const viewport = touch ? { width: 1024, height: 768 } : { width: 1440, height: 900 }
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' ||
      /THREE.WebGLProgram|INVALID_OPERATION|Keeping the standard traffic/.test(msg.text())
    )
      errors.push(msg.text())
  })
  await controlClock(page)
  const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
  const target = new URL(url)
  target.hash = cameras[0]
  await page.goto(target.href)
  await page.waitForSelector('#boot', { state: 'detached', timeout: 40000 })
  assert.equal(await page.locator('body.compat').count(), 0)
  await tick(100)
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.querySelector('[data-action="speed:1"]').click())
  const samples = []
  for (const view of cameras) {
    if (view !== cameras[0])
      await page.evaluate(
        (name) =>
          new Promise((resolve) => {
            addEventListener('hashchange', () => resolve(), { once: true })
            location.hash = name
          }),
        view,
      )
    await tick(view === 'city' ? 1800 : 550)
    if (SHOTS)
      await page.screenshot({
        path: join(SHOTS, [tag, viewport.width, view.replace('/', '-')].join('-') + '.png'),
      })
    if (view.startsWith('night/')) continue
    const timings = await page.evaluate(() => {
      const gl = document.querySelector('#map').getContext('webgl2')
      const pixel = new Uint8Array(4)
      const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      sync()
      // Force one draw per tick even for cameras normally capped to 30 fps.
      // This measures update + render + readback time, not displayed fps.
      const results = []
      for (let frame = 0; frame < 48; frame++) {
        const start = performance.now()
        window.tick(50)
        sync()
        results.push(performance.now() - start)
      }
      if (gl.isContextLost()) throw Error('WebGL context lost')
      return results
    })
    samples.push(...timings)
    console.log(tag, viewport.width, view, ...percentiles(timings))
  }
  console.log(tag, viewport.width, 'all', ...percentiles(samples))
  await page.close()
  assert.deepEqual(errors, [])
}

function percentiles(samples) {
  samples.sort((a, b) => a - b)
  return [0.5, 0.95].map((q) => samples[Math.ceil(q * samples.length) - 1].toFixed(1))
}
try {
  console.log('build width camera median-ms p95-ms')
  for (const touch of [false, true]) {
    if (BASELINE_URL) await measure(BASELINE_URL, touch, 'baseline')
    await measure(GAME_URL, touch, 'city')
  }
} finally {
  await browser.close()
}
