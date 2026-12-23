import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { extensions, itineraries, levels, routeAward } from '../src/metro.js'
import { regionalCampaign } from './regional-campaign.mjs'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
const { checkpoints } = regionalCampaign()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  for (const compat of [false, true]) {
    url.search = compat ? '?compat' : ''
    for (const [route, { tier }] of Object.entries(extensions)) {
      const snapshot = checkpoints[route]
      const page = await browser.newPage({ viewport: { width: 1300, height: 826 }, hasTouch: true })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      await page.addInitScript((state) => {
        if (!localStorage.getItem('skyway.city.v1'))
          localStorage.setItem('skyway.city.v1', JSON.stringify(state))
        localStorage.setItem('skyway.settings', JSON.stringify({ sound: false, reduce: true }))
      }, snapshot)
      url.hash = 'metro/' + route
      const action = (name, scope = '#panel') =>
        page.locator(scope + ' [data-action="' + name + '"]:visible').first()
      const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
      const ready = async () => {
        await page.waitForSelector('#boot', { state: 'detached', timeout: 40000 })
        assert.equal(await page.locator('body.compat').count(), Number(compat))
        assert.equal(await page.inputValue('#corridor'), route)
      }
      await page.goto(url.href)
      await ready()
      assert.ok((await page.innerText('#panel')).toLowerCase().includes('tier ' + tier))
      assert.ok(await page.locator('#panel .locked[data-action="metroplan:' + route + '"]').count())
      await action('landmark:' + route).tap()
      assert.equal(await page.inputValue('#sight'), route)
      await page.locator('#extensionMap').tap()
      assert.equal(await page.inputValue('#corridor'), route)
      assert.deepEqual(await state(), snapshot)
      await action('speed:3', 'header').tap()
      await page.waitForFunction(
        (n) => JSON.parse(localStorage.getItem('skyway.city.v1')).metroLevel === n,
        tier,
      )
      await action('speed:0', 'header').tap()
      const after = await state()
      assert.equal(after.grants - snapshot.grants, levels[tier].grant)
      assert.equal(await page.locator('#panel .routeStop.locked').count(), 0)
      const line = itineraries[route]
      let built
      for (const [index, id] of line.entries()) {
        if (snapshot.stops.some((p) => p.id === id)) continue
        await action('metroplan:' + id).tap()
        assert.equal(await page.inputValue('#from'), line[index - 1])
        assert.equal(await page.inputValue('#to'), id)
        const confirm = action('confirm')
        assert.ok((await confirm.isVisible()) && (await confirm.isEnabled()), await page.innerText('#panel'))
        const previous = (await state()).grants
        await confirm.tap()
        built = await state()
        assert.equal(built.stops.at(-1).id, id)
        if (id === 'penman') assert.ok(built.edges.at(-1).water > 0)
        if (id === line.at(-1)) assert.equal(built.grants - previous, routeAward)
      }
      assert.ok(built.completedMetro.includes(route))
      assert.ok(built.cash >= 0)
      await page.reload()
      await ready()
      assert.deepEqual(await state(), built)
      assert.match(await page.innerText('#panel'), /Grant earned/i)
      await page.setViewportSize({ width: 390, height: 844 })
      // The browser updates innerWidth before it dispatches the canvas resize.
      await page.waitForFunction(() => document.querySelector('#ink').width === 390)
      for (const id of [route, line.at(-1)]) {
        const button = page.locator('#markers [data-stop="' + id + '"]')
        const bounds = await button.boundingBox()
        const panel = await page.locator('#panel').boundingBox()
        assert.ok(
          bounds &&
            bounds.x >= 0 &&
            bounds.x + bounds.width <= 390 &&
            bounds.y > 88 &&
            bounds.y + bounds.height < panel.y,
          id + ' hidden',
        )
      }
      assert.deepEqual(errors, [])
      console.log(
        compat ? 'Compatible' : 'WebGL',
        route,
        'unlocked on day',
        after.day,
        'saved',
        built.stops.length,
        'stations, $' + built.cash,
      )
      await page.close()
    }
  }
} finally {
  await browser.close()
}
