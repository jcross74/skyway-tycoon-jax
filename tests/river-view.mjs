import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const errors = []
const camera = (page, action) => page.locator(`#cameraBar [data-action="${action}"]`)

async function open(view, mobile = false, compat = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 820 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'no-preference',
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /THREE\.WebGLProgram|GL_INVALID_OPERATION/.test(msg.text()))
      errors.push(msg.text())
  })
  url.searchParams.delete('compat')
  if (compat) url.searchParams.set('compat', '')
  url.hash = view
  await page.goto(url.href)
  await page.locator('#boot').waitFor({ state: 'detached' })
  assert.equal(await page.locator('body.compat').count(), Number(compat))
  return page
}

// Check before Playwright can scroll an overflow-hidden bar to reach a button.
async function checkBar(page, view, widths, required) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: page.viewportSize().height })
    const { actions, problems } = await page.locator('#cameraBar').evaluate(async (bar) => {
      await document.fonts.ready
      await new Promise(requestAnimationFrame)
      const actions = []
      const problems = []
      const tools = document.querySelector('#tools').getBoundingClientRect()
      const box = bar.getBoundingClientRect()
      if (box.left < tools.right && box.bottom > tools.top && box.top < tools.bottom)
        problems.push('camera bar overlaps the city tools')
      if (bar.scrollWidth > bar.clientWidth + 1) problems.push('camera bar overflows')
      for (const button of bar.querySelectorAll('button')) {
        if (!button.checkVisibility()) continue
        const name = button.dataset.action
        const r = button.getBoundingClientRect()
        actions.push(name)
        if (button.scrollWidth > button.clientWidth + 1) problems.push(name + ' label clipped')
        for (const x of [r.left + 2, r.left + r.width / 2, r.right - 2]) {
          if (!button.contains(document.elementFromPoint(x, r.top + r.height / 2))) {
            problems.push(name + ' blocked at x=' + Math.round(x))
            break
          }
        }
      }
      return { actions, problems }
    })
    for (const name of required) if (!actions.includes(name)) problems.push(name + ' missing')
    assert.deepEqual(problems, [], `${width}px ${view}: ${problems.join(', ')}`)
  }
}

async function playback(page) {
  assert.ok(await page.locator('#views').isHidden())
  assert.ok(await page.locator('#markers').isHidden())
  assert.equal(await page.locator('[data-action="speed:0"]').getAttribute('aria-pressed'), 'true')
  // Sample the river below the bridge, clear of the clock and playback controls.
  const frame = async () => {
    await page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    })
    return page.screenshot({ clip: { x: 320, y: 580, width: 640, height: 95 } })
  }
  const still = await frame()
  assert.ok(still.equals(await frame()), 'River moved before Play')
  await camera(page, 'depart').click()
  const moving = await frame()
  assert.ok(!moving.equals(await frame()), 'River stayed still during playback')
  await page.locator('[data-action="speed:0"]').click()
  const paused = await frame()
  assert.ok(paused.equals(await frame()), 'River kept moving after Pause')
}

try {
  const desktop = await open('river')
  await playback(desktop)
  await camera(desktop, 'ride').click()
  await desktop.locator('#platformName').waitFor()
  url.hash = 'city'
  await desktop.goto(url.href)
  await camera(desktop, 'landmark').waitFor()
  await checkBar(
    desktop,
    'city',
    [1201, 1240, 1241, 1280, 1340],
    ['landmark', 'boat', 'traffic', 'river', 'ride'],
  )
  await camera(desktop, 'river').click()
  await desktop.locator('#views').waitFor({ state: 'hidden' })
  await camera(desktop, 'network').click()
  await desktop.locator('#markers .pin.open').first().waitFor()
  await desktop.locator('#views [data-action=layers]').click()
  await desktop.locator('#layerpanel').waitFor()
  await desktop.locator('#views [data-action=layers]').click()
  await camera(desktop, 'river').click()
  await desktop.locator('#tools [data-action=build]').click()
  await desktop.locator('#markers .pin.site').first().waitFor()
  await desktop.selectOption('#from', 'lavilla')
  await desktop.selectOption('#to', 'brooklyn')
  assert.ok(await desktop.locator('#panel [data-action=confirm]').isEnabled())
  await desktop.close()

  const phone = await open('ride', true)
  const widths = [430, 390, 376, 375, 366, 360, 320]
  await checkBar(phone, 'ride', widths, ['depart', 'river', 'network'])
  await camera(phone, 'river').tap()
  await phone.locator('#views').waitFor({ state: 'hidden' })
  await checkBar(phone, 'river', widths, ['depart', 'ride', 'network'])
  await camera(phone, 'network').tap()
  await camera(phone, 'landmark').waitFor()
  assert.ok(await camera(phone, 'river').isHidden())
  await phone.close()

  const fallback = await open('river', false, true)
  assert.equal(await fallback.inputValue('#sight'), 'acosta')
  assert.ok(await camera(fallback, 'river').isHidden())
  await camera(fallback, 'network').click()
  await camera(fallback, 'landmark').waitFor()
  assert.ok(await camera(fallback, 'river').isHidden())
  await camera(fallback, 'ride').click()
  assert.ok(await camera(fallback, 'river').isHidden())
  assert.deepEqual(errors, [])
  console.log('River playback, map and build tools, camera buttons and compatible renderer passed')
} finally {
  await browser.close()
}
