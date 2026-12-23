// Exercise the replay in isolated browser profiles with a saved city that
// has no stadium line. Both exits must return to the original service day.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { newGame } from '../src/game.js'
import { money } from '../src/format.js'

const city = { ...newGame(), day: 3, elapsed: 12, cash: 18_450_000 }
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const phone of [false, true]) {
    const viewport = phone ? { width: 390, height: 844 } : { width: 1366, height: 768 }
    const page = await browser.newPage({ viewport, isMobile: phone, hasTouch: phone })
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
    url.hash = phone ? 'city' : 'everbank-replay'
    if (phone) url.searchParams.set('compat', '')
    await page.addInitScript(({ city, phone }) => {
      if (!sessionStorage.seeded) {
        localStorage.setItem('skyway.city.v1', JSON.stringify(city))
        localStorage.setItem('skyway.settings', JSON.stringify({
          briefed: true, sound: false, intercom: !phone, volume: 30, low: true, reduce: phone,
        }))
        sessionStorage.seeded = 'yes'
      }
      window.calls = 0
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (!this.loop && this.buffer?.duration > 9) window.calls++
        return start.apply(this, args)
      }
    }, { city, phone })
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
    const controls = page.locator('#replayControls')
    const click = action => controls.locator(`[data-replay="${action}"]`).click()
    const playback = label =>
      controls.locator(`[data-replay="play"][aria-label="${label}"]`).waitFor({ timeout: 45000 })
    const selected = controls.locator(':is([data-replay=train], [data-replay=platform], [data-replay=boards])[aria-pressed=true]')
    const open = page.locator('#panel [data-action=everbankReplay]')
    await page.goto(url.href)
    await page.locator('#boot').waitFor({ state: 'detached' })
    if (phone) {
      await page.locator('#tools [data-action=stations]').click()
      await page.locator('#panel [data-action=stadium]').click()
      await open.click()
    }
    await playback('Play')
    assert.ok(await controls.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
    assert.equal(await page.evaluate(() => window.calls), 0)
    await click('play')
    await playback('Pause')
    for (const angle of ['platform', 'boards', 'train']) {
      await click(angle)
      assert.equal(await selected.getAttribute('data-replay'), angle)
    }
    // After a pointer camera change, Space still pauses the ride. Tab then
    // Space must switch cameras without starting playback again.
    await page.keyboard.press('Space')
    await playback('Play')
    await page.keyboard.press('Tab')
    assert.equal(await controls.locator('button:focus').getAttribute('data-replay'), 'platform')
    await page.keyboard.press('Space')
    assert.equal(await selected.getAttribute('data-replay'), 'platform')
    assert.equal(await controls.locator('[data-replay="play"]').getAttribute('aria-label'), 'Play')
    assert.deepEqual(await saved(), city)
    await click('restart')
    await playback('Pause')
    if (!phone) {
      await playback('Replay')
      await click('play')
      await playback('Pause')
    }
    assert.equal(await page.evaluate(() => window.calls > 0), !phone)
    assert.deepEqual(await saved(), city)
    if (phone) await click('exit')
    else {
      await page.keyboard.press('Shift+Tab')
      assert.equal(await controls.locator('button:focus').getAttribute('data-replay'), 'exit')
      await page.keyboard.press('Space')
    }
    await controls.waitFor({ state: 'hidden' })
    if (phone) await open.waitFor()
    assert.equal(await page.innerText('#funds'), money(city.cash))
    assert.equal(await page.innerText('#serviceTime'), '9:00 AM')
    // Force an ordinary save to catch leaked changes to the in-memory city.
    await page.locator('header [data-action="speed:0"]').click()
    assert.deepEqual(await saved(), city)
    if (phone) {
      await open.click()
      await page.keyboard.press('3')
      assert.equal(await selected.getAttribute('data-replay'), 'boards')
      await page.keyboard.press('Escape')
      await controls.waitFor({ state: 'hidden' })
      await open.waitFor()
      assert.deepEqual(await saved(), city)
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(viewport.width, 'EverBank replay, cameras and saved city passed')
  }
  // Leaving a direct replay through browser history must not turn a first
  // visit into a saved city, even if the title screen was already open.
  const fresh = await browser.newPage()
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
  url.searchParams.set('compat', '')
  await fresh.goto(url.href)
  await fresh.locator('#boot').waitFor({ state: 'detached' })
  await fresh.evaluate(() => { location.hash = 'everbank-replay' })
  await fresh.locator('#replayControls').waitFor()
  await fresh.goBack()
  await fresh.locator('#replayControls').waitFor({ state: 'hidden' })
  await fresh.locator('#titleScreen').waitFor()
  assert.equal(await fresh.evaluate(() => localStorage.getItem('skyway.city.v1')), null)
  await fresh.close()
} finally {
  await browser.close()
}
