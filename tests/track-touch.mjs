// Drive Chrome's touch input, including a pinch that takes over a pending drag.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const dir = process.env.SHOTS || join(tmpdir(), 'skyway-touch')
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash ||= 'ride'
try {
  for (const compat of [false, true]) {
    if (compat) url.search = '?compat'
    const name = compat ? 'compat' : 'webgl'
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    })
    const client = await page.context().newCDPSession(page)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(6000)
    const touch = (type, ...pts) =>
      client.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: pts.map(([x, y], id) => ({ x, y, id })),
      })
    const shot = (step) => page.screenshot({ path: join(dir, name + '-' + step + '.png') })
    const center = async (selector) => {
      const b = await page.locator(selector).first().boundingBox()
      assert.ok(b && b.x >= 0 && b.x + b.width <= 390, selector + ' off-screen')
      return [b.x + b.width / 2, b.y + b.height / 2].map(Math.round)
    }
    const pin = (id) => center('[data-stop=' + id + '] i')
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
    const drag = async (a, b) => {
      await touch('Start', a)
      await touch('Move', b)
      await page.locator('#trackEstimate').waitFor({ state: 'visible' })
    }
    await page.goto(url.href)
    await page.waitForSelector('#boot', { state: 'detached', timeout: 18000 })
    await page.locator('[data-action="speed:0"]').tap()
    const original = await saved()
    assert.equal(original.edges.length, 7)
    await page.locator('#tools [data-action=build]').tap()
    await page.waitForTimeout(1450)
    await shot('start')
    const from = await pin('lavilla'),
      to = await pin('brooklyn')
    await drag(from, await pin('jefferson'))
    assert.match(await page.locator('#planHelp').innerText(), /direct link/)
    await touch('End')
    assert.equal(await page.inputValue('#to'), '')
    await drag(from, to)
    await shot('live')
    assert.equal(await page.locator('#planTo').innerText(), 'Brooklyn')
    await touch('End')
    assert.equal(await page.inputValue('#to'), 'brooklyn')
    const confirm = page.locator('[data-action=confirm]')
    const direct = await confirm.innerText()
    const handle = await center('[data-segment]')
    // The building just south of LaVilla is wide enough to hit at this scale.
    await drag(handle, [from[0] + 16, from[1] + 7])
    assert.match(await page.locator('#planHelp').innerText(), /building blocks this bend/i)
    assert.ok(await page.locator('#planNumbers').isHidden())
    await touch('End')
    assert.equal(await page.locator('[data-bend]').count(), 0)
    assert.equal(await confirm.innerText(), direct)
    assert.deepEqual(await saved(), original)

    // Keep the two open sites fixed even when the route midpoint changes.
    const bend = [from[0] + 100, from[1] + 13]
    await drag(handle, bend)
    assert.ok(await page.locator('#planNumbers').isVisible())
    await touch('End')
    await shot('curve')
    const curved = await confirm.innerText()
    assert.notEqual(direct, curved)
    await drag(await center('[data-bend]'), [from[0] + 80, from[1] - 27])
    assert.ok(await page.locator('#planNumbers').isVisible())
    await touch('Cancel')
    assert.equal(await confirm.innerText(), curved)
    await page.locator('[data-action=undo]').tap()
    assert.equal(await confirm.innerText(), direct)
    assert.equal(await page.locator('[data-bend]').count(), 0)
    await page.locator('[data-action=tunnel]').tap()
    const tunnel = await confirm.innerText()
    assert.notEqual(tunnel, direct)
    await drag(from, [from[0] + 70, from[1] - 80])
    await touch('Start', [from[0] + 70, from[1] - 80], [228, 214])
    await touch('Move', [from[0] + 70, from[1] - 80], [260, 192])
    await touch('End')
    assert.equal(await page.locator('#trackEstimate').isVisible(), false)
    assert.equal(await confirm.innerText(), tunnel)
    assert.equal(await page.locator('#funds').innerText(), '$25.00M')
    await confirm.tap()
    const built = await saved()
    assert.equal(built.edges.at(-1).type, 'tunnel')
    assert.equal(built.edges.at(-1).b, 'brooklyn')
    assert.equal(built.edges.length, 8)
    assert.deepEqual(errors, [])
    console.log(
      name,
      'touch, invalid link, snap, blocked bend, bend, pointercancel, undo, pinch and confirm',
      direct,
      curved,
      tunnel,
    )
    await page.close()
  }
} finally {
  await browser.close()
}
