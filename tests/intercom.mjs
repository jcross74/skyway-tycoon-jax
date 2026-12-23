// Observe the actual buffers Chrome decodes and starts in an isolated city.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { newGame } from '../src/game.js'
import { makeService } from '../src/world.js'
import { openHalf } from '../src/passengers.js'

const browser = await chromium.launch({ channel:'chrome', args:['--enable-unsafe-swiftshader'] })
const errors = []

async function ride(phone) {
  const city = newGame()
  const first = makeService(city, ['lavilla', 'jefferson']).hops[0]
  city.elapsed = first.dwell + first.travel + openHalf - 7.7
  const p = await browser.newPage({
    viewport: phone ? { width:390, height:844 } : { width:1366, height:768 },
    hasTouch:phone, isMobile:phone,
  })
  p.on('pageerror', e => errors.push(e.message))
  p.setDefaultTimeout(25000)
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  if (phone) url.searchParams.set('compat', '')
  url.hash = 'ride'
  await p.addInitScript(({city,phone}) => {
    if (!localStorage.getItem('skyway.city.v1')) {
      localStorage.setItem('skyway.city.v1', JSON.stringify(city))
      localStorage.setItem('skyway.settings', JSON.stringify({briefed:true, sound:!phone, low:true, reduce:phone}))
    }
    window.pa = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (!this.loop) {
        const data = this.buffer.getChannelData(0)
        window.speechTime = () => this.context.currentTime - args[0]
        const reading = {
          offset:args[1], duration:this.buffer.duration, ended:false,
          peak:data.reduce((peak,n) => Math.max(peak,Math.abs(n)),0),
          display:document.querySelector('#platformName span').textContent,
        }
        window.pa.push(reading)
        this.addEventListener('ended', () => reading.ended = true)
      }
      return start.apply(this,args)
    }
  }, {city,phone})
  const requests = []
  p.on('request', r => { if (r.url().includes('/intercom/')) requests.push(r.url().split('/').pop()) })
  const press = name => p.locator('button[data-action="' + name + '"]:visible').first().click()
  const toggle = p.locator('#dialog [data-action=intercom]')
  await p.goto(url.href)
  await p.locator('#boot').waitFor({state:'detached'})
  assert.deepEqual(requests, [])
  if (phone) {
    await press('settings')
    assert.equal(await toggle.getAttribute('aria-checked'), 'false', 'Honor a previously muted save')
    await toggle.click()
    await press('dismiss')
  }
  await press('depart')
  await p.waitForFunction(() => window.pa.length > 0)
  const firstCall = await p.evaluate(() => window.pa[0])
  assert.equal(firstCall.display, 'To Jefferson')
  assert.equal(firstCall.offset, 0)
  assert.ok(firstCall.duration > 4.5 && firstCall.peak > .1, 'Jefferson includes the Federal Reserve Bank')
  assert.deepEqual(requests, ['jefferson.mp3', 'exit-jefferson.mp3'])
  const print = p.locator('#arrivalPrint')
  await print.waitFor()
  assert.equal(await print.locator('strong').textContent(), 'Federal Reserve Bank')
  const bounds = await print.boundingBox()
  assert.ok(bounds.y >= (await p.locator('header').boundingBox()).height)
  assert.ok(bounds.x > 0 && bounds.y + bounds.height < p.viewportSize().height / 2)
  if (process.env.SHOTS) await p.screenshot({path: process.env.SHOTS + '/jefferson-' + p.viewportSize().width + '.png'})
  if (phone) {
    // Chrome can schedule the buffer before the audio clock starts advancing.
    await p.waitForFunction(() => window.speechTime() >= .1)
    await press('speed:0')
    await p.waitForFunction(() => window.pa[0].ended)
    assert.ok(await print.isHidden())
    await press('speed:1')
    await p.waitForFunction(() => window.pa.length === 2)
    const offset = await p.evaluate(() => window.pa[1].offset)
    assert.ok(offset > 0 && offset < firstCall.duration, 'Continue interrupted speech from its paused offset')
    await print.getByText('Duval County Courthouse').waitFor()
    await press('ride')
    await p.waitForFunction(() => window.pa[1].ended)
    assert.ok(await print.isHidden())
    assert.deepEqual(requests, ['jefferson.mp3', 'exit-jefferson.mp3'])
  } else {
    await print.getByText('Duval County Courthouse').waitFor()
    await p.waitForFunction(() => window.pa[0].ended)
    await print.waitFor({state:'hidden'})
    assert.equal(await p.textContent('#platformName span'), 'To Jefferson')
    await press('speed:3')
    await p.waitForFunction(() => window.pa.length === 2)
    assert.equal(await p.evaluate(() => window.pa[1].display), 'To Central')
    assert.ok(await p.evaluate(() => window.pa[1].duration < 2), 'At 8× only the station name fits')
    assert.deepEqual(requests, ['jefferson.mp3', 'exit-jefferson.mp3', 'central.mp3', 'exit-central.mp3'])
    await press('network')
    await p.waitForFunction(() => window.pa[1].ended)
  }
  await press('settings')
  assert.equal(await toggle.getAttribute('aria-checked'),'true')
  await toggle.click()
  await press('dismiss')
  await p.reload()
  await p.locator('#boot').waitFor({state:'detached'})
  await press('settings')
  assert.equal(await toggle.getAttribute('aria-checked'),'false')
  await press('dismiss')
  await press('speed:3')
  await p.waitForTimeout(1500)
  assert.deepEqual(await p.evaluate(() => window.pa), [])
  await p.close()
  console.log(phone ? 'Phone' : 'Desktop', 'intercom audio, transitions and saved preference passed')
}

try {
  await ride(true)
  await ride(false)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
