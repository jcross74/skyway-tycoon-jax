// GAME_URL may point to either Vite or a production preview. Each run uses
// its own Chrome profile, city storage and WebGL canvas.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { newGame } from '../src/game.js'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash = 'acosta'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })

async function checkRide(touch) {
  const viewport = touch ? { width: 1024, height: 768 } : { width: 1366, height: 768 }
  const page = await browser.newPage({
    viewport,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: touch ? 'reduce' : 'no-preference',
  })
  const errors = []
  const sky = []
  page.on('response', (response) => {
    const { pathname } = new URL(response.url())
    if (pathname === '/acosta-sky.hdr' || pathname === '/acosta-clouds.webp') {
      sky.push([pathname, response.ok()])
    }
  })
  page.setDefaultTimeout(45000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /THREE\.WebGLProgram|GL_INVALID_OPERATION/.test(msg.text()))
      errors.push(msg.text())
  })
  const city = touch ? JSON.stringify({ ...newGame(), day: 3, elapsed: 12, cash: 18450000 }) : null
  if (city) await page.addInitScript((value) => localStorage.setItem('skyway.city.v1', value), city)
  const saved = () => page.evaluate(() => localStorage.getItem('skyway.city.v1'))
  const dialog = page.locator('#crossing[open]')
  const track = dialog.getByRole('slider')
  const press = (locator) => (touch ? locator.tap() : locator.click())
  const action = (key) => press(dialog.locator('[data-ride="' + key + '"]'))
  const playback = (label) => dialog.locator('[data-ride="play"][aria-label="' + label + '"]').waitFor()
  const place = (label) => dialog.locator('.crossingStop').getByText(label, { exact: true }).waitFor()
  const selected = () => dialog.locator('[aria-pressed=true]').getAttribute('data-ride')
  const moving = () =>
    page.waitForFunction(() => {
      const t = document.querySelector('#crossing input[type=range]')?.valueAsNumber
      return t > 0.1 && t < 5
    })

  try {
    await page.goto(url.href, { waitUntil: 'domcontentloaded' })
    await page.locator('#boot').waitFor({ state: 'detached' })
    assert.equal(await page.locator('body.compat').count(), 0, 'The ride needs WebGL 2')
    await track.waitFor()
    const expected = [['/acosta-sky.hdr', true]]
    if (!touch) expected.unshift(['/acosta-clouds.webp', true])
    assert.deepEqual(sky.sort(), expected, 'Only desktop needs the separate high-resolution sky')
    await place('San Marco')
    assert.equal(await selected(), 'film')
    if (touch) {
      await playback('Play')
      assert.equal(Number(await track.inputValue()), 0, 'Reduced motion should begin paused')
      await action('play')
    }
    await playback('Pause')
    await moving()
    await action('play')
    await playback('Play')
    const paused = await track.inputValue()
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await action('cab')
    assert.equal(await selected(), 'cab')
    assert.equal(await track.inputValue(), paused, 'Changing cameras should preserve pause')

    await track.fill('28')
    await place('Acosta Bridge')
    for (const mode of ['follow', 'film']) {
      await action(mode)
      assert.equal(await selected(), mode)
      assert.equal(Number(await track.inputValue()), 28)
    }
    if (touch) await action('landmarks')
    else await page.keyboard.press('4')
    assert.equal(await selected(), 'landmarks')
    assert.equal(Number(await track.inputValue()), 28)
    await place('Cowford Chophouse')
    await track.fill('44')
    await place('100 West Bay')
    await track.fill('56')
    await place('Jacksonville Center for the Performing Arts')
    assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await action('film')
    assert.equal(Number(await track.inputValue()), 56)
    await place('Northbank')
    await track.fill('70')
    await place('Northbank')
    const end = Number(await track.getAttribute('max'))
    // Exercise both normal arrival and manually seeking to the final frame.
    if (touch) await track.fill(String(end))
    else {
      await track.fill((end - 0.4).toFixed(1))
      await action('play')
    }
    await playback('Replay ride')
    await place('Central Station')
    assert.ok(Math.abs(Number(await track.inputValue()) - end) < 0.001)
    assert.equal(await saved(), city)
    await action('play')
    await playback('Pause')
    await moving()
    await place('San Marco')
    if (touch) await press(dialog.getByRole('button', { name: 'Exit ride' }))
    else await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'detached' })
    await page.locator('#titleScreen [data-action=acosta]').waitFor()
    assert.equal(new URL(page.url()).hash, '')
    assert.equal(await saved(), city, 'A ride cannot create or overwrite a city')
    assert.deepEqual(errors, [])
    console.log(viewport.width, 'Acosta ride, four cameras, arrival, replay and exit passed')
  } catch (error) {
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await page.close()
  }
}

try {
  await checkRide(false)
  await checkRide(true)
} finally {
  await browser.close()
}
