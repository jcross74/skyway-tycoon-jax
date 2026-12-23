import { daylight } from '../src/lighting.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { addLandmarks } from '../src/landmarks.js'
import { animateFountain } from '../src/riverParks.js'
import { World } from '../src/world.js'
import { sights, sightView } from '../src/sights.js'
import { detailTiles } from '../src/fallback.js'

const scene = new Group()
const clearings = addLandmarks(scene)

test('landmarks have finite, lit geometry and replace generic buildings at each site', () => {
  const buildings = scene.children.filter((child) => child.isMesh && child.castShadow)
  for (const { geometry, name } of buildings) {
    const { position, normal, color } = geometry.attributes
    assert.equal(position.count % 3, 0, name)
    for (const attribute of [position, normal, color]) {
      assert.equal(attribute.count, position.count, name)
      assert.ok(attribute.array.every(Number.isFinite), name)
    }
    geometry.computeBoundingBox()
  }
  for (const sight of sights.filter((s) => s.kind === 'site')) {
    assert.ok(
      clearings.some((p) => Math.hypot(p.x - sight.x, p.z - sight.z) < p.r),
      sight.name,
    )
    assert.ok(
      buildings.some((m) => m.geometry.boundingBox.containsPoint(sight)),
      sight.name,
    )
  }
})

test('all landmark cameras center their subject and have matching close-up map tiles', () => {
  for (const sight of sights)
    for (const fallback of [true, false]) {
      const w = { w: 1360, h: 864, fallback }
      Object.assign(w, sightView(w, sight))
      w.co = Math.cos(w.rotation)
      w.si = Math.sin(w.rotation)
      w.ct = Math.cos(w.pitch)
      w.st = Math.sin(w.pitch)
      const target = World.prototype.screen.call(w, sight, sight.y)
      assert.ok(Math.abs(target.x - w.w / 2) < 1e-6 && Math.abs(target.y - w.h / 2) < 1e-6, sight.name)
      if (!fallback) continue
      const x = w.co * w.x - w.si * w.z
      const y = (w.si * w.x + w.co * w.z) * w.st
      assert.ok(
        detailTiles.some(
          (t) =>
            t.scale >= (sight.kind === 'bridge' ? 2 : 5) &&
            x > t.x &&
            x < t.x + t.width &&
            y > t.y &&
            y < t.y + t.height &&
            w.scale >= t.minScale,
        ),
        sight.name,
      )
    }
})

test('Friendship Fountain droplets move on the game clock and stop updating offscreen or under reduced motion', () => {
  const spray = scene.children.find((child) => child.isPoints)
  const attr = spray.geometry.attributes.position
  const w = { scene, w: 960, h: 540, scale: 6, screen: () => ({ x: 480, y: 270 }), clock: 1 }
  animateFountain(w)
  assert.ok(spray.visible)
  const initial = attr.array.slice()
  animateFountain(w)
  assert.deepEqual(attr.array, initial)
  w.clock += 0.25
  animateFountain(w)
  assert.notDeepEqual(attr.array, initial)
  for (let i = 0; i < attr.count; i++) {
    assert.ok(attr.getY(i) > 1 && attr.getY(i) < 34)
    assert.ok(Math.hypot(attr.getX(i) - 18, attr.getZ(i) - 553) < 31)
  }
  const version = attr.version
  w.reduce = true
  w.clock++
  animateFountain(w)
  assert.ok(!spray.visible)
  w.reduce = false
  w.screen = () => ({ x: -1000, y: 140 })
  animateFountain(w)
  assert.ok(!spray.visible)
  assert.equal(attr.version, version)
})

test('dawn warms up, midday has full daylight, and dusk falls smoothly before the end of service', () => {
  assert.ok(daylight(420).gold > daylight(510).gold)
  assert.deepEqual(daylight(735), { night: 0, gold: 0 })
  assert.ok(daylight(1000).gold > 0)
  assert.equal(daylight(1090).night, 1)
  for (let time = 420; time < 1140; time++) {
    const now = daylight(time),
      next = daylight(time + 1)
    for (const key of ['night', 'gold']) {
      assert.ok(now[key] >= 0 && now[key] <= 1)
      assert.ok(Math.abs(next[key] - now[key]) < 0.04)
    }
  }
})
