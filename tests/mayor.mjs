import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
url.hash = 'mayor'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const control = (scope, action) => page.locator(`${scope} [data-action="${action}"]`)
  const dialog = (action) => control('#dialog[open]', action)
  const brief = page.locator('#dialog[open][data-kind=brief]')
  const route = async () => [await page.inputValue('#from'), await page.inputValue('#to')]
  const confirm = control('#panel', 'confirm')

  await page.goto(url.href)
  await brief.waitFor()
  const portrait = brief.getByRole('img', { name: 'Mayor Evelyn Brooks' })
  await portrait.waitFor()
  await portrait.evaluate((img) => img.decode())
  assert.match(await dialog('tutorial').innerText(), /LaVilla.*Brooklyn/)
  await dialog('tutorial').click()
  assert.deepEqual(await route(), ['lavilla', 'brooklyn'])
  const start = await saved()
  await confirm.click()
  const brooklyn = await saved()
  assert.equal(brooklyn.stops.at(-1).id, 'brooklyn')
  assert.equal(brooklyn.cash, start.cash - brooklyn.edges.at(-1).price)

  // Simulate an older installation with progress but no briefing preference.
  await control('header', 'menu').click()
  await dialog('title').click()
  const legacy = await page.addInitScript(() => {
    const settings = JSON.parse(localStorage.getItem('skyway.settings'))
    delete settings.briefed
    localStorage.setItem('skyway.settings', JSON.stringify(settings))
  })
  await page.reload()
  await legacy.dispose()
  await control('#titleScreen', 'load').click()
  await brief.waitFor()
  assert.match(await dialog('briefNext').innerText(), /Five Points/)
  await dialog('briefNext').click()
  assert.deepEqual(await route(), ['brooklyn', 'fivepoints'])
  assert.deepEqual(await saved(), brooklyn)

  // Dismissing advice must preserve the player's own plan, even if it differs.
  await page.selectOption('#to', 'arts')
  const quote = await confirm.innerText()
  await control('header', 'menu').click()
  await dialog('brief').click()
  await brief.waitFor()
  assert.match(await dialog('briefNext').innerText(), /Five Points/)
  await dialog('dismiss').click()
  await page.locator('#dialog[open][data-kind=menu]').waitFor()
  await dialog('dismiss').click()
  assert.deepEqual(await route(), ['brooklyn', 'arts'])
  assert.equal(await confirm.innerText(), quote)
  assert.deepEqual(await saved(), brooklyn)

  await control('header', 'menu').click()
  await dialog('title').click()
  await page.reload()
  await control('#titleScreen', 'load').click()
  assert.ok(await page.locator('#dialog').isHidden(), 'Continue repeated an acknowledged briefing')
  assert.deepEqual(errors, [])
  console.log('Mayor deep link, returning players, next route and plan preservation passed')
} finally {
  await browser.close()
}
