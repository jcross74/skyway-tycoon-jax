// Run against Vite preview. The only service days skipped are the six between
// the real Brooklyn opening and the final close, using that same saved route.
import assert from 'node:assert/strict'
import { hearings } from '../src/council.js'
import { chromium } from 'playwright'
import { advanceDay, checkGoals, newGame, secondsPerDay } from '../src/game.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const storageKey = 'skyway.city.v1'

async function cityView(width, height, hash, initial = newGame()) {
  const touch = width < 720
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'reduce',
  })
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  if (touch) url.searchParams.set('compat', '')
  url.hash = hash
  const errors = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ key, city }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(city))
    localStorage.setItem('skyway.settings', JSON.stringify({ briefed: true, reduce: true, sound: false }))
  }, { key: storageKey, city: initial })
  await page.goto(url.href)
  await page.waitForSelector('#boot', { state: 'detached', timeout: 40000 })
  const panel = page.locator('#panel')
  const dialog = page.locator('#dialog[open][data-kind=council]')
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey)
  const button = (command, scope = dialog) => scope.locator(`[data-action="${command}"]:visible`).first()
  async function press(command, scope) {
    const b = button(command, scope)
    if (touch) await b.tap()
    else await b.click()
  }
  async function checkView(name, scope = dialog) {
    await scope.waitFor({ state: 'visible' })
    const fits = await scope.evaluate(el => {
      const box = el.getBoundingClientRect()
      return box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 &&
        box.bottom <= innerHeight + 1 && [el, el.querySelector('.body')].every(n => n.scrollWidth <= n.clientWidth + 1)
    })
    assert.ok(fits, `${name} overflows at ${width}×${height}`)
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/hearing-${name}-${width}.png` })
  }
  async function compare(id, first, second) {
    const before = await read()
    await press('choose:' + first)
    assert.equal(await button('choose:' + first).getAttribute('aria-pressed'), 'true')
    await press('choose:' + second)
    assert.equal(await button('choose:' + first).getAttribute('aria-pressed'), 'false')
    assert.equal(await button('choose:' + second).getAttribute('aria-pressed'), 'true')
    await checkView(id)
    assert.deepEqual(await read(), before, 'Comparing the two requests must leave the city untouched')
  }
  async function pledge(id, choice, origin, destination) {
    const before = await read()
    await press('pledge')
    await dialog.waitFor({ state: 'hidden' })
    assert.equal(await page.inputValue('#from'), origin)
    assert.equal(await page.inputValue('#to'), destination)
    const city = await read()
    assert.equal(city.hearings[id].choice, choice)
    assert.equal(city.hearings[id].start, null)
    assert.equal(city.cash, before.cash)
    assert.deepEqual(city.edges, before.edges)
    return city
  }
  async function close() {
    await page.close()
    assert.deepEqual(errors, [])
  }
  return { page, panel, dialog, press, read, checkView, compare, pledge, close }
}

async function opening(width, height) {
  const { page, panel, dialog, press, read, checkView, compare, pledge, close } =
    await cityView(width, height, 'hearings')
  await checkView('directory', panel)
  await press('council:stadium', panel)
  await dialog.waitFor({ state: 'visible' })
  await press('dismiss')
  await press('council:brooklyn', panel)
  await compare('brooklyn', 'yard', 'shifts')
  const pledged = await pledge('brooklyn', 'shifts', 'lavilla', 'brooklyn')
  await press('confirm', panel)
  const built = await read()
  assert.equal(built.stops.at(-1).id, 'brooklyn')
  assert.equal(built.hearings.brooklyn.start, built.day)
  assert.equal(built.hearings.brooklyn.award, null)
  assert.equal(built.cash, pledged.cash - built.edges.at(-1).price)
  assert.equal(built.grants, pledged.grants)
  await press('council:brooklyn', panel)
  await checkView('brooklyn-week')
  assert.equal(await dialog.locator('[data-action=pledge]').count(), 0)
  await press('dismiss')
  await page.evaluate(() => { location.hash = 'hearing/brooklyn' })
  await dialog.waitFor({ state: 'visible' })
  assert.equal(await dialog.locator('[data-action=pledge]').count(), 0)
  assert.deepEqual(await read(), built)
  await close()
  return built
}

async function otherRequests(width, height) {
  const { page, panel, dialog, press, read, compare, pledge, close } =
    await cityView(width, height, 'hearing/riverside')
  await compare('riverside', 'shops', 'market')
  await press('dismiss')
  await page.evaluate(() => { location.hash = 'hearing/stadium' })
  await compare('stadium', 'waterfront', 'kickoff')
  const pledged = await pledge('stadium', 'kickoff', 'central', 'stadium')
  await press('confirm', panel)
  const built = await read()
  assert.equal(built.stadiumGrant, true)
  assert.equal(built.grants, pledged.grants + 4000000, 'Keep the existing stadium grant separate')
  assert.equal(built.hearings.stadium.award, null)
  await press('council:stadium', panel)
  await dialog.waitFor({ state: 'visible' })
  assert.equal(await dialog.locator('[data-action=pledge]').count(), 0)
  await close()
}

async function riverside(width, height) {
  const { page, panel, dialog, press, read, checkView, pledge, close } =
    await cityView(width, height, 'hearings')
  const before = await read()
  await press('council:beaches', panel)
  await checkView('beaches-locked')
  assert.equal(await dialog.locator('[data-action=pledge]').count(), 0)
  assert.ok(await dialog.locator('[data-action=hearingMap]').isVisible())
  await press('dismiss')
  assert.deepEqual(await read(), before, 'Previewing a locked hearing must leave the city unchanged')

  async function build(from, to) {
    assert.equal(await page.inputValue('#from'), from)
    assert.equal(await page.inputValue('#to'), to)
    await press('confirm', panel)
    const city = await read()
    assert.equal(city.stops.at(-1).id, to)
    if (city.visits.at(-1)?.pending) await press('dismiss', page.locator('#dialog[open][data-kind=visit]'))
    return city.hearings.riverside
  }

  await press('council:riverside', panel)
  await press('choose:market')
  const signed = await pledge('riverside', 'market', 'lavilla', 'brooklyn')
  assert.deepEqual(await build('lavilla', 'brooklyn'), signed.hearings.riverside,
    'The Brooklyn approach must not start the Arts Market review')
  await press('hearingStep:arts', panel)
  const active = await build('brooklyn', 'arts')
  assert.equal(active.start, signed.day)
  assert.equal(active.award, null)
  await press('council:riverside', panel)
  assert.equal(await dialog.locator('.checks tr').count(), 2, 'Only Saturday and Sunday count')
  assert.match(await dialog.locator('.outlook').innerText(), /Five Points closed/)
  await press('councilGo:other')
  assert.deepEqual(await build('brooklyn', 'fivepoints'), active, 'The second stop must keep the existing review')
  await press('council:riverside', panel)
  await checkView('riverside-ready')
  assert.match(await dialog.locator('.outlook').innerText(), /Five Points open/)
  assert.equal(await dialog.locator('.outlook .meets').count(), 1)
  await close()
}

async function settlement(width, height, built) {
  const city = structuredClone(built)
  // Leave Friday at $2 on mobile to exercise a partial grant. Saturday and
  // Sunday should never pay Riverside Avenue's weekday shift grant.
  const missedFriday = width < 720
  for (let day = 0; day < 6; day++) {
    if (!missedFriday || day > 0) city.fare = 1.75
    advanceDay(city)
  }
  assert.equal(city.hearings.brooklyn.award, null)
  city.elapsed = secondsPerDay - 0.5
  const expected = structuredClone(city)
  advanceDay(expected)
  checkGoals(expected)
  const { page, dialog, press, read, checkView, close } = await cityView(width, height, 'city', city)
  await press('speed:1', page.locator('header'))
  await dialog.locator('.award').waitFor({ state: 'visible' })
  const paid = await read()
  assert.equal(paid.day, built.day + 7)
  assert.deepEqual(paid.hearings.brooklyn, expected.hearings.brooklyn)
  assert.equal(paid.hearings.brooklyn.award, missedFriday ? 720000 : 900000)
  assert.equal(paid.cash, expected.cash)
  assert.equal(paid.grants, city.grants + paid.hearings.brooklyn.award)
  await checkView('brooklyn-result')
  await press('dismiss')
  await press('speed:0', page.locator('header'))
  const settled = await read()
  assert.equal(settled.hearings.brooklyn.pending, false)
  await page.evaluate(() => { location.hash = 'hearing/brooklyn' })
  await dialog.locator('.award').waitFor({ state: 'visible' })
  await page.reload()
  await dialog.locator('.award').waitFor({ state: 'visible' })
  assert.deepEqual(await read(), settled, 'Reopening a settled hearing cannot pay twice')
  await close()
}

async function eastside() {
  const { page, panel, dialog, read, press, pledge, close } = await cityView(390, 844, 'hearing/eastside')
  async function dismissVisit() {
    if ((await read()).visits.at(-1)?.pending) await press('dismiss', page.locator('#dialog[open][data-kind=visit]'))
  }
  await press('choose:gates')
  await pledge('eastside', 'gates', 'rosa', 'randolph')
  await press('confirm', panel)
  await dismissVisit()
  await press('council:eastside', panel)
  assert.match(await dialog.locator('.outlook').innerText(), /EverBank Stadium closed/)
  await press('councilGo:other')
  assert.equal(await page.inputValue('#to'), 'stadium')
  await press('confirm', panel)
  const city = await read()
  await dismissVisit()
  assert.deepEqual(Object.keys(city.hearings), ['eastside'])
  assert.equal(await panel.locator('[data-action="council:stadium"]').count(), 1)
  await press('council:eastside', panel)
  assert.match(await dialog.locator('.outlook').innerText(), /EverBank Stadium open/)
  await press('councilGo:station')
  await press('upgrade', panel)
  await dismissVisit()
  await press('council:eastside', panel)
  assert.equal(await dialog.locator('.outlook .meets').count(), 1)
  assert.equal(await dialog.locator('.checks tr').count(), 1)
  await close()
  console.log('The EverBank receipt leads back to the Eastside home-game commitment')
}

// Exercise every proposal in the narrow layout without buying a single
// section. This also catches unavailable street routes and missing names.
async function allBallots() {
  const { panel, dialog, read, press, close } = await cityView(360, 760, 'hearings', { ...newGame(), metroLevel: 6 })
  const before = await read()
  assert.equal(await panel.locator('[data-action^="council:"]').count(), 30)
  for (const [id, hearing] of Object.entries(hearings)) {
    await press('council:' + id, panel)
    assert.equal(await dialog.locator('h2').textContent(), hearing.name)
    for (const key of Object.keys(hearing.requests)) {
      await press('choose:' + key)
      assert.equal(await dialog.locator('.outlook').count(), 1, id + '/' + key)
      assert.doesNotMatch(await dialog.textContent(), /undefined|NaN/)
      assert.ok(await dialog.locator('.body').evaluate(el => el.scrollWidth <= el.clientWidth + 1), id)
    }
    await press('dismiss')
  }
  assert.deepEqual(await read(), before)
  await close()
  console.log('All 60 service forecasts fit a narrow phone and leave the city unchanged')
}

try {
  await eastside()
  await allBallots()
  for (const [width, height] of [[1366, 768], [390, 844]]) {
    const built = await opening(width, height)
    await otherRequests(width, height)
    await riverside(width, height)
    await settlement(width, height, built)
    console.log(width, 'Hearing directory, locked Beaches preview, Brooklyn grant, Riverside build and stadium funding passed')
  }
} finally {
  await browser.close()
}
