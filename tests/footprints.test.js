import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { footprintIndex } from '../src/footprints.js'
import { connections, newGame, pathFor, trackPath } from '../src/game.js'
import { landmarkExclusions, landmarkFootprints } from '../src/landmark-footprints.js'
import { trainConflict } from '../src/train-clearance.js'
import { terminalPaths } from '../src/viaduct.js'

const p = (x, z) => ({ x, z })
const box = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]]

test('track clearance includes the sides and end caps, even on a low building', () => {
  const ring = box(64, 64, 20, 20)
  const { blocked } = footprintIndex([[2, ring]])
  assert.equal(blocked(p(0, 58.5), p(100, 58.5)).ring, ring)
  assert.equal(blocked(p(0, 58.4), p(100, 58.4)), null)
  assert.equal(blocked(p(0, 70), p(61, 70)).landmark, false)
  assert.equal(blocked(p(0, 70), p(61, 70), 5.5, 2), null)
  assert.equal(blocked(p(0, 58.4), p(100, 58.4), 6).ring, ring)
})

test('long diagonals find narrow walls in either direction without blocking the whole bounding box', () => {
  const wing = box(-1120, -703, 2, 64)
  const { blocked } = footprintIndex([[5, wing]])
  const a = p(-3500, 1700), b = p(500, -2300)
  assert.equal(blocked(a, b).ring, wing)
  assert.equal(blocked(b, a).ring, wing)
  assert.equal(blocked(p(-3500, 1800), p(500, -2200)), null)
})

test('a platform is centered at its station and rotates with the incoming track', () => {
  const { platform } = footprintIndex([[15, box(-49, 21, 5, 8)]])
  assert.ok(platform(p(0, 0), p(100, 0)))
  assert.ok(platform(p(0, 0), p(-100, 0)))
  assert.equal(platform(p(0, 0), p(0, -100)), null)
  assert.equal(platform(p(0, -3), p(100, -3)), null)
})

test('a stopped train extends past both endpoints, including the scaled windshield and windows', () => {
  const path = [p(0, 0), p(850, 0)]
  for (const ring of [box(-18, 5.3, 1, 3), box(867.3, -8.3, 2, 3)]) {
    const { blocked } = footprintIndex([[7, ring]])
    assert.equal(blocked(...path), null)
    assert.equal(trainConflict(path, blocked).ring, ring)
  }
  const { blocked } = footprintIndex([[7, box(-19.5, 0, 2, 2)], [7, box(865, 5.4, 10, 10)]])
  assert.equal(trainConflict(path, blocked), null)
})

test('a car straddling a sharp bend cuts inside the corner even when both guideway spans clear', () => {
  const path = [p(-100, 0), p(0, 0), p(0, 100)]
  const ring = box(-6.7, 6.4, 0.2, 0.2)
  const { blocked } = footprintIndex([[30, ring]])
  assert.equal(blocked(path[0], path[1]), null)
  assert.equal(blocked(path[1], path[2]), null)
  assert.equal(trainConflict(path, blocked).ring, ring)
  assert.equal(trainConflict(path.toReversed(), blocked).ring, ring)
  const clear = footprintIndex([[30, box(-10, 9, 1, 1)]])
  assert.equal(trainConflict(path, clear.blocked), null)
})

test('the shape test handles an enclosed corridor and a concave courtyard', () => {
  const ring = [[0, 0], [500, 0], [500, 400], [400, 400], [400, 100], [0, 100]]
  const { blocked, platform } = footprintIndex([[30, ring]])
  assert.ok(blocked(p(430, 200), p(430, 250)))
  assert.ok(platform(p(200, 50), p(210, 50)))
  assert.equal(blocked(p(40, 300), p(360, 300)), null)
})

test('handmade buildings replace the ordinary footprint inside an exclusion', () => {
  const landmark = box(-10, 60, 20, 20)
  const { blocked } = footprintIndex(
    [[10, box(-10, -10, 20, 20)], [5, box(-10, -60, 20, 20)]],
    [{ x: 0, z: 0, r: 50 }],
    [landmark],
  )
  assert.equal(blocked(p(-50, 0), p(50, 0)), null)
  assert.equal(blocked(p(-50, -50), p(50, -50)).landmark, false)
  assert.equal(blocked(p(0, 40), p(0, 100)).ring, landmark)
})

test('only ordinary buildings already cleared for surface track and platforms stay cleared on load', () => {
  const city = {
    stops: [{ id: 'a', ...p(0, 0) }, { id: 'b', ...p(300, 0) }, { id: 'c', ...p(300, 300) }],
    edges: [
      { a: 'a', b: 'b', via: [p(150, 75)], type: 'elevated' },
      { a: 'b', b: 'c', via: [], type: 'tunnel' },
    ],
  }
  const landmark = box(145, 70, 10, 10)
  const buildings = [
    [3, box(70, 33, 10, 10)],
    [3, box(70, -2, 10, 10)],
    [3, box(295, 145, 10, 10)],
    [3, box(312, 320, 10, 10)],
  ]
  const { blocked } = footprintIndex(buildings, [], [landmark], city)
  assert.equal(blocked(p(75, 35), p(76, 36)), null)
  assert.ok(blocked(p(75, 0), p(76, 1)))
  assert.ok(blocked(p(300, 140), p(300, 160)))
  assert.equal(blocked(p(315, 320), p(316, 321)), null)
  assert.equal(blocked(p(140, 75), p(160, 75)).landmark, true)
})

test('the opening network fits between the visible buildings, including platform leads and terminal track', () => {
  const city = newGame()
  const { buildings } = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
  const { blocked, platform } = footprintIndex(buildings, landmarkExclusions, landmarkFootprints, city)
  for (const stop of city.stops) {
    const first = connections(city, stop.id)[0]
    const path = pathFor(city, first)
    assert.equal(platform(stop, first.a === stop.id ? path[1] : path.at(-2)), null, stop.id)
  }
  for (const edge of city.edges) {
    assert.equal(trainConflict(trackPath(city, edge), blocked), null, edge.a + ' → ' + edge.b)
    for (const path of [pathFor(city, edge), trackPath(city, edge)]) {
      for (let i = 1; i < path.length; i++) {
        assert.equal(blocked(path[i - 1], path[i]), null, edge.a + ' → ' + edge.b)
      }
    }
  }
  for (const [a, b] of terminalPaths(city)) assert.equal(blocked(a, b), null, a.id)
})
