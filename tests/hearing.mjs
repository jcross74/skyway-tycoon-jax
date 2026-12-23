import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { eventIn, metrics, trainCost } from '../src/game.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const [width, height] of [[1366, 768], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
    if (width < 600) url.search = '?compat'
    url.hash = 'mayor'
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto(url.href)
    await page.locator('#dialog [data-action=tutorial]').click()
    const start = await saved()
    const hearing = page.locator('#panel .hearing')
    const rows = hearing.locator('tbody tr')
    await hearing.locator('summary').click()
    assert.equal(await rows.count(), 7)
    assert.match(await rows.first().innerText(), /\$3.45M.*\$1.25M/)
    const weekday = metrics(start)
    const expectedCost = (weekday.running + weekday.upkeep) / (weekday.riders * 30)
    assert.equal(await rows.filter({ hasText: 'Cost per ride' }).locator('td').first().innerText(), '$' + expectedCost.toFixed(2))
    assert.deepEqual(await saved(), start)
    await page.selectOption('#from', 'central')
    await page.selectOption('#to', 'stadium')
    assert.equal(await rows.count(), 9)
    await hearing.locator('table').scrollIntoViewIfNeeded()
    assert.ok(await hearing.evaluate(n => n.scrollWidth <= n.clientWidth + 1))
    const format = (n) => n.toLocaleString('en-US')
    const toGame = s => metrics({ ...s, day: s.day + eventIn(s) })
    const gameDay = rows.filter({ hasText: 'Game day riders' })
    assert.equal(await gameDay.locator('td').first().innerText(), format(toGame(start).riders))
    assert.equal(await gameDay.locator('td').last().innerText(), format(toGame({ ...start, trains: start.trains + 1 }).riders))
    assert.deepEqual(await saved(), start)
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/hearing-' + width + '.png' })
    await hearing.locator('[data-action=buy]').click()
    const fleet = await saved()
    assert.equal(fleet.cash, start.cash - trainCost)
    assert.equal(fleet.trains, start.trains + 1)
    assert.deepEqual(fleet.edges, start.edges)
    assert.equal(await page.inputValue('#to'), 'stadium')
    const expected = await gameDay.locator('td').nth(1).innerText()
    await page.locator('#panel [data-action=confirm]').click()
    const built = await saved()
    assert.equal(built.edges.at(-1).b, 'stadium')
    assert.equal(expected, format(toGame(built).riders))
    assert.deepEqual(errors, [])
    console.log(width, 'Hearing, train purchase, retained route and game-day forecast passed')
    await page.close()
  }
} finally {
  await browser.close()
}
