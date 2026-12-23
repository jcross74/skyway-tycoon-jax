import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { controlClock } from './clock.mjs'

// Direct links and transitions exercise different initialization orders,
// particularly for shared water uniforms and the close-up loading boundary.
const browser = await chromium.launch({ channel: 'chrome' })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.stack))
  page.on('console', (m) => {
    if (m.type() === 'error' || /Keeping (the )?standard|INVALID_OPERATION|WebGLProgram/.test(m.text()))
      errors.push(m.text())
  })
  await controlClock(page)
  const tick = (ms) => page.evaluate((t) => window.tick(t), ms)
  const switchView = async (name) => {
    await page.evaluate(
      (name) =>
        new Promise((done) => {
          window.addEventListener('hashchange', () => done(), { once: true })
          location.hash = name
        }),
      name,
    )
    await tick(250)
  }
  const button = page.locator('[data-action=lens]')
  const check = async (label) => {
    assert.ok(await button.isVisible())
    assert.equal(await button.textContent(), label)
    assert.equal(
      await button.evaluate((el) => {
        const box = el.getBoundingClientRect()
        return el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
      }),
      true,
    )
  }
  url.hash = 'perspective'
  await page.goto(url.href)
  await page.waitForSelector('#boot', { state: 'detached' })
  await page.waitForLoadState('networkidle')
  await tick(250)
  for (const name of ['perspective', 'traffic', 'boat']) {
    if (name !== 'perspective') await switchView(name)
    await check('Overhead')
    assert.ok(await page.locator('#markers').isHidden())
    await button.evaluate((el) => el.click())
    await tick(100)
    await check('Perspective')
    await button.evaluate((el) => el.click())
    await tick(100)
    await check('Overhead')
  }
  for (const name of ['night/boat', 'night/traffic', 'night/perspective', 'night/river', 'river', 'city']) {
    await switchView(name)
    if (name === 'city') await tick(1700)
  }
  assert.ok(await button.isHidden())
  assert.ok(await page.locator('#markers .pin.open').first().isVisible())
  assert.equal(
    await page.evaluate(() => document.querySelector('#map').getContext('webgl2').isContextLost()),
    false,
  )
  // Loading directly into a night street view skips the dynamic shadow
  // pass. WebGL still requires the depth comparison sampler on frame one.
  url.hash = 'night/traffic'
  await page.goto(url.href)
  await page.reload()
  await page.waitForSelector('#boot', { state: 'detached' })
  await page.waitForLoadState('networkidle')
  await tick(250)
  await check('Overhead')
  assert.equal(
    await page.evaluate(() => document.querySelector('#map').getContext('webgl2').getError()),
    0,
  )
  assert.deepEqual(errors, [])
  console.log('Tablet lens controls, markers, night views, train, street and water transitions passed')
} finally {
  await browser.close()
}
