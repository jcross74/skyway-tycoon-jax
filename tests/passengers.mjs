// Step the real game through one door cycle at reproducible times.
// Run with the Vite server or set GAME_URL to a production preview.
import { controlClock } from './clock.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const compat of [false, true]) {
    const name = compat ? 'compat' : 'webgl'
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 } })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e)
    })
    await controlClock(page)
    const folder = process.env.SHOTS || join(tmpdir(), 'skyway-passengers')
    await mkdir(folder, { recursive: true })
    const click = (key) =>
      page.evaluate((key) => document.querySelector('[data-action="' + key + '"]').click(), key)
    const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
    const shot = (label) => page.screenshot({ path: join(folder, name + '-' + label + '.png') })
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
    url.hash ||= 'ride'
    if (compat) url.search = '?compat'
    await page.goto(url.href)
    await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 })
    await page.waitForTimeout(500)
    await tick(100)
    assert.equal(await page.locator('body.compat').count(), Number(compat))
    const initial = await shot('opening')
    await click('depart')
    await tick(1450)
    const off = await shot('alight')
    await tick(1650)
    const on = await shot('board')
    assert.ok(!initial.equals(off) && !off.equals(on))
    await click('speed:0')
    await tick(100)
    const platform = () => page.screenshot({ clip: { x: 60, y: 160, width: 1110, height: 550 } })
    const paused = await platform()
    await tick(1250)
    assert.ok(paused.equals(await platform()), 'Pause must keep the whole platform still')
    await click('speed:1')
    await tick(2450)
    await shot('closed')
    await tick(950)
    assert.match(await page.locator('#platformName').innerText(), /Jefferson/)
    assert.deepEqual(errors, [])
    console.log(name, 'passed', folder)
    await page.close()
  }
} finally {
  await browser.close()
}
