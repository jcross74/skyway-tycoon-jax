// Run against Vite preview in disposable Chrome contexts. A fresh profile must
// stay empty until the player actually starts a city.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
try {
  for (const [width, height] of [
    [1366, 768],
    [390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true })
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const click = (action, parent = '#dialog') =>
      page
        .locator(parent + ' [data-action="' + action + '"]:visible')
        .first()
        .tap()
    const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
    const esc = () => page.keyboard.press('Escape')
    const ready = async () => {
      await page.waitForSelector('#boot', { state: 'detached', timeout: 35000 })
      await page.waitForSelector('#titleScreen')
    }
    url.search = width === 390 ? '?compat' : ''
    await page.goto(url.href)
    await ready()
    const ride = page.locator('#titleScreen .introRide')
    if (width > 720) {
      await page.waitForSelector('#titleScreen .introRide.playing')
      await click('help', '#titleScreen')
      assert.equal(await ride.evaluate((video) => video.paused), true)
      await esc()
      await page.waitForFunction(() => !document.querySelector('.introRide').paused)
      await page.click('#rideControl')
      assert.match(await page.innerText('#rideControl'), /Replay ride/)
      assert.equal(await ride.evaluate((video) => video.paused), true)
      await page.click('#rideControl')
      await page.waitForSelector('#titleScreen .introRide.playing')
      await page.locator('.menuItem[data-action=launch]').hover()
      await page.keyboard.press('ArrowDown')
      await page.waitForFunction(() => getComputedStyle(document.activeElement, '::before').opacity === '1')
      const highlighted = await page
        .locator('.menuList button')
        .evaluateAll((buttons) =>
          buttons.filter((b) => getComputedStyle(b, '::before').opacity === '1').map((b) => b.dataset.action),
        )
      assert.deepEqual(highlighted, ['help'])
      assert.equal(await page.locator('button:focus').getAttribute('data-action'), 'help')
      await page.keyboard.press('Enter')
      assert.ok(await page.locator('#dialog [data-action=tutorial]').isVisible())
      await esc()
    }
    await page.keyboard.press('b')
    await click('settings', '#titleScreen')
    await click('sound')
    await page.locator('#volume').focus()
    await page.keyboard.press('ArrowLeft')
    assert.equal(await page.innerText('#volumeValue'), '49%')
    await esc()
    assert.ok(!(await page.locator('dialog').isVisible()))
    await click('help', '#titleScreen')
    assert.ok(await page.locator('#dialog [data-action=tutorial]').isVisible())
    await esc()
    assert.equal(await save(), null)
    await page.reload()
    await ready()
    await click('launch', '#titleScreen')
    assert.equal((await save()).stops.length, 8)
    await click('explore')
    assert.equal(await page.locator('#tools button>svg[fill=none],#goal>svg[fill=none]').count(), 7)
    await page.keyboard.press('2')
    await page.waitForFunction(
      () => document.querySelector('[data-action="speed:2"]').getAttribute('aria-pressed') === 'true',
    )
    await esc()
    assert.equal(await page.innerText('#dialogTitle'), 'Paused')
    const before = await page.innerText('#serviceTime')
    await click('settings')
    assert.equal(await page.locator('[data-action=sound]').getAttribute('aria-checked'), 'false')
    assert.equal(await page.inputValue('#volume'), '49')
    await click('reduce')
    await click('dismiss')
    await page.waitForTimeout(400)
    assert.equal(await page.innerText('#serviceTime'), before)
    assert.equal(await page.innerText('#dialogTitle'), 'Paused')
    await click('dismiss')
    await page.waitForFunction((t) => document.querySelector('#serviceTime').innerText !== t, before)
    await page.keyboard.press('Space')
    assert.equal(await page.getAttribute('[data-action="speed:0"]', 'aria-pressed'), 'true')
    await page.keyboard.press('m')
    await page.selectOption('#corridor', 'campuses')
    const select = await page.locator('#corridor').evaluate((el) => {
      const style = getComputedStyle(el)
      return [style.appearance, style.backgroundPositionX, style.paddingRight, el.selectedOptions[0].text]
    })
    assert.deepEqual(select, ['none', 'calc(100% - 13px)', '39px', 'Colleges & universities'])
    await esc()
    assert.ok(await page.locator('#panel').isHidden())
    await click('menu', 'header')
    await click('title')
    await ready()
    assert.ok(await page.locator('#rideControl').isHidden())
    assert.equal(await ride.evaluate((video) => video.hasAttribute('src')), false)
    const beforeReset = await save()
    await click('launch', '#titleScreen')
    assert.match(await page.innerText('#dialogTitle'), /Start over/)
    await esc()
    assert.deepEqual(await save(), beforeReset)
    await page.reload()
    await ready()
    await click('load', '#titleScreen')
    assert.deepEqual(await save(), beforeReset)
    await click('menu', 'header')
    await click('help')
    await click('tutorial')
    assert.equal(await page.inputValue('#from'), 'lavilla')
    assert.equal(await page.inputValue('#to'), 'brooklyn')
    assert.equal((await save()).stops.length, 8)
    assert.deepEqual(errors, [])
    console.log(
      width,
      height,
      'Title, settings, controls, caret, pause, save, cancel reset, resume, tutorial passed',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
