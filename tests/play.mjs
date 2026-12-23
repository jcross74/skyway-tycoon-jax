// Run against a local dev or preview server with node tests/play.mjs.
// GAME_URL can point at another build, with or without ?compat.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const launch = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/?compat')
launch.hash ||= 'ride'
const url = launch.href
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})

async function play() {
  // Each attempt gets a completely fresh browser profile. All changes are made
  // through the game controls, and the autosave is read only for assertions.
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  let navigations = 0,
    expected = 1,
    hotReload = false
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame() && ++navigations > expected) hotReload = true
  })
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (/\[vite\] (page reload|hot updated)/i.test(msg.text())) hotReload = true
  })
  const action = (name, scope = '') => page.locator(scope + ' button[data-action="' + name + '"]')
  const click = (name, scope) => action(name, scope).click()
  const text = (id) => page.locator(id).innerText()
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const visit = async (riders) => {
    const dialog = page.locator('#dialog[open][data-kind=visit]')
    assert.ok((await dialog.innerText()).includes(riders.toLocaleString('en-US')))
    assert.ok(Number((await text('#riders')).replaceAll(',', '')) >= riders)
    await dialog.locator('[data-action=dismiss]').click()
    assert.equal(await page.locator('#dialog[open]').count(), 0)
  }
  const pause = async () => {
    await click('speed:0')
    assert.equal(await action('speed:0').getAttribute('aria-pressed'), 'true')
  }
  const ready = async () => {
    await page.locator('#boot').waitFor({ state: 'detached', timeout: 20000 })
    if (url.includes('compat')) assert.equal(await page.locator('body.compat').count(), 1)
    assert.equal(await action('speed:0').getAttribute('aria-pressed'), 'true')
    assert.ok(await action('depart').isVisible())
    await pause()
  }
  const build = async (from, to) => {
    await page.selectOption('#from', from)
    await page.selectOption('#to', to)
    const confirm = action('confirm', '#panel')
    assert.ok(await confirm.isEnabled(), await text('#panel'))
    await confirm.click()
    assert.equal(await page.inputValue('#from'), to)
    const state = await saved()
    assert.equal(state.stops.at(-1).id, to)
    assert.equal(state.edges.at(-1).a, from)
    assert.equal(state.edges.at(-1).b, to)
    assert.ok(state.cash >= 0)
    return state
  }
  try {
    await page.goto(url, { timeout: 30000 })
    await ready()
    assert.equal(await text('#funds'), '$25.00M')
    assert.equal(await text('#riders'), '4,867')
    const day = await text('#date')

    await click('build', '#tools')
    await build('lavilla', 'brooklyn')
    await build('brooklyn', 'fivepoints')
    assert.equal((await build('rosa', 'eighth')).step, 2)
    await visit(7_500)
    await build('sanmarco', 'square')
    await build('fivepoints', 'avondale')
    const arena = await build('central', 'arena')
    assert.equal(arena.step, 2)
    assert.equal(arena.stadiumGrant, false)
    const stadium = await build('arena', 'stadium')
    assert.equal(stadium.step, 3)
    assert.equal(stadium.stadiumGrant, true)
    assert.equal(stadium.grants, 30_000_000)
    assert.equal(await text('#date'), day)
    assert.match(await page.locator('#goal').textContent(), /15,000/)

    await click('trains', '#tools')
    for (let trains = 6; trains <= 13; trains++) {
      await click('buy', '#panel')
      if (trains === 7) await visit(11_000)
    }
    const win = await saved()
    assert.equal(win.status, 'won')
    assert.equal(win.step, 4)
    assert.equal(win.trains, 13)
    assert.ok(Number((await text('#riders')).replaceAll(',', '')) >= 15000)
    assert.match(await text('#net'), /^\+/)
    assert.match(await text('#dialog h2'), /Jacksonville is connected/)
    assert.ok(await page.locator('#dialog').getByRole('img', { name: 'Mayor Evelyn Brooks' }).isVisible())
    console.log('Won with', await text('#riders'), 'daily riders and', await text('#net'), 'monthly profit')

    await click('continue', '#dialog')
    assert.equal((await saved()).status, 'playing')
    assert.equal(await page.locator('#dialog[open]').count(), 0)
    expected++
    await page.reload({ timeout: 30000 })
    await ready()
    assert.match(await text('#goal'), /Arlington/)
    await click('stations', '#tools')
    assert.match(await text('#panel'), /15 open/i)
    assert.ok(await action('stop:stadium', '#panel').isVisible())
    const restored = await saved()
    assert.equal(restored.status, 'playing')
    assert.equal(restored.step, 4)
    assert.equal(restored.grants, win.grants)
    assert.deepEqual(restored.stops, win.stops)

    await click('menu')
    await click('reset', '#dialog')
    await click('restart', '#dialog')
    assert.equal(await page.getAttribute('#dialog', 'data-kind'), 'brief')
    await click('explore', '#dialog')
    await pause()
    const fresh = await saved()
    assert.equal(fresh.stops.length, 8)
    assert.equal(fresh.grants, 0)
    assert.equal(fresh.stadiumGrant, false)
    assert.equal(fresh.cash, 25_000_000)

    // Spend the full budget on trains, remove fares and let expenses settle.
    await click('money', '#tools')
    for (let i = 0; i < 8; i++) await click('cheaper', '#panel')
    await click('trains', '#tools')
    for (let i = 0; i < 20; i++) await click('buy', '#panel')
    assert.equal((await saved()).cash, 0)
    assert.ok(await action('buy', '#panel').isDisabled())
    await click('speed:3')
    await page.locator('#dialog[open]').waitFor({ timeout: 15000 })
    assert.match(await text('#dialog h2'), /city has taken over/)
    assert.equal((await saved()).status, 'lost')
    await click('restart', '#dialog')
    assert.equal(await page.getAttribute('#dialog', 'data-kind'), 'brief')
    await click('explore', '#dialog')
    await pause()
    assert.deepEqual(await saved(), fresh)
    assert.equal(await page.locator('#dialog[open]').count(), 0)
    assert.deepEqual(errors, [])
    console.log('Passed continuation, autosave, reset, bankruptcy and restart at', url)
  } catch (error) {
    if (hotReload) return false
    if (errors.length) console.error('Browser errors:', errors)
    throw error
  } finally {
    await context.close()
  }
  return true
}

try {
  for (let attempt = 1; !(await play()); attempt++) {
    if (attempt >= 3) throw Error('The dev server kept reloading the game. Retry against a stable build.')
    console.log('Vite refreshed the page. Retrying in a new context.')
  }
} finally {
  await browser.close()
}
