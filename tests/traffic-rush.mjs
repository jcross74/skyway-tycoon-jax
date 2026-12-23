// Compare both directions from one fixed camera over a Friday and into Saturday.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { controlClock } from './clock.mjs'

const folder = process.env.SHOTS || join(tmpdir(), 'skyway-road')
await mkdir(folder, { recursive: true })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash = 'commute'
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
    await controlClock(page)
    const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
    const click = (action) =>
      page.evaluate((action) => document.querySelector('[data-action="' + action + '"]').click(), action)
    const shot = (step) => page.screenshot({ path: join(folder, name + '-' + step + '.png') })
    const check = async (step, expected) => {
      const label = await page.locator('#bridgeCounts').innerText()
      console.log(name, step, await page.locator('#serviceTime').innerText(), label)
      assert.deepEqual(label.match(/\d+/g)?.map(Number), expected)
      assert.ok(await page.locator('#bridgeTraffic').isVisible())
    }
    const load = async () => {
      await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 })
      await tick(1200)
      await page.waitForTimeout(350)
      await tick(50)
    }
    await page.goto(url.href)
    await load()
    assert.equal(await page.locator('body.compat').count(), Number(compat))
    await click('depart')
    await tick(5500)
    await shot('am')
    await check('AM', [32, 16])
    await click('speed:3')
    await tick(3300)
    await check('midday', [16, 16])
    await tick(3700)
    await shot('pm')
    await check('PM', [16, 32])
    await click('speed:0')
    await page.reload()
    await load()
    await check('resumed', [16, 32])
    await click('traffic')
    await tick(1500)
    await shot('street')
    assert.ok(await page.locator('[data-action="bridge"]').isVisible())
    await click('traffic')
    await tick(1350)
    await click('bridge')
    await tick(1500)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(250)
    await tick(200)
    await shot('mobile')
    await check('mobile', [16, 32])
    assert.ok(await page.locator('#cameraBar').evaluate((bar) => bar.scrollWidth <= bar.clientWidth + 1))
    await click('speed:3')
    await tick(2000)
    assert.match(await page.locator('#date').innerText(), /^Sat, Jan 2, 2027$/i)
    await check('Saturday', [16, 16])
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
