import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { kickoff, finalWhistle } from '../src/game.js'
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

test('one static crowd buffer follows the chant, pause and reduced motion settings', () => {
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

test('the compatible renderer skips an offscreen stadium and clears the crowd between games', () => {
  const w = { fallback: true, minutes: kickoff, scale: 3, w: 390, h: 844, screen: () => ({ x: -800, y: 200 }) }
  updateScoreboards(w, true)
  assert.equal(w.seatFill, occupancy(true, kickoff))
  paintSeats(null, w, {}, 0)
  assert.equal(w.fixedStands, undefined)
  updateScoreboards(w, false)
  assert.equal(w.seatFill, 0)
})
