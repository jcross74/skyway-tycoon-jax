// Run against the built game. Hold a live track preview across game-day rollover.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import performances from '../scripts/voice/performances.json' with { type: 'json' }
import { checkGoals, metrics, newGame, proposals, survey } from '../src/game.js'
import { briefings, recordVisit } from '../src/mayor.js'
import { controlClock } from './clock.mjs'

// The drag test drives requestAnimationFrame manually. Media has its own clock.
const polling = { timeout: 9500, polling: 50 }
const posterFor = (id) => (Object.hasOwn(performances, id) ? `/mayor/${id}.webp` : '/mayor-briefing.webp')

async function checkPoster(dialog, id) {
  const still = dialog.locator('.mayorPortrait img')
  assert.equal(await still.getAttribute('src'), posterFor(id))
  await still.evaluate((image) => image.decode())
}

const advancing = (page, media, path, from = 0) =>
  page.waitForFunction(
    ({ media, path, from }) =>
      media.currentSrc === new URL(path, location.href).href &&
      !media.paused &&
      !media.seeking &&
      media.currentTime > from + 0.15 &&
      media.currentTime < media.duration - 0.2,
    { media, path, from },
    polling,
  )

async function startBriefing(dialog, format, ...ids) {
  const page = dialog.page()
  const quote = dialog.locator('.brief p[data-voice]')
  assert.equal(await quote.getAttribute('data-voice'), ids.join(' '))
  assert.equal(await quote.textContent(), `“${ids.map((id) => briefings[id]).join(' ')}”`)
  const media = await dialog
    .locator(format === 'mp4' ? '.mayorPortrait video' : '.mayorPortrait audio')
    .elementHandle()
  // Chrome may block audible autoplay when loading a pending visit directly.
  await page.waitForFunction(
    (m) => !m.paused || document.querySelector('#dialog .portraitControl.play'),
    media,
    polling,
  )
  const play = dialog.locator('.portraitControl.play')
  if (await play.isVisible()) {
    assert.equal(await play.getAttribute('aria-label'), 'Play with sound')
    assert.equal(await quote.locator('.pending').count(), 0, 'Blocked playback hid the dialogue')
    await play.click()
  }
  await advancing(page, media, `/mayor/${ids[0]}.${format}`)
  assert.ok(await media.evaluate((m) => !m.muted && m.volume > 0))
  return media
}

const finish = (media) =>
  media.evaluate((m) => {
    m.currentTime = m.duration - 0.2
  })
const revealed = (dialog) =>
  dialog.locator('.spokenLine > span:not(.pending)')
    .evaluateAll((words) => words.map((w) => w.textContent).join(' '))
const seek = (media, seconds) =>
  media.evaluate((m, position) => new Promise((resolve) => {
    m.addEventListener('seeked', () => resolve(), { once: true })
    m.currentTime = position
  }), seconds)

async function checkStopped(media) {
  assert.ok(await media.evaluate((m) => !m.isConnected && m.paused && !m.hasAttribute('src')))
  await media.dispose()
}

