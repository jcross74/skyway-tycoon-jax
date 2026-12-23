import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const game = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
  game.hash ||= 'ride'
  const key = game.href.includes('compat') ? 'compat' : 'gl'
  const page = await browser.newPage({ viewport: { width: 1280, height: 820 } })
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.setDefaultTimeout(12000)
  await page.goto(game.href)
  await page.waitForSelector('#boot', { state: 'detached' })
  const button = (name) => page.locator('[data-action="' + name + '"]:visible').first()
  const click = async (name) => button(name).click()
  const capture = async (name, delay = 1350) => {
    await page.waitForTimeout(delay)
    await page.screenshot({ path: '/private/tmp/' + key + '-' + name + '.png' })
    console.log(name, await page.locator('#cameraBar').innerText())
  }
  assert.equal(await page.locator('body.compat').count(), key === 'gl' ? 0 : 1)
  await capture('train', 400)
  await click('network')
  await capture('map')
  await click('stadium')
  await click('board')
  await capture('stadium')
  await click('boat')
  await capture('ferry')
  await click('boat')
  await capture('sail')
  await click('boat')
  await capture('taxi')
  await click('network')
  await click('traffic')
  await capture('road')
  await click('depart')
  await capture('drive', 1650)
  await click('network')
  await click('ride')
  await capture('depart', 3000)
  await click('speed:0')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
