// Watch an uninterrupted Friday at Central, including two scheduled calls.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { controlClock } from './clock.mjs'

const folder = process.env.SHOTS || join(tmpdir(), 'skyway-rush')
await mkdir(folder, { recursive: true })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash = 'platform/central'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const compat of [false, true]) {
    const name = compat ? 'compat' : 'webgl'
    if (compat) url.search = '?compat'
    const page = await browser.newPage({ viewport: { width: 1344, height: 858 } })
    const errors = []
    page.on('pageerror', (error) => {
      errors.push(error.message)
      console.error(error)
    })
    await controlClock(page)
    const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
    const speed = (n) =>
      page.evaluate((n) => document.querySelector('[data-action="speed:' + n + '"]').click(), n)
    const label = (id) => page.locator('#' + id).innerText()
    const shot = (step) => page.screenshot({ path: join(folder, name + '-' + step + '.png') })
    const load = async () => {
      await page.waitForSelector('#boot', { state: 'detached', timeout: 15000 })
      await tick(1500)
      await page.waitForTimeout(350)
      await tick(50)
    }
    await page.goto(url.href)
    await load()
    assert.equal(await page.locator('body.compat').count(), Number(compat))
    assert.equal(await label('platformName'), 'Central')
    assert.equal(await label('serviceTime'), '7:00 AM')
    assert.equal(await label('rush'), 'AM rush')
    const daily = await label('platformRiders')
    await speed(1)
    await tick(5500)
    await shot('morning')
    const morning = await label('platformFlow')
    console.log(name, 'AM', morning, daily, await label('serviceTime'))
    const [amOff, amOn] = morning.match(/\d+/g).map(Number)
    assert.ok(amOff > amOn * 2)
    await speed(3)
    await tick(3500)
    assert.ok(await page.locator('#rush').isHidden())
    await tick(3200)
    await speed(1)
    await tick(3450)
    await shot('evening')
    assert.equal(await label('rush'), 'PM rush')
    assert.equal(await label('platformRiders'), daily)
    const evening = await label('platformFlow')
    console.log(name, 'PM', evening, daily, await label('serviceTime'))
    const [pmOff, pmOn] = evening.match(/\d+/g).map(Number)
    assert.ok(pmOn > pmOff * 2)
    await speed(0)
    const frozen = await label('serviceTime')
    await tick(2000)
    assert.equal(await label('serviceTime'), frozen)
    await page.reload()
    await load()
    assert.equal(await label('serviceTime'), frozen)
    assert.equal(await label('rush'), 'PM rush')
    await speed(3)
    await tick(1300)
    assert.match(await label('date'), /^Sat, Jan 2, 2027$/i)
    assert.ok(await page.locator('#rush').isHidden())
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
