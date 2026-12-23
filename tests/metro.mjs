// Build from a fresh game using only the real controls, including service days.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
url.hash = 'metro/regency'
try {
  for (const compat of [true, false]) {
    url.search = compat ? '?compat' : ''
    const page = await browser.newPage({ viewport: { width: 1280, height: 820 }, hasTouch: true })
    const issues = []
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text())
    })
    const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
    const action = (key, scope = '#panel') =>
      page.locator(scope + ' [data-action="' + key + '"]:visible').first()
    const click = (key, scope) => action(key, scope).tap()
    const arrive = async () => {
      await page.waitForSelector('#boot', { state: 'detached', timeout: 30000 })
      assert.equal(await page.locator('body.compat').count(), Number(compat))
      assert.equal(await page.inputValue('#corridor'), 'regency')
    }
    const build = async (id, from, milestone) => {
      await click('metroplan:' + id)
      if (from) assert.equal(await page.inputValue('#from'), from)
      assert.equal(await page.inputValue('#to'), id)
      assert.ok(await action('confirm').isEnabled(), await page.innerText('#panel'))
      await click('confirm')
      if (milestone) {
        const dialog = '#dialog[open][data-kind=visit]'
        assert.ok((await page.innerText(dialog)).includes(milestone.toLocaleString('en-US')))
        assert.ok(Number((await page.innerText('#riders')).replaceAll(',', '')) >= milestone)
        await click('dismiss', dialog)
        assert.equal(await page.inputValue('#from'), id)
      }
      const s = await state()
      assert.equal(s.stops.at(-1).id, id)
      assert.ok(s.cash >= 0)
      return s
    }
    const earn = async (level) => {
      await click('speed:3', 'header')
      await page.waitForFunction(
        (l) => JSON.parse(localStorage.getItem('skyway.city.v1')).metroLevel >= l,
        level,
        { polling: 250, timeout: 180000 },
      )
      await click('speed:0', 'header')
      const s = await state()
      console.log(
        compat ? 'Compatible' : 'WebGL',
        'level',
        level,
        'day',
        s.day,
        'best',
        s.bestDay,
        'gross fares',
        s.fareCents / 100,
      )
      assert.equal(s.metroLevel, level)
    }
    page.setDefaultTimeout(12000)
    await page.goto(url.href)
    await arrive()
    await click('speed:0', 'header')
    await click('metroplan:regency')
    assert.equal((await state()).metroLevel, 0)
    assert.equal(await page.inputValue('#corridor'), 'regency')
    await build('arena', 'central')
    await build('stadium', 'arena', 7_500)
    await build('mathews', 'stadium')
    await click('metro:regency')
    await earn(1)
    await click('trains', '#tools')
    for (let i = 0; i < 3; i++) await click('buy')
    await click('stations', '#tools')
    await click('metro')
    const crossing = await build('university', 'mathews', 11_000)
    assert.ok(crossing.edges.at(-1).water > 0)
    await build('cesery', 'university')
    await build('arlingtonrd', 'cesery')
    await earn(2)
    await build('townsend', 'arlingtonrd')
    const regency = await build('regency', 'townsend')
    assert.deepEqual(regency.completedMetro, ['regency'])
    await page.reload()
    await arrive()
    assert.deepEqual(await state(), regency)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.selectOption('#corridor', 'campuses')
    assert.equal(await page.locator('#panel .routeStop').count(), 9)
    await build('uf-lavilla')
    await click('metro:campuses')
    await build('fscj-downtown')
    await click('metro:campuses')
    await build('ju')
    const saved = await state()
    await click('lighting', 'header')
    assert.match(await page.textContent('#date'), /preview/)
    await click('lighting', 'header')
    assert.deepEqual(await state(), saved)
    assert.deepEqual(issues, [])
    await page.close()
    console.log(
      compat ? 'Compatible' : 'WebGL',
      'Regency, campus construction, mobile controls and preview passed',
    )
  }
} finally {
  await browser.close()
}
