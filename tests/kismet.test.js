import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene } from 'three'
import { addBoats } from '../src/boats.js'
import { addBridges } from '../src/bridges.js'
import { addKismet, updateKismet, kismetPose } from '../src/kismet.js'

test('Kismet approaches before kickoff, stays through dusk and casts off before rollover', () => {
  const dock = kismetPose(630, true)
  assert.ok(dock.moored && dock.visible)
  assert.deepEqual(kismetPose(13 * 60, true), dock)
  assert.deepEqual(kismetPose(18 * 60 + 10, true), dock)
  assert.equal(kismetPose(780, false).visible, false)
  assert.equal(kismetPose(1140, true).visible, false)
  assert.equal(kismetPose(420, false).visible, false)
  const distance = (p) => Math.hypot(p.x - dock.x, p.z - dock.z)
  for (let t = 420; t < 630; t += 0.5)
    assert.ok(distance(kismetPose(t, true)) > distance(kismetPose(t + 0.5, true)))
  for (let t = 1095; t < 1139; t += 0.5)
    assert.ok(distance(kismetPose(t, true)) < distance(kismetPose(t + 0.5, true)))
})

test('both renderers can seek to a game, illuminate the boat, and reset without ghost lights', () => {
  for (const scene of [new Scene(), null]) {
    const w = { scene, fallback: !scene, homeGame: false, minutes: 420 }
    addKismet(w)
    const { yacht, lines, lamps, foam } = w.kismet
    assert.equal(yacht.visible, false)
    w.homeGame = true
    w.kismetMinutes = 530.5
    updateKismet(w)
    assert.ok(foam.visible && yacht.visible && !lines.visible)
    const before = yacht.position.x
    w.kismetMinutes += 0.2
    updateKismet(w)
    assert.ok(yacht.position.x < before)
    w.kismetMinutes = 1090
    w.night = 0.85
    updateKismet(w)
    assert.ok(lamps.visible && lines.visible && !foam.visible)
    assert.equal(lamps.children[0].material.opacity, 0.85)
    assert.deepEqual(lamps.position, yacht.position)
    const g = yacht.children[0].geometry
    g.computeBoundingBox()
    assert.ok(Math.abs(g.boundingBox.max.x - g.boundingBox.min.x - 122) < 0.1)
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    w.kismetMinutes = 420
    w.homeGame = false
    updateKismet(w)
    assert.ok(!yacht.visible && !lines.visible && !lamps.visible && !foam.visible)
  }
})

test('hull clears the shore, marina, bridges and existing water taxi route throughout the maneuver', () => {
  const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
  const bridges = addBridges(null, geo)
  const w = {}
  addBoats(w)
  const route = w.boats
    .find((b) => b.kind === 'taxi' && b.channel.points[0].x > 1500)
    .channel.getSpacedPoints(500)
  const north = 580
  const edges = geo.water
    .flatMap((poly) =>
      poly.flatMap((ring) => ring.map(([x, z], i) => [x, z, ...ring[(i + 1) % ring.length]])),
    )
    .filter(([a, b, c, d]) => Math.min(a, c) < 2100 && Math.max(a, c) > 1650 && Math.max(b, d) > north)
  const dock = kismetPose(780, true)
  for (let t = 420; t < 1140; t += 2) {
    if (t > 630 && t < 1095) continue
    const p = kismetPose(t, true)
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    for (const u of [-61, 0, 61])
      for (const v of [-9, 9]) {
        const x = p.x + c * u + s * v,
          z = p.z - s * u + c * v
        assert.ok(x > 1650 && x < 2100 && z > north)
        const crossings = edges.filter(([a, b, c, d]) => {
          if (x < Math.min(a, c) || x >= Math.max(a, c)) return false
          return b + ((x - a) * (d - b)) / (c - a) > z
        })
        assert.equal(crossings.length % 2, 1)
        assert.ok((x - dock.x) * s + (z - dock.z) * c < 10.5)
        assert.ok(
          !bridges.some(
            ({ a, b, width }) => Math.min(a[0], b[0]) - width < x && Math.max(a[0], b[0]) + width > x,
          ),
        )
        assert.ok(route.every((pt) => (pt.x - x) ** 2 + (pt.z - z) ** 2 > 40 ** 2))
      }
  }
})
