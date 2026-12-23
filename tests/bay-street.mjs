// Exercise the published deep link and the Stations panel on an existing
// city that has no stadium line. The showcase must leave it untouched.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { newGame } from '../src/game.js'
import { money } from '../src/format.js'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
const saved = JSON.stringify({ ...newGame(), day: 3, elapsed: 12, cash: 18450000 })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const touch of [false, true]) {
    const page = await browser.newPage({
      viewport: touch ? { width: 1024, height: 768 } : { width: 1366, height: 768 },
      isMobile: touch,
      hasTouch: touch,
    })
    const errors = []
    page.setDefaultTimeout(45000)
    page.on('pageerror', (err) => errors.push(err.stack))
    page.on('console', (m) => {
      if (m.type() === 'error' || /Keeping (the )?standard|INVALID_OPERATION|WebGLProgram/.test(m.text()))
        errors.push(m.text())
    })
    await page.addInitScript(
      ({ saved, touch }) => {
        localStorage.setItem('skyway.city.v1', saved)
        localStorage.setItem(
          'skyway.settings',
          JSON.stringify({
            briefed: true,
            sound: false,
            intercom: false,
            volume: 0,
            low: false,
            reduce: touch,
          }),
        )
      },
      { saved, touch },
    )
    url.hash = touch ? 'city' : 'bay-street'
    const detail = page.waitForResponse((r) => r.url().endsWith('/showcase-train.glb') && r.ok())
    await page.goto(url.href)
    await page.locator('#boot').waitFor({ state: 'detached' })
    const press = (locator) => (touch ? locator.tap() : locator.click())
    const fromStations = page.locator('#panel [data-action="bayRide"]')
    if (touch) {
      await press(page.locator('#tools [data-action=stations]'))
      await press(fromStations)
    }
    const dialog = page.locator('#replayControls[open]')
    const button = (name) => dialog.locator('[data-replay="' + name + '"]')
    const slider = dialog.getByRole('slider')
    const seconds = () => slider.evaluate((el) => el.valueAsNumber)
    const location = (name) => dialog.getByRole('heading', { name, exact: true }).waitFor()
    const selected = () => dialog.locator('[aria-pressed=true]').getAttribute('data-replay')
    await location('Central Station')
    await detail
    await page.locator('#detailLoad').waitFor({ state: 'detached' })
    assert.equal(await selected(), 'tour')
    assert.equal(await seconds(), 0)
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1))
    await press(button('play'))
    await page.waitForFunction(() => document.querySelector('#replayControls input').valueAsNumber > 0.25)
    await press(button('play'))
    for (const [second, name] of [
      [33, 'Cowford Chophouse'],
      [48, 'Decca Live & SIP'],
      [62, 'USS Orleck'],
      [69, 'Fire Station No. 3'],
      [113, 'One Tower Court'],
      [118, 'Four Seasons'],
      [121, 'Daily’s Place'],
      [127, 'EverBank Stadium'],
    ]) {
      await slider.fill(String(second))
      await location(name)
    }
    await page.keyboard.press('ArrowLeft')
    assert.equal(await seconds(), 122)
    for (const [i, name] of ['train', 'platform', 'boards', 'tour', 'venue'].entries()) {
      if (touch) await press(button(name))
      else await page.keyboard.press(String(i + 1))
      assert.equal(await selected(), name)
    }
    await location('Stadium of the Future')
    await press(button('design'))
    await location('Open-air EverBank')
    assert.equal(await button('design').getAttribute('aria-checked'), 'false')
    await press(button('lights'))
    assert.equal(await button('lights').getAttribute('aria-checked'), 'true')
    assert.equal(await seconds(), 122)
    await press(button('design'))
    await location('Stadium of the Future')
    await press(button('tour'))
    await slider.fill(await slider.getAttribute('max'))
    assert.equal(await button('play').getAttribute('aria-label'), 'Replay')
    await press(button('restart'))
    await location('Central Station')
    await press(button('play'))
    assert.ok((await seconds()) < 7)
    assert.equal(await page.evaluate(() => localStorage.getItem('skyway.city.v1')), saved)
    if (touch) await press(button('exit'))
    else await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    if (touch) {
      await fromStations.waitFor()
      await press(page.locator('#panel [data-action=stadium]'))
      const style = page.locator('#panel [data-action=stadium2028]')
      await press(style)
      assert.equal(await style.getAttribute('aria-checked'), 'false')
      await press(page.locator('#panel [data-action=futureVenue]'))
      await location('Stadium of the Future')
      assert.equal(await seconds(), 110)
      await press(button('exit'))
      await dialog.waitFor({ state: 'hidden' })
      assert.equal(await style.getAttribute('aria-checked'), 'false')
    }
    assert.equal(await page.innerText('#funds'), money(18450000))
    assert.equal(await page.innerText('#serviceTime'), '9:00 AM')
    await press(page.locator('header [data-action="speed:0"]'))
    assert.deepEqual(
      JSON.parse(await page.evaluate(() => localStorage.getItem('skyway.city.v1'))),
      JSON.parse(saved),
    )
    assert.deepEqual(errors, [])
    await page.close()
    console.log(
      touch ? 'Tablet' : 'Desktop',
      'Bay Street playback, landmarks, controls and saved city passed',
    )
  }
} finally {
  await browser.close()
}
