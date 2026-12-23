import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { sights } from '../src/sights.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = process.env.GAME_URL || 'http://127.0.0.1:4173/'
const capture = process.env.CAPTURE_DIR
try {
  for (const compat of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1360, height: 864 }, hasTouch: true })
    const issues = []
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text())
    })
    await page.goto(url + (compat ? '?compat' : '') + '#landmark/dailys')
    await page.waitForSelector('#boot', { state: 'detached', timeout: 25000 })
    assert.equal(await page.locator('body').evaluate((el) => el.classList.contains('compat')), compat)
    const click = (key) =>
      page
        .locator('[data-action="' + key + '"]:visible')
        .first()
        .tap()
    const check = async (id) => {
      await page.waitForFunction((id) => document.querySelector('#sight').value === id, id)
      assert.ok(await page.locator('#sight').isVisible())
      assert.ok(await page.locator('#markers').isHidden())
      const bar = await page.locator('#cameraBar').boundingBox()
      assert.ok(bar.x >= 0 && bar.x + bar.width <= page.viewportSize().width)
    }
    for (const { id } of sights) {
      await page.evaluate((id) => (location.hash = 'landmark/' + id), id)
      await check(id)
      if (compat) {
        const [station, index] = sights.find(site => site.id === id).print || []
        if (station) {
          const photo = page.locator('#arrivalPrint img[src$="/' + station + '-' + index + '.webp"]')
          await photo.waitFor({ state: 'visible' })
          assert.ok(await photo.evaluate(img => img.complete && img.naturalWidth > 0))
        }
      }
      if (capture) {
        await page.waitForTimeout(compat ? 850 : 250)
        await page.screenshot({ path: capture + '/' + (compat ? 'compat-' : 'game-') + id + '.png' })
      }
    }
    await click('landmark:next')
    await check('dailys')
    await click('landmark:prev')
    await check(sights.at(-1).id)
    await page.setViewportSize({ width: 375, height: 812 })
    await page.selectOption('#sight', 'arena')
    await check('arena')
    if (capture) await page.waitForTimeout(1750)
    if (capture) await page.screenshot({ path: capture + '/' + (compat ? 'compat' : 'game') + '-mobile.png' })
    await click('network')
    await click('landmark')
    await check('dailys')
    await click('build')
    assert.ok(await page.locator('#sight').isHidden())
    assert.ok(await page.locator('#markers').isVisible())
    await click('stations')
    await page.locator('#panel [data-action="landmark:dailys"]').tap()
    await check('dailys')
    await click('stations')
    await click('metro:campuses')
    await page.waitForTimeout(1600)
    assert.equal(await page.locator('#panel .tourCampus').count(), 9)
    const obscured = await page.evaluate(() => {
      const top = document.querySelector('header').getBoundingClientRect().bottom
      const bottom = document.querySelector('#panel').getBoundingClientRect().top
      return [...document.querySelectorAll('#markers .pin')]
        .filter((pin) => {
          const p = pin.getBoundingClientRect()
          return pin.hidden || p.top < top || p.bottom > bottom || p.left < 0 || p.right > innerWidth
        })
        .map((pin) => pin.dataset.stop)
    })
    assert.deepEqual(obscured, [])
    for (const id of ['centennial', 'uf-lavilla', 'ju', 'unf']) {
      await click('landmark:' + id)
      await check(id)
      await page.locator('#campusMap').tap()
      assert.equal(await page.inputValue('#corridor'), 'campuses')
    }
    assert.deepEqual(issues, [])
    await page.close()
    console.log(
      compat ? 'Compatible' : 'WebGL',
      'landmark views, touch controls and return to track editing passed',
    )
  }
} finally {
  await browser.close()
}
