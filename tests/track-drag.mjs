// Exercise the real map controls in fresh Chrome profiles, including pointer capture.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5173/')
url.hash = 'city'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })

async function center(locator) {
  await locator.waitFor({ state: 'visible' })
  const box = await locator.boundingBox()
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
}

async function exercise(compat) {
  if (compat) url.searchParams.set('compat', '')
  else url.searchParams.delete('compat')
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(7000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyway.city.v1')))
  const pin = (id) => page.locator('#markers [data-stop="' + id + '"] i')
  const estimate = page.locator('#trackEstimate')
  const confirm = page.locator('#panel [data-action="confirm"]')
  const bend = page.locator('#markers .track-handle[data-bend]')
  const ready = async () => {
    await page.locator('#boot').waitFor({ state: 'detached', timeout: 20000 })
    assert.equal(await page.locator('body.compat').count(), Number(compat))
    await page.locator('[data-action="speed:0"]').click()
  }
  const previewDrag = async (locator, point) => {
    const from = await center(locator)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(point.x, point.y, { steps: 10 })
    await estimate.waitFor({ state: 'visible' })
  }
  const drag = async (locator, point) => {
    await previewDrag(locator, point)
    const text = await estimate.innerText()
    assert.match(text, /riders/i)
    assert.match(text, /\$[\d,.]+/)
    return text
  }
  const drop = async () => {
    await page.mouse.up()
    await estimate.waitFor({ state: 'hidden' })
    await confirm.waitFor({ state: 'visible' })
    assert.ok(await confirm.isEnabled())
    return confirm.innerText()
  }

  try {
    await page.goto(url.href)
    await ready()
    const original = await saved()
    await page.locator('#tools [data-action="build"]').click()
    await page.waitForTimeout(1250) // Let the camera frame the construction area.
    const start = await center(pin('lavilla'))
    const end = await center(pin('brooklyn'))
    // Release just beyond the center marker to exercise snapping.
    const preview = await drag(pin('lavilla'), { x: end.x + 15, y: end.y })
    assert.deepEqual(await saved(), original)
    const direct = await drop()
    assert.equal(await page.inputValue('#from'), 'lavilla')
    assert.equal(await page.inputValue('#to'), 'brooklyn')
    assert.ok(preview.includes(direct.match(/\$[\d,.]+[MK]?/)[0]))
    assert.deepEqual(await center(pin('lavilla')), start, 'Dragging a track must leave the map in place')

    const segment = page.locator('#markers [data-segment]').first()
    // The midpoint moves with the planned alignment. Anchor the test
    // sites to LaVilla, starting inside the building just south of it.
    const nearLaVilla = (dx, dy) => ({ x: start.x + dx, y: start.y + dy })
    await previewDrag(segment, nearLaVilla(30, 14))
    const warning = await page.locator('#planHelp').innerText()
    assert.match(warning, /building blocks this bend/i)
    assert.ok(await page.locator('#planNumbers').isHidden())
    assert.equal(await drop(), direct)
    assert.equal(await page.locator('#toast').innerText(), warning)
    assert.equal(await bend.count(), 0)
    assert.deepEqual(await saved(), original)

    const curved = await drag(segment, nearLaVilla(104, 38))
    assert.notEqual(curved, preview)
    const first = await drop()
    assert.notEqual(first, direct)
    const handle = await center(bend)
    await drag(bend, nearLaVilla(116, -14))
    const revised = await drop()
    assert.notEqual(revised, first)
    const reshaped = await center(bend)
    assert.notDeepEqual(reshaped, handle)

    await drag(bend, nearLaVilla(136, 26))
    await page.keyboard.press('Escape')
    await page.mouse.up()
    assert.deepEqual(await center(bend), reshaped)
    assert.equal(await confirm.innerText(), revised)
    assert.deepEqual(await saved(), original)
    assert.equal(await page.locator('#funds').innerText(), '$25.00M')

    await confirm.click()
    const built = await saved()
    const edge = built.edges.at(-1)
    assert.equal(built.edges.length, original.edges.length + 1)
    assert.equal(built.stops.length, original.stops.length + 1)
    assert.deepEqual([edge.a, edge.b], ['lavilla', 'brooklyn'])
    assert.equal(edge.via.length, 1)
    assert.ok(edge.alignment.length > edge.via.length)
    assert.equal(built.cash, original.cash - edge.price)
    // A bend can change the quote by $5,000. Compare the actual amount
    // shown to the player, including any third decimal in a million.
    const paid = revised.match(/\$([\d.]+)M/)
    assert.ok(paid, revised)
    assert.equal(Math.round(Number(paid[1]) * 1e6), edge.price, revised)

    await page.reload()
    await ready()
    assert.deepEqual(await saved(), built)
    await page.keyboard.press('b')
    await page.waitForTimeout(1250)
    await pin('lavilla').click()
    assert.equal(await page.inputValue('#from'), 'lavilla')
    await drag(pin('lavilla'), nearLaVilla(-100, 30))
    await drop()
    assert.match(await page.inputValue('#to'), /^new/)
    const endpoint = page.locator('#markers .track-handle[data-endpoint]')
    const central = await center(pin('central'))
    await drag(endpoint, central)
    await drop()
    assert.equal(await page.inputValue('#to'), 'central')
    assert.equal(await endpoint.count(), 0)
    assert.deepEqual(await saved(), built)
    assert.deepEqual(errors, [])
    console.log(compat ? 'compat' : 'webgl', 'LaVilla to Brooklyn', direct, 'with bend', revised)
  } finally {
    await page.close()
  }
}

try {
  await exercise(false)
  await exercise(true)
} finally {
  await browser.close()
}
