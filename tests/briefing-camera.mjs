import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { get, newGame, proposals } from '../src/game.js'
import { recordVisit } from '../src/mayor.js'
import { sights } from '../src/sights.js'
import { overview, pitch, rotation, tileWidth, tileHeight } from '../src/mapTiles.js'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
url.searchParams.set('compat', '')
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []

// Read the projection the compatible renderer actually paints. A moving
// label over a stationary city (or a newly decoded tile) should fail.
async function open(viewport, hash, city) {
  const page = await browser.newPage({ viewport, reducedMotion: city ? 'reduce' : 'no-preference' })
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript((city) => {
    if (city) localStorage.setItem('skyway.city.v1', JSON.stringify(city))
    window.framesDrawn = 0
    const draw = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function (image, ...rect) {
      if (this.canvas.id === 'map' && image.src?.endsWith('/city-overview.webp')) {
        if (rect.some((n, i) => n !== window.cityView?.[i])) window.framesDrawn++
        window.cityView = rect
      }
      return draw.call(this, image, ...rect)
    }
  }, city)
  url.hash = hash
  await page.goto(url.href)
  await page.locator('#boot').waitFor({ state: 'detached' })
  return page
}

const dots = (page) => page.locator('#briefingRoute .routeDots circle')
  .evaluateAll((nodes) => nodes.map((node) => node.r.baseVal.value))

async function checkRoute(page, from, place, phone = false) {
  const label = page.locator(`#briefingPlace[data-place="${place.id}"]`)
  await label.waitFor({ timeout: phone ? 1000 : 8000 })
  assert.equal((await label.textContent()).trim(), place.name)
  const origin = page.locator('#briefingOrigin')
  assert.equal(await origin.textContent(), from.name)
  assert.ok(await page.locator('#briefingRoute').isVisible())
  const card = await page.locator('#dialog[open]').boundingBox()
  const { width, height } = page.viewportSize()
  const [left, top, w, h] = await page.evaluate(() => window.cityView)
  function project(p, elevation) {
    const u = p.x * Math.cos(rotation) - p.z * Math.sin(rotation)
    const v = (p.x * Math.sin(rotation) + p.z * Math.cos(rotation)) * Math.sin(pitch) - elevation * Math.cos(pitch)
    const x = left + ((u / tileWidth - overview.firstCol + 0.5) * w) / overview.cols
    const y = top + ((v / tileHeight - overview.firstRow + 0.5) * h) / overview.rows
    return { x, y, width: 0, height: 0 }
  }
  // The last platform can be several blocks from the landmark.
  const to = proposals.find((p) => p.id === place.id)
  const points = await page.locator('#briefingRoute polyline').evaluate((line) => line.points.numberOfItems)
  assert.ok(points > 2, 'Missing detour or intermediate stops for ' + place.name)
  const boxes = [await origin.boundingBox(), await label.boundingBox(), project(place, 0)]
  for (const [selector, stop, elevation] of [['.routeStart', from, 23], ['.routeEnd', to, 1]]) {
    const box = await page.locator('#briefingRoute ' + selector).boundingBox()
    const { x, y } = project(stop, elevation)
    assert.ok(Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y) < 1, stop.name + ' misplaced')
    boxes.push(box)
  }
  boxes.push(await page.locator('#briefingRoute polyline').boundingBox())
  for (const box of boxes) {
    const right = box.x + box.width
    const bottom = box.y + box.height
    assert.ok(box.x >= 0 && box.y >= 0 && right <= width && bottom <= height, place.name + ' off screen')
    assert.ok(phone ? bottom <= card.y : right <= card.x || box.x >= card.x + card.width,
      place.name + ' obscured by the briefing')
  }
}

try {
  const desktop = await open({ width: 1366, height: 768 }, 'landmark/dailys')
  await desktop.locator('header [data-action=menu]').click()
  const start = await desktop.evaluate(() => ({ view: window.cityView, frames: window.framesDrawn }))
  await desktop.locator('#dialog [data-action=brief]').click()
  await desktop.waitForFunction(() => document.querySelector('#dialog video')?.currentTime > 0.5)
  await desktop.locator('.portraitControl.pause').click()
  await desktop.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const held = await desktop.evaluate(() => window.cityView)
  await desktop.waitForTimeout(250)
  assert.deepEqual(await desktop.evaluate(() => window.cityView), held, 'Camera moved while speech was paused')
  await desktop.locator('.portraitControl.play').click()
  await desktop.waitForFunction(() => document.querySelector('.routeDots circle:nth-child(4)')?.r.baseVal.value > 0)
  await desktop.locator('.portraitControl.pause').click()
  await desktop.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  const partial = await dots(desktop)
  assert.ok(partial[0] > 0 && partial.at(-1) === 0, 'Expected the line to grow from LaVilla')
  assert.ok((await desktop.evaluate(() => window.framesDrawn)) > start.frames + 2, 'Expected a camera pan')
  await checkRoute(desktop, get(newGame(), 'lavilla'), proposals.find((p) => p.id === 'brooklyn'))
  await desktop.waitForTimeout(250)
  assert.deepEqual(await dots(desktop), partial, 'Dots advanced while the briefing was paused')
  await desktop.locator('.portraitControl.play').click()
  await desktop.waitForFunction(() => document.querySelector('.routeDots circle:last-child')?.r.baseVal.value > 0)
  assert.ok((await dots(desktop)).every((r) => r > 0))
  await desktop.locator('#dialog video').evaluate((v) => { v.currentTime = v.duration - 0.1 })
  await desktop.locator('.portraitControl.replay').waitFor()
  assert.ok(await desktop.locator('#briefingPlace').isVisible())
  // Interrupt a replay before arrival and make sure the pending move is cancelled.
  await desktop.locator('.portraitControl.replay').click()
  await desktop.locator('#briefingPlace').waitFor({ state: 'hidden' })
  assert.ok(await desktop.locator('#briefingRoute').isHidden())
  await desktop.locator('#dialog [data-action=dismiss]').click()
  await desktop.locator('#dialog[data-kind=menu] [data-action=dismiss]').click()
  await desktop.locator('#briefingPlace').waitFor({ state: 'hidden' })
  assert.ok(await desktop.locator('#briefingRoute, #briefingOrigin').evaluateAll((nodes) => nodes.every((n) => !n.checkVisibility())))
  await desktop.waitForFunction((view) => view.every((n, i) => Math.abs(n - window.cityView[i]) < 1), start.view)
  assert.equal(await desktop.inputValue('#sight'), 'dailys')
  await desktop.close()

  const city = newGame()
  recordVisit(city, 30000, 24000, 0, () => false)
  const phone = await open({ width: 390, height: 844 }, 'mayor', city)
  await checkRoute(phone, get(city, 'central'), sights.find((p) => p.id === 'beaches'), true)
  const complete = await dots(phone)
  assert.ok(complete.length && complete.every((r) => r > 0), 'Reduced motion should show every dot immediately')
  assert.deepEqual(errors, [])
  console.log('Briefing pan, dotted route playback, landmark restoration and reduced-motion Beaches route passed')
} finally {
  await browser.close()
}
