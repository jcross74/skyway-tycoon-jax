import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OrthographicCamera, Scene, Texture, TextureLoader } from 'three'
import { kickoff, finalWhistle } from '../src/game.js'
import { fanJerseys } from '../src/riders.js'
import { boardFrame, updateScoreboards } from '../src/scoreboard.js'
import { aislesAt, occupancy, paintSeats, seatRing, spectatorLayout } from '../src/stadium-seats.js'

test('EverBank fills for kickoff and empties within an hour of the whistle', () => {
  assert.equal(occupancy(false, kickoff), 0)
  assert.equal(occupancy(true, kickoff - 150), 0)
  const early = occupancy(true, kickoff - 90), arrival = occupancy(true, kickoff - 30)
  assert.ok(early > 0 && early < arrival && arrival < occupancy(true, kickoff))
  assert.equal(occupancy(true, kickoff), occupancy(true, finalWhistle))
  assert.ok(occupancy(true, finalWhistle + 15) < occupancy(true, finalWhistle))
  assert.equal(occupancy(true, finalWhistle + 60), 0)
})

test('supporters keep their positions on replay and leave the field and aisles clear', () => {
  const seats = spectatorLayout()
  assert.deepEqual(seats, spectatorLayout())
  const stairs = Array.from({ length: 20 }, (_, r) => {
    const ring = seatRing(43 - (r + 0.5) * 2.15)
    return ring.flatMap(([x, z], i) => {
      const [a, b] = ring[(i + 1) % ring.length]
      return aislesAt(i).map(u => [x + (a - x) * u, z + (b - z) * u])
    })
  })
  let upper = 0
  for (const { x, y, z } of seats) {
    assert.ok(Math.abs(x) > 26 || Math.abs(z) > 57)
    if (y > 28) {
      upper++
      assert.ok(Math.abs(x) > 80 && Math.abs(x) < 105)
      assert.ok(Math.abs(z) > 50 || Math.abs(z - 16 * Math.round(z / 16)) >= 1.14)
    } else {
      assert.ok(Math.abs(x) <= 75.9)
      const r = Math.round((21.85 - y) / 0.97)
      assert.ok(stairs[r].every(([a, b]) => Math.hypot(a - x, b - z) >= 1.14))
    }
  }
  assert.ok(upper > 0 && upper < seats.length)
})

test('one static crowd buffer follows the chant, pause and reduced motion settings', (t) => {
  t.mock.method(TextureLoader.prototype, 'load', () => new Texture({ width: 768, height: 480 }))
  const scene = new Scene()
  const display = scene.userData.scoreboards = { normal: {}, material: {} }
  const w = { scene, renderer: { getPixelRatio: () => 1 }, scale: 3, minutes: kickoff - 30 }
  const train = { next: 'stadium' }
  updateScoreboards(w, false, train)
  assert.equal(scene.children.length, 0)
  updateScoreboards(w, true, train)
  const { crowd } = display
  const { geometry, material } = crowd
  const partial = geometry.drawRange.count
  assert.ok(partial > 0)
  // Exercise the crowd without requiring the WebGL or DOM texture generator.
  const cue = { elapsed: 1, duration: 3.65 }
  const render = (gameDay, response) => {
    w.boardFrame = boardFrame(response, w.reduce)
    updateScoreboards(w, gameDay, train, response)
  }
  w.minutes = kickoff
  render(true, cue)
  assert.ok(geometry.drawRange.count > partial && geometry.drawRange.count <= geometry.attributes.position.count)
  assert.equal(material.uniforms.cheer.value, 1)
  w.dirty = false
  render(true, cue)
  assert.equal(w.dirty, false)
  w.reduce = true
  render(true, cue)
  assert.equal(material.uniforms.cheer.value, 0)
  assert.equal(display.crowd.geometry, geometry)
  assert.equal(scene.children.length, 1)
  render(false)
  assert.equal(crowd.visible, false)
})

