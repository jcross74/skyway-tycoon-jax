// Run against Vite preview. Each scenario starts in a fresh Chrome profile.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { accessCost } from '../src/game.js'
import { letters } from '../src/letters.js'
import { briefings } from '../src/mayor.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')

async function firstDay(width, height, guided) {
  const touch = width < 720
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(12000)
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const choose = (scope, action) => {
    const control = page.locator(scope + ' button[data-action="' + action + '"]:visible')
    return touch ? control.tap() : control.click()
  }
  const text = async (selector) => {
    const node = page.locator(selector)
    await node.waitFor({ state: 'visible' })
    return (await node.innerText()).replace(/(\d)[,\u00a0\u202f](?=\d{3}\b)/g, '$1')
  }
  const checkBriefing = async (id) => {
    const quote = page.locator('#dialog[open] .brief p[data-voice]')
    assert.equal(await quote.getAttribute('data-voice'), id)
    assert.equal(await quote.textContent(), `“${briefings[id]}”`)
    const video = page.locator('#dialog[open] .mayorPortrait video')
    assert.equal(await video.getAttribute('src'), `/mayor/${id}.mp4`)
  }
  async function build(from, to, before) {
    assert.equal(await page.inputValue('#from'), from)
    assert.equal(await page.inputValue('#to'), to)
    assert.deepEqual(await save(), before, 'Reviewing a route must leave the saved city unchanged')
    await choose('#panel', 'confirm')
    const after = await save()
    const edge = after.edges.at(-1)
    assert.equal(edge.a, from)
    assert.equal(edge.b, to)
    assert.equal(after.stops.at(-1).id, to)
    assert.ok(edge.price > 0)
    assert.equal(after.cash, before.cash - edge.price)
    return after
  }

  try {
    const launch = new URL(url)
    if (touch) launch.searchParams.set('compat', '')
    await page.goto(launch.href)
    await page.waitForSelector('#boot', { state: 'detached', timeout: 35000 })
    await choose('#titleScreen', 'launch')
    const brief = await text('#dialog[data-kind="brief"]')
    assert.match(brief, /\b15000\b/)
    assert.match(brief, /\b7500\b/)
    await checkBriefing('brooklyn')
    assert.equal(await page.locator('#dialog .mayorPortrait img').getAttribute('src'), '/mayor/brooklyn.webp')
    assert.match(brief, /\+918 daily riders projected/)
    const start = await save()
    assert.equal(start.cash, 25_000_000)
    assert.equal(start.stops.length, 8)

    await choose('#dialog', guided ? 'tutorial' : 'explore')
    await page.locator('#dialog').waitFor({ state: 'hidden' })
    await page.locator('#tools').waitFor({ state: 'visible' })
    assert.ok(await page.locator('#titleScreen').isHidden())
    if (guided) {
      const quote = await text('#panel [data-action="confirm"]')
      assert.match(quote, /Build for \$3\.45M/)
      assert.match(await text('#panel .estimate'), /Cash after opening\s*\$21550000/)
      assert.match(await text('#panel .routeForecast'), /1715 more riders for \$8M/)
      await choose('#tools', 'money')
      assert.match(await text('#panel .draftLink'), /Back to Brooklyn route/)
      await choose('#panel', 'build')
      assert.equal(await text('#panel [data-action="confirm"]'), quote)
      await choose('#panel', 'letter:brooklyn')
      const request = await text('#panel .correspondence article p')
      await choose('#panel .correspondence', 'close')
      assert.equal(await text('#panel [data-action="confirm"]'), quote)
      const brooklyn = await build('lavilla', 'brooklyn', start)
      const result = await text('#panel .outcome')
      assert.match(result, /Brooklyn/i)
      assert.match(result, /\+\s*918\b/)
      await choose('header', 'letters')
      assert.equal(await page.locator('#panel .mailRow').count(), letters.length)
      assert.match(await text('#panel .mailList'), /1 of 6/i)
      await choose('#panel', 'letter:brooklyn')
      assert.equal(await text('#panel .correspondence article p:first-of-type'), request)
      const reply = await text('#panel .correspondence article p:last-of-type')
      assert.notEqual(reply, request)
      assert.ok(result.includes(reply), 'The outcome and saved letter should show the same reply')
      await choose('#panel .correspondence', 'letters')
      await choose('#panel .paneltitle', 'close')
      assert.equal(await text('#panel .outcome'), result)
      assert.deepEqual(await save(), brooklyn)
      await choose('#panel .outcome', 'suggest')
      const riverside = await build('brooklyn', 'fivepoints', brooklyn)
      assert.match(await text('#panel .outcome'), /Five Points/i)
      await choose('#panel .outcome', 'suggest')
      assert.deepEqual(await save(), riverside)
      await choose('#panel', 'upgrade')
      const upgraded = await save()
      assert.ok(upgraded.stops.find((stop) => stop.id === 'fivepoints').upgraded)
      assert.equal(upgraded.step, 1)
      assert.equal(upgraded.grants, 8_000_000)
      assert.equal(upgraded.cash, riverside.cash - accessCost + upgraded.grants)
      const goal = await text('#goal')
      assert.match(goal, /\b(?:3|three)\b/i)
      assert.match(goal, /neighborhoods/i)
      assert.match(await text('#panel .outcome'), /\$8M grant earned/)
      assert.ok(await page.locator('#toast').isHidden())
      const visit = await text('#dialog[data-kind="visit"]')
      assert.match(visit, /7500 daily riders/)
      assert.match(visit, /\$8M in grants/)
      await checkBriefing('avondale')
      assert.match(visit, /Five Points → Shoppes of Avondale/)
      assert.ok(upgraded.visits.at(-1).pending)
      await choose('#dialog', 'dismiss')
      const acknowledged = await save()
      upgraded.visits.at(-1).pending = false
      assert.deepEqual(acknowledged, upgraded)
      await choose('header', 'goals')
      assert.match(await text('#panel [data-action=suggest]'), /Avondale/)
      await choose('#panel', 'suggest')
      assert.equal(await page.inputValue('#from'), 'fivepoints')
      assert.equal(await page.inputValue('#to'), 'avondale')
      assert.deepEqual(await save(), upgraded)
    } else {
      assert.ok(await page.locator('#panel').isHidden())
      await page.locator('#ink').waitFor({ state: 'visible' })
      assert.deepEqual(await save(), start)
    }
    assert.deepEqual(errors, [])
    console.log(width, height, guided ? 'Guided first grant passed' : 'Independent start passed')
  } finally {
    await page.close()
  }
}

try {
  await firstDay(1366, 768, true)
  await firstDay(390, 844, true)
  await firstDay(390, 844, false)
} finally {
  await browser.close()
}
