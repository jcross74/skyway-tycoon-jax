import assert from 'node:assert/strict'
import test from 'node:test'
import { newGame } from '../src/game.js'
import { makeService } from '../src/world.js'
import { fairCrossing } from '../src/showcase-alignment.js'
import { bayPoint } from '../src/showcase-bay.js'
import { lauraPoint, towerOffset } from '../src/showcase-laura.js'
import { landmarkShot, views } from '../src/showcase-views.js'
import { supportSite } from '../src/support-site.js'
import { geo } from './shoreline.js'

test('The camera reaches Central before the train stops and holds each reduced-motion view', () => {
  const { hops } = makeService(newGame(), ['central', 'sanmarco', 'riverplace'], fairCrossing)
  const duration = 2 * hops[0].dwell + hops[0].travel
  assert.equal(views[0][0], 0)
  assert.equal(views.at(-1)[1], 'Central Station')
  for (const [i, view] of views.entries()) {
    const start = view[0]
    const end = views[i + 1]?.[0] ?? duration
    assert.ok(end > start, view[1])
    function frame(time, reduce) {
      let camera
      const selected = landmarkShot(time, duration, reduce, (...args) => (camera = args))
      assert.equal(selected, view)
      assert.equal(camera.length, 7)
      assert.ok(camera.every(Number.isFinite))
      assert.ok(camera[6] > 0 && camera[6] < 90)
      return camera
    }
    const still = frame(start, true)
    assert.deepEqual(still, frame(end - 0.01, true))
    assert.deepEqual(still, frame((start + end) / 2, false))
    assert.notDeepEqual(still, frame(start, false))
    if (end === duration) frame(end, false)
  }
})

test('Cowford and the Holmes storefronts clear the Bay and Ocean street curbs', () => {
  const { roadClear } = supportSite(geo.roads)
  for (const [left, right, back] of [[13, 30.64, -33.92], [30.64, 63.49, -40.5]]) {
    for (let i = 0; i <= 40; i++) {
      const x = left + (right - left) * i / 40
      const z = back + (-13.5 - back) * i / 40
      for (const [u, v] of [[x, -13.5], [x, back], [left, z], [right, z]]) {
        assert.ok(roadClear(...bayPoint(u, v)), 'curb conflict at ' + [u, v])
      }
    }
  }
})

test('Both VyStar buildings align with their mapped corners on the Laura Street grid', () => {
  for (const [h, u, v, width, depth] of [[85, 0, towerOffset, 35, 52.5], [26, 4, -51.5, 32, 35.65]]) {
    const vertices = geo.buildings.filter(([height]) => height === h).flatMap(([, ring]) => ring)
    for (const dx of [-width / 2, width / 2]) {
      for (const dz of [-depth / 2, depth / 2]) {
        const [x, z] = lauraPoint(u + dx, v + dz)
        assert.ok(vertices.some(([a, b]) => Math.hypot(x - a, z - b) < 1.25), 'corner at ' + [x, z])
      }
    }
  }
})
