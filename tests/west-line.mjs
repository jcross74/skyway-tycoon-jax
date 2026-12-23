// Exercise the published deep link and the Stations panel on an existing
// city before extending the West line. The showcase must leave it untouched.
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
    url.hash = touch ? 'city' : 'riverside'
    const detail = page.waitForResponse((r) => r.url().endsWith('/showcase-train.glb') && r.ok())
    await page.goto(url.href)
    await page.locator('#boot').waitFor({ state: 'detached' })
    const press = (locator) => (touch ? locator.tap() : locator.click())
    const fromStations = page.locator('#panel [data-action="westRide"]')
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
    await location('LaVilla')
    await detail
    await page.locator('#detailLoad').waitFor({ state: 'detached' })
    assert.equal(await selected(), 'tour')
    assert.equal(await seconds(), 0)
    assert.ok(await dialog.evaluate((d) => d.scrollWidth <= d.clientWidth + 1))
    await press(button('play'))
    await page.waitForFunction(() => document.querySelector('#replayControls input').valueAsNumber > 0.25)
    await press(button('play'))
    const selector = dialog.getByRole('combobox')
    for (const label of [
      'Winston Family YMCA',
      'Riverside Arts Market',
      'Market shoppers',
      'Cummer Museum',
      'Garden walk',
      'Five on Park Street',
      'Biscottis',
    ]) {
      await selector.selectOption({ label })
      await location(label)
      assert.equal(await selected(), 'tour')
    }
    const current = await seconds()
    await press(button('lights'))
    assert.equal(await button('lights').getAttribute('aria-checked'), 'true')
    await press(button('window'))
    assert.equal(await selected(), 'window')
    assert.equal(await seconds(), current)
    await press(button('aerial'))
    assert.equal(await selected(), 'aerial')
    await press(button('train'))
    await selector.selectOption({ label: 'Arts Market' })
    await location('Arts Market')
    assert.equal(await selected(), 'train')
    await selector.selectOption({ label: 'Cummer Museum' })
    await location('Cummer Museum')
    await slider.focus()
    const before = await seconds()
    await page.keyboard.press('ArrowRight')
    assert.ok(Math.abs((await seconds()) - before - 5) < 0.01)
    await slider.fill(await slider.getAttribute('max'))
    await location('Shoppes of Avondale')
    assert.equal(await button('play').getAttribute('aria-label'), 'Replay')
    await press(button('restart'))
    await location('LaVilla')
    await press(button('play'))
    assert.ok((await seconds()) < 7)
    assert.equal(await page.evaluate(() => localStorage.getItem('skyway.city.v1')), saved)
    if (touch) await press(button('exit'))
    else await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    if (touch) await fromStations.waitFor()
    assert.equal(await page.innerText('#funds'), money(18450000))
    assert.equal(await page.innerText('#serviceTime'), '9:00 AM')
    await press(page.locator('header [data-action="speed:0"]'))
    assert.deepEqual(
      JSON.parse(await page.evaluate(() => localStorage.getItem('skyway.city.v1'))),
      JSON.parse(saved),
    )
    assert.deepEqual(errors, [])
    await page.close()
    console.log(touch ? 'Tablet' : 'Desktop', 'Avondale playback, landmarks, controls and saved city passed')
  }
} finally {
  await browser.close()
}
