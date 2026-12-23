import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { mkdir } from 'node:fs/promises'
import { controlClock } from './clock.mjs'
import { checkGoals, eventIn, metrics, newGame, proposals, secondsPerDay, survey } from '../src/game.js'
import { linesFor, makeService } from '../src/world.js'
import { dwell, openHalf } from '../src/passengers.js'

const dir = process.env.SHOTS || join(tmpdir(), 'skyway-crowds')
await mkdir(dir, { recursive: true })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash ||= 'ride'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const site = proposals.find((p) => p.id === 'stadium')
  const state = survey(newGame(), 'rosa', site, [], 'elevated', () => false).next
  state.trains = 6
  checkGoals(state)
  // Compare the 12:30 game-day stop with the same train one round trip
  // earlier. Start both captures the moment the doors are fully open.
  const line = linesFor(state).find(path => path.includes('stadium'))
  const roundTrip = 2 * makeService(state, line).time
  const homeStop = 20 * secondsPerDay + 33 + dwell - openHalf
  for (const compat of [false, true]) {
    for (const home of [false, true]) {
      const time = home ? homeStop : homeStop - roundTrip
      const day = Math.floor(time / secondsPerDay)
      const name = (compat ? 'compat' : 'webgl') + '-' + (home ? 'game' : 'regular')
      const page = await browser.newPage({ viewport: { width: 1344, height: 858 } })
      const errors = []
      page.on('pageerror', (e) => {
        errors.push(e.message)
        console.error(e)
      })
      const save = { ...state, day, elapsed: time % secondsPerDay }
      assert.equal(eventIn(save) === 0, home)
      await page.addInitScript((s) => localStorage.setItem('skyway.city.v1', JSON.stringify(s)), save)
      await controlClock(page)
      const click = (key) =>
        page.evaluate((k) => document.querySelector('[data-action="' + k + '"]').click(), key)
      const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
      const shot = (step) => page.screenshot({ path: join(dir, name + '-' + step + '.png') })
      if (compat) url.search = '?compat'
      await page.goto(url.href)
      await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 })
      await tick(100)
      await click('stations')
      await click('stadium')
      await click('focus:stadium')
      await tick(1500)
      await page.waitForTimeout(340)
      await tick(100)
      assert.equal(await page.locator('body.compat').count(), Number(compat))
      assert.equal(await page.locator('#platformName').innerText(), 'EverBank Stadium')
      const count = await page.locator('#platformRiders').innerText()
      assert.equal(count, metrics(save).byStop.stadium.toLocaleString('en-US') + ' riders today')
      assert.equal(await page.locator('#platformGame').isVisible(), home)
      await click('speed:1')
      await tick(1450)
      await shot('alight')
      await tick(1950)
      await shot('board')
      assert.equal(await page.locator('#platformGame').isVisible(), home)
      await tick(2500)
      await shot('closed')
      await click('speed:3')
      await tick(8300)
      await click('speed:0')
      assert.equal(await page.locator('#platformGame').isVisible(), false)
      assert.equal(
        await page.locator('#platformRiders').innerText(),
        metrics({ ...save, day: day + 1 }).byStop.stadium.toLocaleString('en-US') + ' riders today',
      )
      await page.setViewportSize({ width: 390, height: 844 })
      await tick(200)
      assert.ok(await page.locator('#platformRiders').isVisible())
      assert.ok(await page.locator('#cameraBar').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
      assert.deepEqual(errors, [])
      console.log(name, count, dir)
      await page.close()
    }
  }
} finally {
  await browser.close()
}
