// Try the transfer alternative and a second neighborhood with existing saves.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { advanceDay, get, newGame, proposals, survey, trainCost } from '../src/game.js'
import { downtown, south, signPledge } from '../src/council.js'
import { regionalCampaign } from './regional-campaign.mjs'

const browser = await chromium.launch({ channel: 'chrome' })
async function scenario(city, view, width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 780 }, reducedMotion: 'reduce' })
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  url.search = '?compat'
  url.hash = view
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(14000)
  await page.addInitScript(s => localStorage.setItem('skyway.city.v1', JSON.stringify(s)), city)
  await page.goto(url.href)
  await page.waitForSelector('#boot', { state: 'detached' })
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const dialog = page.locator('#dialog[open][data-kind=council]')
  const press = (id, scope = '#dialog') => page.locator(scope + ' [data-action="' + id + '"]').first().click()
  const snap = async name => {
    if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/council-' + name + '.png' })
    assert.ok(await dialog.locator('.body').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  }
  return { dialog, press, saved, snap, close: async () => { assert.deepEqual(errors, []); await page.close() } }
}
try {
  {
    const { press, dialog, saved, snap, close } = await scenario(newGame(), 'city')
    await press('goals', 'header')
    await press('council:' + downtown, '#panel')
    assert.match(await dialog.innerText(), /94 of 120/)
    await press('choose:frequency')
    assert.match(await dialog.innerText(), /5.1 min apart/)
    assert.match(await dialog.innerText(), /4.3 min/)
    await snap('rosa')
    await press('pledge')
    await press('confirm', '#panel')
    const baseline = await saved()
    await press('council:' + downtown, '#panel')
    await press('councilGo:trains')
    await press('buy', '#panel')
    assert.equal((await saved()).cash, baseline.cash - trainCost)
    await press('council:' + downtown, '#panel')
    assert.match(await dialog.innerText(), /Meets target/)
    await press('councilGo:play')
    await press('speed:0', 'header')
    assert.equal((await saved()).hearings[downtown].choice, 'frequency')
    await close()
  }
  {
    const { checkpoints } = regionalCampaign()
    const old = checkpoints.airport
    assert.ok(get(old, south))
    delete old.hearings
    const { press, dialog, saved, snap, close } = await scenario(old, 'fscj-south', 360)
    assert.match(await dialog.innerText(), /5:21 PM/)
    assert.match(await dialog.innerText(), /6 min walk · 6:25 bus/)
    await snap('south')
    await press('pledge')
    assert.equal((await saved()).hearings[south].start, old.day)
    await press('councilGo:station')
    await press('upgrade', '#panel')
    await press('council:' + south, '#panel')
    assert.match(await dialog.innerText(), /3 min walk · 5:25 bus/)
    assert.match(await dialog.innerText(), /Meets target/)
    await close()
  }
  for (const upgrade of [true, false]) {
    const city = survey(newGame(), 'rosa', proposals.find(p => p.id === downtown), [], 'elevated', () => false).next
    signPledge(city, downtown, 'access')
    city.trains = 4
    for (let i = 0; i < 7; i++) {
      if (i === 1 && upgrade) {
        city.trains = 6
        get(city, downtown).upgraded = true
      }
      advanceDay(city)
    }
    city.visits = [{ pending: true, riders: 7500, grant: 0, story: 'arlington' }]
    const { press, dialog, saved, snap, close } = await scenario(city, 'city', 390)
    await press('dismiss')
    assert.match(await dialog.innerText(), upgrade ? /\$960K paid/ : /No grant awarded/)
    await snap(upgrade ? 'partial' : 'declined')
    await press('dismiss')
    assert.equal((await saved()).hearings[downtown].pending, false)
    assert.equal((await saved()).cash, city.cash)
    await close()
  }
  console.log('Rosa Parks, legacy South Campus, concurrent notices, partial award and no award passed')
} finally {
  await browser.close()
}
