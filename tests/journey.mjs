// Exercise the production HUD and listen for creation/teardown of the train's
// continuous Web Audio source. Standalone signal checks live in ride-sound.mjs.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { newGame, proposals, survey } from '../src/game.js'
import { cityPlanner } from '../src/routing.js'
import geo from '../public/geo.json' with { type:'json' }

const browser = await chromium.launch({ channel:'chrome', args:['--enable-unsafe-swiftshader'] })
const errors = []
async function open(city, width, height, hash) {
  const phone = width <= 720
  const page = await browser.newPage({ viewport:{width,height}, hasTouch:phone, isMobile:phone })
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(25000)
  await page.addInitScript(({ city, phone }) => {
    if (!localStorage.getItem('skyway.city.v1')) {
      localStorage.setItem('skyway.city.v1', JSON.stringify(city))
      localStorage.setItem('skyway.settings', JSON.stringify({ briefed:true, reduce:phone, low:true, voice:false }))
    }
    window.loops = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) {
        window.loops++
        this.addEventListener('ended', () => window.loops--)
      }
      return start.apply(this, args)
    }
  }, { city, phone })
  const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
  if (phone) url.searchParams.set('compat', '')
  url.hash = hash
  await page.goto(url.href)
  await page.locator('#boot').waitFor({state:'detached'})
  return page
}

async function shot(page, name) {
  if (process.env.SHOTS)
    await page.screenshot({ path:`${process.env.SHOTS}/${name}-${page.viewportSize().width}.png` })
}

async function firstExtension(width, height) {
  const p = await open(newGame(), width, height, 'build')
  await p.selectOption('#from', 'lavilla')
  await p.selectOption('#to', 'brooklyn')
  assert.equal(await p.locator('#stampNotice').isHidden(), true)
  await p.locator('#panel [data-action=confirm]').click()
  await p.locator('#stampNotice').waitFor()
  assert.match(await p.textContent('#stampNotice'), /Level 2 · Dispatcher/)
  await p.waitForTimeout(400)
  await shot(p,'promotion')
  await p.locator('#panel [data-action="ride:brooklyn"]').click()
  await p.waitForFunction(() => window.loops === 1)
  assert.ok(await p.isVisible('#platformName'))
  await p.locator('#goal').click()
  await p.waitForFunction(() => window.loops === 0)
  const pass = p.locator('.transitPass')
  assert.match(await pass.locator('summary').textContent(), /1\/10 stamps/)
  await pass.locator('summary').click()
  assert.equal(await pass.locator('li.earned').count(), 1)
  assert.equal(await pass.locator('li').count(), 10)
  assert.ok(await pass.evaluate(el => el.scrollWidth <= el.clientWidth + 1))
  await p.locator('#stampNotice').waitFor({ state:'hidden' })
  await shot(p,'pass')
  await p.evaluate(() => { location.hash = 'goals' })
  await p.reload()
  await pass.waitFor()
  assert.match(await pass.locator('summary').textContent(), /Dispatcher/)
  assert.equal(await p.locator('#stampNotice').isHidden(), true)
  await p.close()
  console.log(width, 'Brooklyn promotion, ride shortcut, pass and reload passed')
}

async function sanMarco(width, height) {
  const stop = proposals.find(p => p.id === 'baptist')
  const s = newGame()
  const city = survey(s, 'sanmarco', stop, [], 'elevated', () => false, cityPlanner(geo,s)).next
  const p = await open(city, width, height, 'ride')
  const change = p.locator('#cameraBar [data-action=ride]')
  assert.equal(await change.innerText(), 'Next line')
  await change.click()
  await change.click()
  await p.locator('#cameraBar [data-action=depart]').click()
  const name = p.locator('#arrival strong')
  await name.waitFor()
  assert.equal(await name.textContent(), 'Southbank')
  await p.waitForFunction(() => window.loops === 1)
  await p.locator('[data-action="speed:2"]').click()
  await p.waitForFunction(() => document.querySelector('#arrival strong').textContent === 'San Marco')
  assert.equal(await p.textContent('#arrival span'), 'Now entering')
  await p.waitForTimeout(650)
  await shot(p,'arrival')
  assert.equal(await p.locator('#arrival').evaluate(el => el.getAnimations().length), width > 720 ? 1 : 0)
  await p.locator('[data-action="speed:0"]').click()
  await p.waitForFunction(() => window.loops === 0)
  assert.ok(await p.isHidden('#arrival'))
  await p.locator('[data-action="speed:1"]').click()
  await p.waitForFunction(() => window.loops === 1)
  assert.ok(await p.isHidden('#arrival'), 'Resuming should not repeat a district')
  await p.locator('header [data-action=settings]').click()
  await p.waitForFunction(() => window.loops === 0)
  await p.locator('#dialog [data-action=sound]').click()
  await p.locator('#dialog [data-action=dismiss]').last().click()
  await p.waitForTimeout(350)
  assert.equal(await p.evaluate(() => window.loops), 0)
  assert.ok(await p.isHidden('#arrival'), 'Closing Settings should not repeat a district')
  await p.locator('#cameraBar [data-action=network]').click()
  assert.equal(await p.isHidden('#arrival'), true)
  await p.close()
  console.log(width, 'Southbank to San Marco, playback, sound settings and pause passed')
}

try {
  for (const [width, height] of [[390,844], [1366,768]]) {
    await firstExtension(width, height)
    await sanMarco(width, height)
  }
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
