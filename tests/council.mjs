// COUNCIL_WEEK=1 also runs seven real service days at maximum speed on desktop.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { accessCost, newGame } from '../src/game.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const id = 'fscj-downtown'

async function hearing(width, height) {
  const touch = width < 720
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  if (touch) url.searchParams.set('compat', '')
  url.hash = 'fscj'
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const dialog = page.locator('#dialog[open][data-kind=council]')
  const panel = page.locator('#panel')
  const press = (scope, action) => {
    const control = scope.locator(`button[data-action="${action}"]:visible`).first()
    return touch ? control.tap() : control.click()
  }
  const visit = async () => {
    await dialog.waitFor({ state: 'visible' })
    assert.match(await dialog.innerText(), /FSCJ Downtown/i)
    assert.ok(await dialog.evaluate((el) => {
      const box = el.getBoundingClientRect()
      return box.left >= -1 && box.right <= innerWidth + 1 && box.top >= -1 && box.bottom <= innerHeight + 1 &&
        [el, el.querySelector('.body')].every((n) => n.scrollWidth <= n.clientWidth + 1)
    }), 'Hearing must fit the viewport without horizontal scrolling')
  }
  const shot = async (name) => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/council-' + name + '-' + width + '.png' })
  }
  try {
    await page.goto(url.href)
    await visit()
    assert.equal(await page.locator('body.compat').count(), Number(touch))
    const initial = await saved()
    await press(dialog, 'choose:frequency')
    assert.equal(await dialog.locator('[data-action="choose:frequency"]').getAttribute('aria-pressed'), 'true')
    assert.match(await dialog.locator('.outlook').innerText(), /min apart/i)
    await press(dialog, 'choose:access')
    await visit()
    assert.match(await dialog.locator('.outlook').innerText(), /of 120 aboard/i)
    await shot('choice')
    assert.deepEqual(await saved(), initial, 'Comparing requests must leave the city unchanged')
    await press(dialog, 'pledge')
    await dialog.waitFor({ state: 'hidden' })
    const pledged = await saved()
    assert.equal(pledged.hearings[id].choice, 'access')
    assert.equal(pledged.hearings[id].start, null)
    assert.equal(pledged.cash, newGame().cash)
    assert.equal(pledged.grants, 0)
    assert.equal(await page.inputValue('#from'), 'rosa')
    assert.equal(await page.inputValue('#to'), id)
    await press(panel, 'council:' + id)
    await visit()
    await press(dialog, 'dismiss')
    assert.deepEqual(await saved(), pledged)
    await press(panel, 'confirm')
    const built = await saved()
    assert.equal(built.stops.at(-1).id, id)
    assert.equal(built.hearings[id].start, built.day)
    assert.equal(built.cash, pledged.cash - built.edges.at(-1).price)
    assert.equal(built.grants, 0, 'Construction alone must not pay the service grant')
    await press(panel, 'council:' + id)
    await visit()
    assert.equal(await dialog.locator('.checks tr').count(), 5)
    assert.equal(await dialog.locator('[data-action=pledge]').count(), 0)
    assert.equal(await dialog.locator('.outlook .misses').count(), 1)
    await shot('progress')
    await press(dialog, 'councilGo:station')
    await press(panel, 'upgrade')
    const ready = await saved()
    assert.equal(ready.stops.find((p) => p.id === id).upgraded, true)
    assert.equal(ready.cash, built.cash - accessCost)
    assert.deepEqual(ready.hearings[id].days, [])
    assert.equal(ready.hearings[id].award, null)
    await press(panel, 'council:' + id)
    await visit()
    assert.equal(await dialog.locator('.outlook .meets').count(), 1)
    assert.match(await dialog.locator('.outlook').innerText(), /120 of 120 aboard/i)
    await shot('upgraded')
    await press(dialog, 'dismiss')
    await press(page.locator('header'), 'goals')
    await press(panel, 'council:' + id)
    await visit()
    await page.reload()
    await visit()
    assert.deepEqual(await saved(), ready, 'Reopening a hearing must preserve the service review')
    if (!touch && process.env.COUNCIL_WEEK === '1') {
      await press(dialog, 'councilGo:play')
      await dialog.locator('.award').waitFor({ state: 'visible', timeout: 180000 })
      await visit()
      await shot('award')
      const result = await saved()
      const award = 1_200_000
      assert.equal(result.day, ready.day + 7)
      assert.deepEqual(result.hearings[id].days.map((day) => day?.caught), [
        120, undefined, undefined, 120, 120, 120, 120,
      ])
      assert.equal(result.hearings[id].award, award)
      assert.equal(result.grants, ready.grants + award)
      assert.equal(result.cash, ready.cash + result.earnings - ready.earnings + award)
      assert.match(await dialog.locator('.award').innerText(), /\$1\.20M/)
      await press(dialog, 'dismiss')
      await press(page.locator('header'), 'speed:0')
      const settled = await saved()
      assert.equal(settled.hearings[id].pending, false)
      await page.reload()
      await visit()
      assert.deepEqual(await saved(), settled, 'Revisiting the decision must not pay twice')
      console.log(width, 'Seven service days, award and one-time payment passed')
    }
    assert.deepEqual(errors, [])
    console.log(width, 'Downtown hearing, pledge, construction, upgrade and reload passed')
  } finally {
    await page.close()
  }
}

try {
  await hearing(1366, 768)
  await hearing(390, 844)
} finally {
  await browser.close()
}
