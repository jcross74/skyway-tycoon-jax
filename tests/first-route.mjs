// Exercise the controls lesson from a fresh save in both renderers.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')

async function firstRoute(touch, skip = false) {
  const viewport = touch ? { width: 390, height: 844 } : { width: 1366, height: 768 }
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(12000)
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const clock = () => page.locator('#serviceTime').textContent()
  const choose = (action, scope = '#dialog') => {
    const button = page.locator(`${scope} button[data-action="${action}"]:visible`).first()
    return touch ? button.tap() : button.click()
  }
  const dialog = kind => page.locator(`#dialog[open][data-kind="${kind}"]`).waitFor()
  const guide = page.locator('#firstRoute')
  const cue = async pattern => {
    await guide.waitFor()
    assert.match(await guide.innerText(), pattern)
  }
  async function lesson() {
    await choose('lesson')
    await dialog('lesson')
    await page.locator('#dialog video').waitFor()
  }
  async function replay() {
    const before = await saved()
    await dialog('help')
    await lesson()
    await choose('dismiss')
    await dialog('help')
    await choose('dismiss')
    assert.deepEqual(await saved(), before, 'Replaying the lesson must not create or change a city')
  }

  try {
    const launch = new URL(url)
    if (touch) launch.searchParams.set('compat', '')
    await page.goto(launch.href)
    await page.waitForSelector('#boot', { state: 'detached', timeout: 35000 })
    if (!skip) {
      await choose('help', '#titleScreen')
      await replay()
      assert.equal(await saved(), null)
    }
    await choose('launch', '#titleScreen')
    await dialog('brief')
    const initial = await saved()
    const openingTime = await clock()
    assert.equal(initial.cash, 25_000_000)
    assert.equal(initial.stops.length, 8)
    await lesson()
    assert.ok(await page.locator('#dialog [data-action=practice]').isVisible(), 'Try it must be available immediately')
    if (!skip) {
      await page.waitForFunction(() => {
        const video = document.querySelector('#dialog video')
        return video?.videoWidth > 0 && video.currentTime > .2
      })
      await page.click('[data-film=toggle]')
      assert.ok(await page.locator('.lesson video').evaluate(v => v.paused))
      await page.click('[data-film=next]')
      assert.match(await page.innerText('.filmCue'), /Find your way/i)
      await page.click('[data-film=prev]')
      assert.match(await page.innerText('.filmCue'), /Your goal/i)
    }
    assert.deepEqual(await saved(), initial)
    await choose('practice')
    await page.locator('#dialog').waitFor({ state: 'hidden' })
    await cue(/build/i)
    if (skip) {
      await choose('endPractice', '#firstRoute')
      await guide.waitFor({ state: 'hidden' })
      await choose('build', '#tools')
      await page.locator('#from').waitFor()
      await choose('inspect', '#tools')
      await page.locator('#panel').waitFor({ state: 'hidden' })
      assert.deepEqual(await saved(), initial)
    } else {
      await choose('build', '#tools')
      await cue(/lavilla/i)
      await page.selectOption('#from', 'lavilla')
      await cue(/brooklyn/i)
      await page.selectOption('#to', 'brooklyn')
      await cue(/build|confirm|price/i)
      if (touch) {
        await page.waitForTimeout(1600)
        const hint = await guide.boundingBox()
        const panel = await page.locator('#panel').boundingBox()
        for (const stop of ['lavilla', 'brooklyn']) {
          const pin = await page.locator(`#markers [data-stop="${stop}"] i`).boundingBox()
          assert.ok(pin.y >= hint.y + hint.height && pin.y + pin.height <= panel.y,
            stop + ' must fit between the guide and the price panel')
        }
      }
      const confirm = page.locator('#panel [data-action=confirm]')
      const quote = await confirm.innerText()
      assert.match(quote, /Build for \$3\.45M/)
      await choose('menu', 'header')
      await choose('help')
      await replay()
      await dialog('menu')
      await choose('dismiss')
      assert.equal(await page.inputValue('#from'), 'lavilla')
      assert.equal(await page.inputValue('#to'), 'brooklyn')
      assert.equal(await confirm.innerText(), quote)
      assert.deepEqual(await saved(), initial, 'Practicing and reviewing a draft must be free')
      assert.equal(await clock(), openingTime)
      await choose('confirm', '#panel')
      const built = await saved()
      const edge = built.edges.at(-1)
      assert.deepEqual([edge.a, edge.b], ['lavilla', 'brooklyn'])
      assert.equal(built.stops.length, initial.stops.length + 1)
      assert.equal(built.cash, initial.cash - edge.price)
      assert.equal(built.elapsed, initial.elapsed)
      await cue(/play|service|ride/i)
      if (touch) await choose('ride:brooklyn', '#panel')
      else await choose('speed:1', 'header')
      await guide.waitFor({ state: 'hidden' })
      await page.waitForFunction(time => document.querySelector('#serviceTime').textContent !== time, openingTime)
      await choose('menu', 'header')
      const after = await saved()
      await page.route('**/first-route.mp4', route => route.abort())
      await page.goto(launch.href + '#how-to-play')
      await dialog('lesson')
      await page.locator('.lesson video').waitFor({state:'hidden'})
      await page.click('[data-film=next]')
      assert.match(await page.innerText('.filmCue'), /Find your way/i)
      assert.equal(await page.locator('#dialog [data-action=practice]').count(), 0)
      assert.deepEqual(await saved(), after)
    }
    assert.deepEqual(errors, [])
    console.log(viewport.width, skip ? 'Leaving practice passed' : 'First route, lesson replay and service passed')
  } finally {
    await page.close()
  }
}

try {
  await firstRoute(false)
  await firstRoute(true)
  await firstRoute(true, true)
} finally {
  await browser.close()
}
