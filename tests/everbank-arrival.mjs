// Follow an actual game-day train from the end-zone boards without
// changing its timetable or substituting a simulated intercom cue.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { checkGoals, newGame, proposals, survey } from '../src/game.js'
import { cityPlanner } from '../src/routing.js'
import geo from '../public/geo.json' with { type: 'json' }

const start = newGame()
const site = proposals.find(stop => stop.id === 'stadium')
const city = survey(start, 'central', site, [], 'elevated', () => false, cityPlanner(geo, start)).next
city.day = 6
city.elapsed = 19
checkGoals(city)
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const phone of [false, true]) {
    const viewport = phone ? { width: 390, height: 844 } : { width: 1366, height: 768 }
    const page = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone })
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
    url.hash = 'stadium'
    if (phone) url.searchParams.set('compat', '')
    await page.addInitScript(({ city, phone }) => {
      localStorage.setItem('skyway.city.v1', JSON.stringify(city))
      localStorage.setItem('skyway.settings', JSON.stringify({
        briefed: true, intercom: true, sound: false, reduce: phone, low: true,
      }))
      window.calls = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (at, offset, ...rest) {
        if (!this.loop) {
          const call = { offset, duration: this.buffer.duration, ended: false }
          window.calls.push(call)
          window.position = () => this.context.currentTime - at + offset
          this.addEventListener('ended', () => { call.ended = true })
        }
        return start.call(this, at, offset, ...rest)
      }
    }, { city, phone })
    const click = action => page.locator(`button[data-action="${action}"]:visible`).first().click()
    async function inspect(view) {
      const bar = page.locator('#cameraBar')
      const text = await bar.innerText()
      assert.ok(await bar.evaluate(el => el.scrollWidth <= el.clientWidth + 1), text)
      assert.ok(await bar.evaluate(el => {
        const camera = el.getBoundingClientRect()
        const tools = document.querySelector('#tools').getBoundingClientRect()
        return camera.bottom <= tools.top || camera.left >= tools.right
      }), 'Camera controls are clear of the construction tools')
      if (process.env.SHOTS) {
        await page.screenshot({ path: `${process.env.SHOTS}/everbank-${viewport.width}-${view}.png` })
      }
    }
    await page.goto(url.href)
    await page.locator('#boot').waitFor({ state: 'detached' })
    await page.locator('#stadiumAngle:visible').waitFor()
    await click('speed:1')
    await page.waitForFunction(() => window.position?.() > .25)
    await click('ride')
    assert.equal(await page.innerText('#platformName'), 'To EverBank Stadium')
    await click('board')
    await click('focus:stadium')
    assert.equal(await page.innerText('#platformName'), 'EverBank Stadium')
    assert.equal(await page.isVisible('#platformRiders'), true)
    await page.waitForFunction(() => window.position() > window.calls[0].duration - 2.8)
    await click('speed:0')
    await page.waitForFunction(() => window.calls[0].ended)
    const calls = await page.evaluate(() => window.calls)
    assert.equal(calls.length, 1, 'switching views kept one continuous announcement')
    assert.ok(calls[0].duration > 11.4 && calls[0].duration < 12,
      'the approach had time for all three destinations and the full response')
    await inspect('platform')
    await click('board')
    await inspect('boards')
    await click('ride')
    assert.equal(await page.innerText('#platformName'), 'To EverBank Stadium')
    await inspect('train')
    await click('speed:1')
    await page.waitForFunction(() => window.calls[1]?.ended)
    const resumed = await page.evaluate(() => window.calls)
    assert.equal(resumed.length, 2)
    assert.ok(resumed[1].offset > calls[0].duration - 3 && resumed[1].offset < calls[0].duration)
    await page.waitForFunction(() => document.querySelector('#platformName span').textContent === 'EverBank Stadium')
    assert.deepEqual(errors, [])
    await page.close()
    console.log(viewport.width, 'EverBank arrival, camera switches and pause passed')
  }
} finally {
  await browser.close()
}
