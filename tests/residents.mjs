// Use real Chrome audio decoding and a click in the directory so the browser
// has a user gesture before it tries to play a resident's first line.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { advanceDay, newGame, proposals, survey } from '../src/game.js'
import { requestFor, signPledge } from '../src/council.js'

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const cityKey = 'skyway.city.v1'

async function openHearing(width, height, city, test) {
  const touch = width < 720
  const page = await browser.newPage({
    viewport: { width, height }, isMobile: touch, hasTouch: touch,
    reducedMotion: touch ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(15000)
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  if (touch) url.searchParams.set('compat', '')
  url.hash = 'hearings'
  await page.addInitScript(({ city, key, reduce }) => {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, JSON.stringify(city))
    localStorage.setItem('skyway.settings', JSON.stringify({ briefed: true, reduce }))
  }, { city, key: cityKey, reduce: touch })
  const dialog = page.locator('#dialog[open][data-kind=council]')
  const press = locator => touch ? locator.tap() : locator.click()
  async function open() {
    await page.locator('#boot').waitFor({ state: 'detached', timeout: 40000 })
    await press(page.locator('#panel [data-action="council:brooklyn"]'))
    await dialog.waitFor()
    assert.equal(await dialog.locator('.residentMute').count(), 1)
    assert.equal(await dialog.locator('.residentMute svg:visible').count(), 1, 'Show one volume icon')
    for (const resident of await dialog.locator('.resident').all())
      assert.equal(await resident.locator('.speakerBadge svg:visible').count(), 1, 'Show one playback icon per portrait')
    assert.ok(await dialog.locator('.body').evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  }
  async function shot(name) {
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/residents-${name}-${width}.png` })
  }
  async function speaking(line, from = 0) {
    const audio = dialog.locator('audio,video')
    const extension = !touch && line.endsWith('-hearing') ? '.mp4' : '.m4a'
    assert.equal(await audio.count(), 1)
    const media = await audio.elementHandle()
    await page.waitForFunction(({ media, source, from }) =>
      media.currentSrc.endsWith(source) && !media.paused && !media.seeking && !media.muted &&
      media.volume > 0 && media.currentTime > from + 0.1,
    { media, source: '/residents/brooklyn-' + line + extension, from })
    return media
  }
  try {
    await page.goto(url.href)
    await open()
    await test({ page, dialog, open, press, speaking, shot, reduce: touch })
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), cityKey)
    assert.deepEqual(saved, JSON.parse(JSON.stringify(city)), 'Listening must leave the city unchanged')
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

// The two opening statements share a single sound and picture clock.
// Reduce Motion uses the soundtrack with the matching opening frame.
async function performanceCheck(resident, reduce) {
  const animation = await resident.evaluate(async el => {
    const media = document.querySelector('#dialog audio, #dialog video')
    const words = new Set()
    const deadline = performance.now() + 15000
    while (!media.ended && performance.now() < deadline) {
      const word = el.querySelector('q span.wordNow')
      if (word) words.add(word.textContent)
      await new Promise(requestAnimationFrame)
    }
    return {
      ended: media.ended, words: words.size, frames: media.getVideoPlaybackQuality?.().totalVideoFrames,
      moving: !!el.querySelector('canvas,video'), width: media.videoWidth,
    }
  })
  assert.ok(animation.ended, 'Speech did not finish')
  assert.equal(animation.moving, !reduce)
  if (reduce) assert.equal(animation.words, 0)
  else {
    assert.equal(animation.width, 834)
    assert.ok(animation.frames > 10, 'The approved performance did not play')
    assert.ok(animation.words > 1, 'The caption highlight did not advance')
  }
}

async function ballot({ page, dialog, open, press, speaking, shot, reduce }) {
  const residents = dialog.locator('.resident')
  const first = residents.first()
  const play = first.locator('.residentPlay')
  const mute = dialog.locator('.residentMute')
  const dismiss = dialog.locator('[data-action=dismiss]').first()
  const voice = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.settings')).residentVoice)
  const audio = await speaking('shifts-hearing')
  assert.equal(await residents.count(), 2)
  for (const [i, choice] of ['shifts', 'yard'].entries()) {
    const resident = residents.nth(i)
    const portrait = resident.locator('img.residentPortrait')
    assert.ok(await portrait.isVisible())
    assert.equal(await portrait.getAttribute('src'), '/residents/brooklyn-' + choice + '.webp')
    await portrait.evaluate(el => el.decode())
    assert.ok(await resident.locator('.residentPlay').isVisible())
    assert.equal(await resident.locator('q').innerText(), requestFor('brooklyn', choice).quote)
  }
  if (!reduce) await first.locator('q span.wordNow').first().waitFor()
  await shot('speaking')
  await press(play)
  assert.ok(await audio.evaluate(a => a.paused && !a.ended))
  assert.equal(await play.locator('.speakerBadge svg:visible').count(), 1, 'Missing resume icon')
  const position = await audio.evaluate(a => a.currentTime)
  await press(play)
  await speaking('shifts-hearing', position)
  await performanceCheck(first, reduce)
  await first.locator('.residentPlay[data-state=replay]').waitFor()
  assert.equal(await play.locator('.speakerBadge svg:visible').count(), 1, 'Missing replay icon')
  await press(play)
  const replay = await speaking('shifts-hearing')
  await press(residents.last().locator('.residentPlay'))
  await speaking('yard-hearing')
  assert.equal(await first.locator('.petition').getAttribute('aria-pressed'), 'true',
    'Listening to the other speaker must leave the request selected')
  await press(play)
  await speaking('shifts-hearing')
  await press(dialog.locator('[data-action="choose:yard"]'))
  const yard = await speaking('yard-hearing')
  assert.equal(await residents.last().locator('.petition').getAttribute('aria-pressed'), 'true')
  assert.ok(await replay.evaluate((a, current) => a === current || a.paused, yard), 'The two voices overlap')
  if (!reduce) await residents.last().locator('q span.wordNow').first().waitFor()
  await shot('switched')
  await press(dismiss)
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(await yard.evaluate(a => a.paused), 'Speech continued outside the hearing')

  await open()
  const active = await speaking('shifts-hearing')
  await press(mute)
  assert.equal(await voice(), false)
  assert.ok(await active.evaluate(a => a.paused || a.muted))
  await page.reload()
  await open()
  assert.equal(await voice(), false)
  assert.ok(await dialog.locator('audio,video').evaluateAll(nodes => nodes.every(a => a.paused || a.muted)))
  assert.equal(await first.locator('q').innerText(), requestFor('brooklyn', 'shifts').quote)
  await press(mute)
  assert.equal(await voice(), true)
  await speaking('shifts-hearing')
}

function settledCity(partial) {
  const stop = proposals.find(p => p.id === 'brooklyn')
  const city = survey(newGame(), 'lavilla', stop, [], 'elevated', () => false).next
  assert.ok(signPledge(city, 'brooklyn', 'shifts'))
  for (let i = 0; i < 7; i++) {
    city.fare = partial && i === 0 ? 2 : 1.75
    advanceDay(city)
  }
  assert.equal(city.hearings.brooklyn.award, partial ? 720000 : 900000)
  city.hearings.brooklyn.pending = false
  return city
}

try {
  for (const [width, height] of [[1366, 768], [390, 844]]) {
    await openHearing(width, height, newGame(), ballot)
    const partial = width < 720
    await openHearing(width, height, settledCity(partial), async ({ dialog, speaking, shot }) => {
      const line = partial ? 'missed' : 'reply'
      await speaking('shifts-' + line)
      assert.equal(await dialog.locator('.resident').count(), 1)
      assert.equal(await dialog.locator('.resident q').innerText(), requestFor('brooklyn', 'shifts')[line])
      assert.match(await dialog.locator('.award').innerText(), partial ? /720K/ : /900K/)
      if (!partial) await dialog.locator('.residentPlay canvas').waitFor()
      assert.equal(await dialog.locator('video').count(), 0, 'Decision should play the outcome, never the original testimony')
      await shot(line)
    })
    console.log(width, 'Resident speech, captions, playback controls, mute preference and decision passed')
  }
} finally {
  await browser.close()
}