test('distant, reduced and HD views share one atlas, even before the board cutaway', (t) => {
  const scene = new Scene()
  const display = scene.userData.scoreboards = {}
  const w = { scene, scale: 0.65, low: true, minutes: kickoff }
  const atlas = new Texture()
  let finish
  const load = t.mock.method(TextureLoader.prototype, 'load', (url, onLoad) => {
    assert.equal(url, '/commuters/stands.webp')
    finish = onLoad
    return atlas
  })
  updateScoreboards(w, true)
  const { crowd } = display
  const { uniforms } = crowd.material
  const { column } = crowd.geometry.attributes
  const columns = new Set(column.array)
  assert.deepEqual(columns, new Set(fanJerseys.keys()))
  assert.equal(load.mock.callCount(), 1)
  assert.equal(crowd.visible, false)
  w.dirty = false
  updateScoreboards(w, true)
  assert.equal(w.dirty, false)
  const file = readFileSync(new URL('../public/commuters/stands.webp', import.meta.url))
  assert.equal(file.toString('ascii', 8, 16), 'WEBPVP8X')
  assert.ok(file[20] & 0x10, 'cutouts need an alpha channel')
  atlas.image = { width: file.readUIntLE(24, 3) + 1, height: file.readUIntLE(27, 3) + 1 }
  assert.deepEqual(atlas.image, { width: 128 * fanJerseys.length, height: 160 * 3 })
  finish(atlas)
  assert.equal(w.dirty, true)
  updateScoreboards(w, true)
  assert.equal(crowd.visible, true)
  assert.equal(uniforms.atlas.value, atlas)
  w.hdActive = true
  w.low = false
  w.scale = 4
  updateScoreboards(w, true)
  const lens = new OrthographicCamera(-160, 160, 90, -90)
  lens.zoom = 2.5
  lens.updateProjectionMatrix()
  crowd.onBeforeRender({ getCurrentViewport: v => v.set(0, 0, 1536, 864) }, scene, lens)
  assert.ok(Math.abs(uniforms.diameter.value - 2.1 * 864 / (180 / lens.zoom)) < 0.001)
  w.hdActive = false
  updateScoreboards(w, true)
  assert.equal(crowd.visible, true)
  assert.equal(uniforms.atlas.value, atlas)
  assert.equal(load.mock.callCount(), 1)
  assert.deepEqual(scene.children, [crowd])
})

test('the compatible renderer draws the same six fans and repaints only when the pose or count changes', (t) => {
  let image, last, count = 0
  const columns = new Set()
  const tile = {
    clearRect: t.mock.fn(),
    drawImage(source, x, y, width, height) {
      count++
      columns.add(x)
      last = { source, y, width, height }
    },
  }
  const sheet = { drawImage: t.mock.fn() }
  const ctx = { drawImage: t.mock.fn() }
  const canvases = [tile, sheet].map(target => ({ getContext: () => target }))
  const queue = canvases.slice()
  globalThis.document = { createElement: () => queue.shift() }
  globalThis.Image = class { constructor() { image = this } }
  t.after(() => {
    delete globalThis.document
    delete globalThis.Image
  })
  const w = {
    fallback: true, low: true, minutes: kickoff, scale: 3, w: 390, h: 844,
    rotation: -0.65, st: Math.sin(0.56), ct: Math.cos(0.56), screen: () => ({ x: 180, y: 320 }),
  }
  const render = elapsed => {
    const cue = { elapsed, duration: 3.65 }
    w.boardFrame = boardFrame(cue, w.reduce)
    updateScoreboards(w, true, { next: 'stadium' }, cue)
    paintSeats(ctx, w, {}, 0)
  }
  render(0)
  assert.equal(image.src, '/commuters/stands.webp')
  assert.equal(ctx.drawImage.mock.callCount(), 0)
  w.dirty = false
  image.onload()
  assert.equal(w.dirty, true)
  render(0)
  const full = count
  assert.ok(full > 4000)
  assert.deepEqual(columns, new Set([0, 8, 16, 24, 32, 40]))
  render(0)
  assert.equal(count, full)
  for (const [elapsed, row] of [[0.25, 1], [1, 2], [1, 0]]) {
    if (!row) w.reduce = true
    render(elapsed)
    assert.deepEqual(last, { source: canvases[1], y: row * 10, width: 8, height: 10 })
  }
  assert.equal(sheet.drawImage.mock.callCount(), 1)
  assert.equal(tile.clearRect.mock.callCount(), 3)
})

test('the compatible renderer skips an offscreen stadium and clears the crowd between games', () => {
  const w = { fallback: true, minutes: kickoff, scale: 3, w: 390, h: 844, screen: () => ({ x: -800, y: 200 }) }
  updateScoreboards(w, true)
  assert.equal(w.seatFill, occupancy(true, kickoff))
  paintSeats(null, w, {}, 0)
  assert.equal(w.fixedStands, undefined)
  updateScoreboards(w, false)
  assert.equal(w.seatFill, 0)
})