const source = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
source.searchParams.set('compat', '')
source.hash = 'build'
const s = survey(
  newGame(),
  'central',
  proposals.find((p) => p.id === 'stadium'),
  [],
  'elevated',
  () => false,
).next
s.elapsed = 71.8
s.day = 5
checkGoals(s)
assert.ok(metrics(s).riders < 7500 && metrics({ ...s, day: 6 }).riders >= 7500)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(9500)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const key = 'skyway.city.v1'
  await page.addInitScript(
    ({ s, key }) => {
      if (localStorage.getItem(key)) return
      localStorage.setItem(key, JSON.stringify(s))
      localStorage.setItem('skyway.settings', JSON.stringify({ briefed: true, reduce: true }))
    },
    { s, key },
  )
  await controlClock(page)
  const state = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
  const tick = (ms) => page.evaluate((ms) => window.tick(ms), ms)
  const ready = async () => {
    await page.locator('#boot').waitFor({ state: 'detached', timeout: 25000 })
    await tick(100)
  }
  const dialog = page.locator('#dialog[open][data-kind=visit]')
  const marker = async (id) => {
    const box = await page.locator('#markers [data-stop="' + id + '"] i').boundingBox()
    return [box.x + box.width / 2, box.y + box.height / 2]
  }
  await page.goto(source.href)
  await ready()
  await page.locator('[data-action="speed:1"]').click()
  await page.mouse.move(...(await marker('lavilla')))
  await page.mouse.down()
  await page.mouse.move(...(await marker('brooklyn')), { steps: 5 })
  assert.ok(await page.locator('#trackEstimate').isVisible())
  await tick(400)
  assert.equal((await state()).day, 6)
  assert.equal((await state()).visits.length, 1)
  assert.ok(await dialog.isHidden())
  await page.mouse.up()
  await tick(50)
  await dialog.waitFor()
  assert.equal(await dialog.locator('.mayorPortrait video').count(), 0)
  assert.equal(await dialog.locator('.mayorPortrait img').getAttribute('src'), '/mayor.webp')
  const audio = await startBriefing(dialog, 'm4a', 'brooklyn')
  assert.equal(await dialog.locator('.pending').count(), 0, 'Reduced motion should show the entire quote')
  assert.ok(await dialog.locator('.portraitText').isHidden())
  await dialog.locator('.portraitVoice').click()
  assert.ok(await audio.evaluate((a) => a.paused && a.muted))
  assert.ok(await dialog.locator('.portraitControl').isHidden())
  const position = await audio.evaluate((a) => a.currentTime)
  await dialog.locator('.portraitVoice').click()
  await advancing(page, audio, '/mayor/brooklyn.m4a', position)
  assert.ok(await dialog.locator('.portraitControl').isVisible())
  assert.equal(await dialog.locator('[data-action=visitPlan]').count(), 0)
  assert.match(await dialog.innerText(), /Return to my plan/)
  const clock = await page.locator('#serviceTime').innerText()
  await tick(3000)
  assert.equal(await page.locator('#serviceTime').innerText(), clock)
  await page.keyboard.press('Escape')
  assert.ok(await dialog.isHidden())
  await checkStopped(audio)
  assert.equal(await page.inputValue('#from'), 'lavilla')
  assert.equal(await page.inputValue('#to'), 'brooklyn')
  const saved = await state()
  assert.equal(saved.visits[0].pending, false)
  assert.equal(saved.edges.length, s.edges.length)
  await tick(2000)
  assert.notEqual(await page.locator('#serviceTime').innerText(), clock)
  await page.reload()
  await ready()
  assert.ok(await dialog.isHidden())

  // A reload before acknowledgement should restore the same proposal once.
  saved.visits[0].pending = true
  const second = await browser.newPage({ reducedMotion: 'no-preference' })
  second.on('pageerror', (error) => errors.push(error.message))
  await second.addInitScript(
    ({ key, saved }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(saved))
    },
    { key, saved },
  )
  const resumed = () => second.evaluate((key) => JSON.parse(localStorage.getItem(key)), key)
  await second.goto(source.href)
  const restored = second.locator('#dialog[open][data-kind=visit]')
  await restored.waitFor({ timeout: 25000 })
  await second.reload()
  await restored.waitFor({ timeout: 25000 })
  // Retain the video handle so we can check playback and cleanup on the same element.
  const video = await startBriefing(restored, 'mp4', 'brooklyn')
  const control = restored.locator('.portraitControl')
  await checkPoster(restored, 'brooklyn')
  const audioTracks = await video.evaluate((v) => {
    const stream = v.captureStream()
    const count = stream.getAudioTracks().length
    stream.getTracks().forEach((track) => track.stop())
    return count
  })
  assert.equal(audioTracks, 1)
  const speaker = restored.locator('.portraitVoice')
  await speaker.click()
  assert.ok(await video.evaluate((v) => v.muted && !v.paused))
  await restored.locator('.portraitText').waitFor({ state: 'hidden' })
  assert.equal(await revealed(restored), `“${briefings.brooklyn}”`)
  assert.equal(await second.evaluate(() => JSON.parse(localStorage.getItem('skyway.settings')).voice), false)
  await speaker.click()
  assert.ok(await video.evaluate((v) => !v.muted))
  await control.click()
  const held = await video.evaluate((v) => v.currentTime)
  assert.ok(held > 0 && (await video.evaluate((v) => v.paused)))
  await second.waitForTimeout(250)
  assert.equal(await video.evaluate((v) => v.currentTime), held)

  // Hold at the breath between the two sentences, then scrub backwards.
  const plan = restored.locator('[data-action=visitPlan]')
  const before = await plan.boundingBox()
  await seek(video, 5.3)
  assert.equal(await revealed(restored), '“Brooklyn residents head downtown as workers travel to the riverfront.')
  await seek(video, 1.7)
  assert.equal(await revealed(restored), '“Brooklyn residents')
  assert.deepEqual(await plan.boundingBox(), before)
  await control.click()
  await advancing(second, video, '/mayor/brooklyn.mp4', 2.2)
  assert.ok((await revealed(restored)).startsWith('“Brooklyn residents head downtown'))
  await restored.getByRole('button', { name: 'Show full text' }).click()
  assert.equal(await revealed(restored), `“${briefings.brooklyn}”`)
  assert.ok(await video.evaluate((v) => !v.paused), 'Reading ahead stopped narration')
  assert.deepEqual(await plan.boundingBox(), before)

  await finish(video)
  await restored.locator('.portraitControl.replay').waitFor({ timeout: 9500 })
  // The replay control must leave the final pose on screen after any fade.
  await video.evaluate((v) => Promise.all(v.getAnimations().map((animation) => animation.finished)))
  assert.ok(await video.evaluate((v) => v.ended && getComputedStyle(v).opacity === '1'))
  await control.click()
  await advancing(second, video, '/mayor/brooklyn.mp4')
  assert.ok(await restored.locator('.portraitText').isVisible(), 'Replay should restart the word reveal')
  await restored.locator('[data-action=visitPlan]').click()
  await checkStopped(video)
  assert.equal(await second.inputValue('#to'), 'brooklyn')
  assert.equal((await resumed()).cash, saved.cash)
  assert.equal((await resumed()).visits[0].pending, false)
  await second.reload()
  await second.locator('#boot').waitFor({ state: 'detached' })
  assert.ok(await restored.isHidden())

  // Winning and crossing the next ridership threshold on the same turn gives
  // one briefing. It must play both lines and replay from the first.
  const won = { ...saved, status: 'won', step: 4, visits: [] }
  recordVisit(won, 15000, 11000, 0, () => false)
  const followUp = won.visits.at(-1)
  assert.equal(followUp.story, 'southeast')
  // While both lines still share a stock poster, use the approved Brooklyn
  // take for the second line so a missed poster change remains detectable.
  if (posterFor(followUp.story) === posterFor('victory')) followUp.story = 'brooklyn'
  // Seed after the outgoing city's pagehide autosave has run.
  const seedWin = await second.addInitScript(
    ({ key, won }) => localStorage.setItem(key, JSON.stringify(won)),
    { key, won },
  )
  await second.reload()
  await seedWin.dispose()
  const end = second.locator('#dialog[open][data-kind=end]')
  await end.waitFor({ timeout: 25000 })
  const victory = await startBriefing(end, 'mp4', 'victory', followUp.story)
  await checkPoster(end, 'victory')
  const place = second.locator('#briefingPlace')
  assert.ok(await place.isHidden(), 'The next project appeared during the victory speech')
  await finish(victory)
  await advancing(second, victory, `/mayor/${followUp.story}.mp4`)
  await checkPoster(end, followUp.story)
  assert.ok((await revealed(end)).startsWith('“' + briefings.victory))
  assert.ok(await end.locator('.portraitText').isVisible())
  await seek(victory, 5)
  await place.waitFor()
  assert.equal(await place.getAttribute('data-place'), followUp.story === 'southeast' ? 'unf' : 'brooklyn')
  await finish(victory)
  await end.locator('.portraitControl.replay').click()
  await advancing(second, victory, '/mayor/victory.mp4')
  await checkPoster(end, 'victory')
  assert.ok(await place.isHidden())
  // A decoder failure should continue at the same word in the audio track.
  // The following line gets its own chance to play with animation.
  await victory.evaluate((m) => { m.currentTime = 2 })
  await advancing(second, victory, '/mayor/victory.mp4', 2)
  const fallbackAt = await victory.evaluate((m) => {
    const position = m.currentTime
    m.dispatchEvent(new Event('error'))
    return m.currentTime - position
  })
  assert.ok(Math.abs(fallbackAt) < 0.1)
  await advancing(second, victory, '/mayor/victory.m4a', 2)
  assert.ok((await revealed(end)).startsWith('“You connected all six neighborhoods,'))
  assert.ok(await end.locator('.portraitText').isVisible())
  await end.locator('.portraitText').click()
  await finish(victory)
  await advancing(second, victory, `/mayor/${followUp.story}.mp4`)
  await checkPoster(end, followUp.story)
  assert.equal(await revealed(end), `“${briefings.victory} ${briefings[followUp.story]}”`)
  await end.locator('[data-action=continue]').click()
  await checkStopped(victory)
  assert.equal((await resumed()).visits.at(-1).pending, false)
  assert.deepEqual(errors, [])
  console.log(
    'Day change during drag, reduced motion audio, mayor playback, replay, planning and victory passed',
  )
} finally {
  await browser.close()
}
