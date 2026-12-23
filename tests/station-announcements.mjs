// Run with Vite's development server, which also serves the listening page.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { namedStops } from '../src/service-map.js'
import { arrivalSites } from '../src/arrival-sites.js'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('response', response => { if (!response.ok()) errors.push(response.url()) })
  const url = new URL('/previews/Station-Announcements.html', process.env.GAME_URL || 'http://127.0.0.1:5173/')
  await page.goto(url.href)
  await page.waitForSelector('.call')
  const visible = page.locator('.call:visible')
  assert.equal(await visible.count(), namedStops.size)
  const prints = page.locator('.views img')
  assert.equal(await prints.count(), [...arrivalSites.values()].flat().length)
  await prints.evaluateAll(images => Promise.all(images.map(image => {
    image.loading = 'eager'
    return image.decode()
  })))
  for (const width of [1366, 390]) {
    await page.setViewportSize({ width, height: 820 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    await page.fill('#search', 'JAX3')
    assert.equal(await visible.count(), 1)
    assert.ok(await page.isVisible('#script-cecil-commerce'))
    await page.fill('#search', 'Three Lions')
    assert.equal(await visible.count(), 1)
    await page.getByRole('button', { name: 'Play San Marco Square' }).click()
    await page.getByText('Playing San Marco Square', { exact: true }).waitFor()
    const highlighted = page.locator('.views .current')
    await highlighted.filter({ hasText: 'San Marco Theatre' }).waitFor()
    await highlighted.filter({ hasText: 'Three Lions Fountain' }).waitFor()
    await page.fill('#search', 'FSCJ')
    await page.getByRole('button', { name: 'Play Townsend Boulevard' }).click()
    await page.getByText('Playing Townsend Boulevard', { exact: true }).waitFor()
    assert.equal(await page.locator('.call[aria-pressed=true]').count(), 1)
    await page.click('#stop')
    assert.equal(await page.locator('.call[aria-pressed=true]').count(), 0)
    assert.equal(await highlighted.count(), 0)
    await page.fill('#search', '')
  }

  // Use Chrome's real MP3 decoder and the game's scheduling logic. With an
  // offline context we can inspect each buffer without playing the whole route.
  const calls = await page.evaluate(async () => {
    const { createIntercom } = await import('/src/intercom.js')
    const { namedStops } = await import('/src/service-map.js')
    const city = { day: 0, stops: [...namedStops.values()] }
    const calls = []
    for (const { id } of city.stops) {
      const ctx = new OfflineAudioContext(1, 1, 24000)
      const pa = createIntercom(ctx)
      const pending = []
      const decode = ctx.decodeAudioData.bind(ctx)
      ctx.decodeAudioData = bytes => {
        const clip = decode(bytes)
        pending.push(clip)
        return clip
      }
      const train = { next: id, secondsToStop: 12 }
      let started
      const source = ctx.createBufferSource.bind(ctx)
      ctx.createBufferSource = () => (started = source())
      pa.update(city, train, 1, 1)
      const limit = performance.now() + 5000
      while (pending.length < 2 && performance.now() < limit) await new Promise(r => setTimeout(r, 5))
      if (pending.length !== 2) throw Error('Missing audio for ' + id)
      const clips = await Promise.all(pending)
      for (; train.secondsToStop > 0 && !started; train.secondsToStop -= .1) pa.update(city, train, 1, 1)
      if (clips.some(clip => !clip.getChannelData(0).some(sample => Math.abs(sample) > .05))) throw Error('Silent clip for ' + id)
      const expected = clips[0].length + clips[1].length + Math.round(.14 * ctx.sampleRate)
      if (started?.buffer.length !== expected) throw Error('Incomplete call for ' + id)
      calls.push(started.buffer.duration)
      pa.dispose()
    }
    return calls
  })
  assert.deepEqual(errors, [])
  assert.equal(calls.length, namedStops.size)
  console.log(calls.length, 'complete calls. Longest duration', Math.max(...calls).toFixed(2), 'seconds.')
} finally {
  await browser.close()
}
