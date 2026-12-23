import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { newGame } from '../src/game.js'
import { cityPlanner } from '../src/routing.js'
import { furniture } from '../src/hd-furniture.js'
import { shelterSurvey } from '../src/hd-shelters.js'
import { supportSite } from '../src/support-site.js'

test('the packed street furniture is in metres and has separate panes and valid normals', () => {
  const props = furniture()
  const widths = {
    dock: 2.5,
    rail: 2.5,
    chair: 0.524,
    table: 0.95,
    shelter: 4.83,
    shelterGlass: 4.018,
    booth: 3.972,
    boothGlass: 2.322,
  }
  for (const [key, width] of Object.entries(widths)) {
    const {
      attributes: { position, normal, color },
      boundingBox: box,
    } = props[key]
    assert.equal(position.count % 3, 0)
    assert.equal(normal.count, position.count)
    assert.equal(color.count, position.count)
    assert.ok(Math.abs(box.max.x - box.min.x - width) < 0.003, key)
    assert.equal(box.min.y === 0, !key.endsWith('Glass'), key)
    assert.ok(color.array.every((c) => c >= 0 && c <= 1))
    for (let i = 0; i < normal.count; i++)
      assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 0.01, key)
  }
})

test('station shelters use actual surveyed streets, clear of station entrances and building footprints', () => {
  const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
  const trackState = newGame()
  const planner = cityPlanner(geo, trackState, () => false)
  const sites = shelterSurvey(geo.roads)({
    trackState,
    planner,
    network: { userData: {} },
    scene: { userData: {} },
  })
  assert.ok(sites.some((p) => p.stop.id === 'lavilla'))
  assert.ok(sites.some((p) => p.stop.id === 'sanmarco'))
  assert.equal(new Set(sites.map((p) => p.stop.id)).size, sites.length)
  for (const { x, z, yaw, stop } of sites) {
    assert.ok(Math.hypot(x - stop.x, z - stop.z) <= 51)
    assert.ok(trackState.stops.every((s) => Math.hypot(x - s.x, z - s.z) >= 37))
    for (const u of [-2.6, 0, 2.6])
      for (const v of [-1.21, 1.21]) {
        assert.ok(
          planner.supportSite(
            x + Math.cos(yaw) * u + Math.sin(yaw) * v,
            z - Math.sin(yaw) * u + Math.cos(yaw) * v,
            0.02,
          ),
          stop.name,
        )
      }
    assert.equal(planner.supportSite.roadClear(x + 3.4 * Math.sin(yaw), z + 3.4 * Math.cos(yaw)), false)
  }
})

test('a crossing or obstruction cannot force a shelter onto a road, pier, tree or wet site', () => {
  const line = [
    [-100, 0],
    [100, 0],
  ]
  const roads = [['minor', false, line]]
  const w = {
    trackState: { stops: [{ x: 0, z: 0 }] },
    network: { userData: {} },
    planner: { supportSite: supportSite(roads) },
    scene: { userData: {} },
  }
  const find = shelterSurvey(roads)
  const [site] = find(w)
  assert.ok(site)
  for (const road of [
    ['minor', true, line],
    ['motorway', false, line],
    ['rail', false, line],
  ])
    assert.deepEqual(shelterSurvey([road])(w), [])
  w.network.userData.supports = [{ x: site.x, z: site.z - 4, nx: 0, nz: 1, offsets: [4], legScale: 1 }]
  const [moved] = find(w)
  assert.ok(Math.hypot(moved.x - site.x, moved.z - site.z) > 7)
  const m = new Float32Array(16)
  m[12] = moved.x
  m[14] = moved.z
  w.scene.userData.treeBatches = [{ userData: { treeKind: 'trunk' }, instanceMatrix: { array: m }, count: 1 }]
  const [next] = find(w)
  assert.ok(Math.hypot(next.x - moved.x, next.z - moved.z) >= 5)
  assert.deepEqual(find({ ...w, isWater: () => true }), [])
  assert.deepEqual(find({ ...w, planner: { supportSite: () => false } }), [])
})
