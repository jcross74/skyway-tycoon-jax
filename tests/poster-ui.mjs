// Exercise layout in fresh Chrome contexts. No test should purchase the quoted track.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4173/')
url.searchParams.set('compat', '')
url.hash = ''
const browser = await chromium.launch({ channel: 'chrome' })
const failures = []

// Check hit testing before Playwright can scroll a control into view. Ignore
// controls inside long scrolling lists unless they must be immediately usable.
async function layout(page, stage, controls) {
  const issues = await page.evaluate(async (controls) => {
    await document.fonts.ready
    const problems = []
    const boxes = []
    const outside = (r) => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
    const groups = document.querySelector('dialog[open]')
      ? 'dialog[open]'
      : 'header, #tools, #views, #cameraBar, #credit, #panel, #layerpanel'
    for (const node of document.querySelectorAll(groups)) {
      if (!node.checkVisibility({ visibilityProperty: true })) continue
      const name = node.id || node.localName
      const r = node.getBoundingClientRect()
      if (outside(r)) problems.push(name + ' extends off screen')
      for (const [other, q] of boxes) {
        const dx = Math.min(r.right, q.right) - Math.max(r.left, q.left)
        const dy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top)
        if (dx > 1 && dy > 1) problems.push(name + ' overlaps ' + other + ' by ' + dx + ' × ' + dy)
      }
      boxes.push([name, r])
    }
    for (const node of document.querySelectorAll(controls)) {
      if (!node.checkVisibility({ visibilityProperty: true })) continue
      const name = node.dataset.action || node.id
      const r = node.getBoundingClientRect()
      if (outside(r)) problems.push(name + ' extends off screen')
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
      if (!node.contains(hit))
        problems.push(name + ' blocked by ' + (hit?.id || hit?.localName || 'viewport'))
      // A rotating compass SVG can extend outside its hit area without clipping a label.
      if (!node.querySelector('#needle') && node.scrollWidth > node.clientWidth + 2)
        problems.push(name + ' overflows horizontally')
    }
    return problems
  }, controls)
  if (issues.length) failures.push(page.viewportSize().width + 'px ' + stage + ': ' + issues.join(', '))
}

async function inspect(width, height, touch) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const choose = (scope, action) => {
    const button = page.locator(scope + ' [data-action="' + action + '"]:visible')
    return touch ? button.tap() : button.click()
  }
  const save = () => page.evaluate(() => localStorage.getItem('skyway.city.v1'))
  const hud = 'header button, #views button, #tools button, #cameraBar button'
  const confirm = page.locator('#panel [data-action=confirm]')
  try {
    await page.goto(url.href)
    await page.waitForSelector('#boot', { state: 'detached', timeout: 35000 })
    await layout(page, 'title', '#titleScreen button')
    await choose('#titleScreen', 'launch')
    await layout(page, 'brief', '#dialog button')
    const initial = await save()
    assert.ok(initial)
    await choose('#dialog', 'tutorial')
    await confirm.waitFor()
    await layout(page, 'quote', hud + ', #from, #to, #panel .letterLink, #panel [data-action=confirm]')
    const price = await confirm.innerText()
    await choose('#panel', 'letter:brooklyn')
    await layout(page, 'letter', hud + ', #panel [data-action=close]')
    await choose('#panel .correspondence', 'close')
    assert.equal(await page.inputValue('#from'), 'lavilla')
    assert.equal(await page.inputValue('#to'), 'brooklyn')
    assert.equal(await confirm.innerText(), price)
    await choose('header', 'menu')
    await layout(page, 'pause', '#dialog .menuItem')
    await choose('#dialog', 'settings')
    await layout(page, 'settings', '#dialog [data-action=sound], #volume')
    await page.keyboard.press('Escape')
    await choose('#dialog', 'dismiss')
    assert.equal(await confirm.innerText(), price)
    await choose('#panel .paneltitle', 'close')
    await page.locator('#cameraBar').waitFor()
    await layout(page, 'map', hud)
    assert.equal(await page.locator('#tools button:has(svg:visible)').count(), 6)
    assert.ok(await page.locator('#goal svg').count())
    for (const action of ['lines', 'trains', 'money', 'stations']) {
      await choose('#tools', action)
      await page.locator('#panel[data-kind=' + action + ']').waitFor()
      await layout(page, action, hud + ', #panel .paneltitle button')
    }
    await choose('#panel', 'metro:campuses')
    await layout(page, 'campuses', hud + ', #corridor, #panel .paneltitle button')
    await choose('#panel .paneltitle', 'close')
    await choose('#views', 'layers')
    await layout(page, 'layers', hud + ', #layerpanel button')
    await choose('#views', 'layers')
    await choose('#cameraBar', 'ride')
    await page.locator('#cameraBar [data-action=network]').waitFor()
    await layout(page, 'train', hud)
    assert.equal(await save(), initial)
    assert.deepEqual(errors, [])
    console.log(width, height, 'Checked title, briefing, route quote, letters, menus and map controls')
  } finally {
    await page.close()
  }
}

try {
  await inspect(1366, 768, false)
  await inspect(1024, 768, true)
  await inspect(390, 844, true)
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}
