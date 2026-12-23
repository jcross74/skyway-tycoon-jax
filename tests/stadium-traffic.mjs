// Watch a simulated home date on Bay Street without modifying a real save.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { controlClock } from './clock.mjs'
import { newGame } from '../src/game.js'

const folder = process.env.SHOTS || join(tmpdir(), 'skyway-gameday')
await mkdir(folder, { recursive: true })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash = 'gameday'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const compat of [false, true]) {
    const name = compat ? 'compat' : 'webgl'
    if (compat) url.search = '?compat'
    const page = await browser.newPage({ viewport: { width: 1344, height: 858 } })
    const errors = []
    page.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err)
    })
    await page.addInitScript(
      (s) => {
        if (!localStorage.getItem('skyway.city.v1')) localStorage.setItem('skyway.city.v1', JSON.stringify(s))
      },
      { ...newGame(), day: 6 },
    )
    await controlClock(page)
    const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
    const click = (action) =>
      page.evaluate((action) => document.querySelector('[data-action="' + action + '"]').click(), action)
    const shot = (step) => page.screenshot({ path: join(folder, name + '-' + step + '.png') })
    const load = async () => {
      await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 })
      await tick(1100)
      await page.waitForTimeout(350)
      await tick(50)
    }
    const check = async (step, phase) => {
      const counts = await page.locator('#bayCounts').innerText()
      console.log(name, step, await page.locator('#serviceTime').innerText(), counts)
      assert.ok(await page.locator('#stadiumTraffic').isVisible())
      assert.ok((await page.locator('#bayTitle').innerText()).includes(phase))
      await shot(step)
      return counts.match(/\d+/g).map(Number)
    }
    await page.goto(url.href)
    await load()
    assert.equal(await page.locator('body.compat').count(), Number(compat))
    await click('speed:3')
    await tick(3650)
    const [arriving, reverse] = await check('pre', 'Pregame')
    assert.ok(arriving > reverse * 2)
    await tick(1950)
    const playing = await check('playing', 'In play')
    assert.ok(playing[0] < arriving)
    await tick(1900)
    await click('speed:0')
    const [counter, leaving] = await check('post', 'Postgame')
    assert.ok(leaving > counter * 2 && leaving > playing[1])
    await tick(1000)
    assert.deepEqual((await page.locator('#bayCounts').innerText()).match(/\d+/g).map(Number), [
      counter,
      leaving,
    ])
    await page.reload()
    await load()
    const resumed = await check('resume', 'Postgame')
    assert.ok(resumed[1] > resumed[0] * 2)
    await click('traffic')
    await tick(1600)
    await shot('follow')
    await click('stations')
    await click('stadium')
    await tick(1100)
    await click('gameday')
    await tick(1350)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(250)
    await tick(300)
    await check('mobile', 'Postgame')
    assert.ok(await page.locator('#cameraBar').evaluate((bar) => bar.scrollWidth <= bar.clientWidth + 1))
    await click('speed:3')
    await tick(1800)
    assert.equal(await page.locator('#bayTitle').innerText(), 'Bay Street')
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
