import test from 'node:test'
import assert from 'node:assert/strict'
import { stadiumArrival } from '../src/ride.js'
import { boardFrame, boardView, stadium, updateScoreboards } from '../src/scoreboard.js'
import { World } from '../src/world.js'

const cue = elapsed => ({ elapsed, duration: 3.65 })
const inbound = { next: 'stadium', secondsToStop: 6 }

test('both gold sweeps belong to the fans’ answer, never the caller’s lead-in', () => {
  const at = fraction => boardFrame(cue(fraction * 3.65), false)
  assert.equal(boardFrame(null, false), -1)
  assert.equal(at(-0.1), -1)
  assert.equal(at(0), 0)
  assert.ok(at(0.4) > at(0.2))
  assert.ok(at(0.47) < at(0.45))
  assert.ok(at(0.9) > at(0.7))
  assert.equal(at(1), -1)
  assert.equal(boardFrame(cue(-0.5), true), -1)
  assert.equal(boardFrame(cue(0.2), true), 0)
  assert.equal(boardFrame(cue(3.6), true), 0)
  assert.equal(boardFrame(cue(3.65), true), -1)
})

test('the shared screen freezes on pause and restores the Jaguars artwork on exit', () => {
  const normal = {}, chant = {}, material = {}
  const scene = { userData: { scoreboards: { material, normal, chant } } }
  for (const args of [
    [true, inbound, null],
    [true, inbound, cue(3.65)],
    [false, inbound, cue(1)],
    [true, { next: 'arena' }, cue(1)],
    [true, { ...inbound, stop: 'stadium' }, cue(1)],
    [true, null, cue(1)],
  ]) {
    const w = { scene, boardFrame: boardFrame(cue(1), false), dirty: false }
    material.map = chant
    updateScoreboards(w, true, inbound, cue(1))
    assert.equal(material.map, chant)
    assert.equal(w.dirty, false)
    updateScoreboards(w, ...args)
    assert.equal(material.map, normal)
    assert.equal(w.boardFrame, -1)
    assert.equal(w.dirty, true)
  }
})

test('only a readable, on-screen stadium board picks up the arriving train from city view', () => {
  const w = {
    w: 390, h: 844, screen: World.prototype.screen,
    ridership: { fansByStop: { stadium: 1800 } }, trains: [inbound],
  }
  const view = boardView(w, 0.5)
  const aim = (rotation, scale, x = view.x) => Object.assign(w, {
    x, z: view.z, scale, rotation,
    co: Math.cos(rotation), si: Math.sin(rotation),
    ct: Math.cos(view.pitch), st: Math.sin(view.pitch),
  })
  assert.equal(stadiumArrival(aim(view.rotation, 1.16)), inbound)
  assert.equal(stadiumArrival(aim(view.rotation + Math.PI, 1.16)), inbound)
  assert.equal(stadiumArrival(aim(view.rotation, 0.2)), null)
  assert.equal(stadiumArrival(aim(Math.PI / 2 - stadium.angle, 2)), null)
  assert.equal(stadiumArrival(aim(view.rotation, 2, view.x + 500)), null)
})
