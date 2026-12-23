// Run against npm run dev. BOTH=1 includes a matching midday view.
// Pass optional output IDs on the command line for a partial render.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const directory = process.env.SHOTS || '/private/tmp/night-signs'
const requested = process.argv.slice(2)
const phases = process.env.BOTH === '1' ? ['day', 'night'] : ['night']
await mkdir(directory, {recursive: true})
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({viewport: {width: 780, height: 360}})
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/scripts/sign-night.html', r => r.fulfill({contentType:'text/html', body:'<canvas></canvas>'}))
  await page.goto(new URL('/scripts/sign-night.html', process.env.GAME_URL || 'http://127.0.0.1:5173/').href)
  const ids = await page.evaluate(async () => {
    const {staticCity} = await import('/scripts/staticCity.js')
    const {newGame} = await import('/src/game.js')
    const {installLighting, updateLighting} = await import('/src/lighting.js')
    const world = await staticCity()
    const city = newGame()
    const {roads} = await (await fetch('/geo.json')).json()
    installLighting(world, roads)
    const signs = new Map()
    const lettering = ['GO JAGS', 'Florida', 'S I P', 'RITZ THEATRE & MUSEUM', 'SAN MARCO']
    for (const panel of world.scene.children) {
      if (!panel.name || !panel.material?.map?.isCanvasTexture) continue
      if (panel.material.map.name !== panel.name) continue
      const base = panel.name.toLowerCase().replaceAll('’', '').replaceAll(' ', '-')
      let id = base
      for (let i = 2; signs.has(id); i++) id = base + '-' + i
      signs.set(id, panel)
    }
    if (signs.size !== 36) throw Error('Expected 36 branded panels, found ' + signs.size)
    for (const name of lettering) {
      const panels = world.scene.children.filter(p => p.name === name)
      if (!panels.length) throw Error('Missing ' + name)
      const base = name.toLowerCase().replace(' & museum', '').replaceAll(' ', '-')
      panels.forEach((m, i) => signs.set(i ? base + '-' + (i+1) : base, m))
    }
    const yaw = {ewu: .18, 'fscj-deerwood-center': -.13, 'fscj-art-gallery': .15, 'fscj-auditorium': -.16}
    window.signPhoto = (id, phase) => {
      const panel = signs.get(id)
      const {width, height} = panel.geometry.parameters
      const {x, y, z} = panel.position
      const angle = yaw[id] ?? -.32
      world.rotation = panel.rotation.y + angle
      world.pitch = .53
      const projectedHeight = height * Math.cos(world.pitch) + width * Math.abs(Math.sin(angle)) * Math.sin(world.pitch)
      world.scale = Math.min(world.w / (width * 1.45), world.h / (projectedHeight * 1.31))
      const reach = y / Math.tan(world.pitch)
      world.x = x - reach * Math.sin(world.rotation)
      world.z = z - reach * Math.cos(world.rotation)
      world.apply()
      const {si, co, st, ct} = world
      world.clearTracks(city, {vehicle: {x, z, y: y - height/2}, width: width/2, si, co, st, ct})
      world.renderer.shadowMap.needsUpdate = true
      world.homeGame = panel.name === 'GO JAGS'
      updateLighting(world, phase === 'night' ? 1090 : 720)
      if (!panel.visible || world.night !== Number(phase === 'night')) throw Error('Unexpected light state for ' + id)
      world.draw()
      return world.renderer.domElement.toDataURL('image/png')
    }
    return Array.from(signs.keys())
  })
  for (const id of requested) assert.ok(ids.includes(id), 'Unknown panel ' + id + '. Choose from ' + ids.join(', '))
  for (const id of requested.length ? requested : ids) {
    for (const phase of phases) {
      const url = await page.evaluate(([id, phase]) => window.signPhoto(id, phase), [id, phase])
      assert.ok(url.startsWith('data:image/png;base64,'), id + ' failed to render')
      await writeFile(join(directory, id + (phase === 'day' ? '-day' : '') + '.png'), Buffer.from(url.split(',')[1], 'base64'))
    }
  }
  assert.deepEqual(errors, [])
  console.log((requested.length || ids.length) + ' signs rendered at ' + phases.join(' and ') + ' in ' + directory)
} finally {
  await browser.close()
}
