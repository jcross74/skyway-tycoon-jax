import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, proposals, pathFor, connections, survey, get } from '../src/game.js'
import { itineraries } from '../src/metro.js'
import { cityPlanner } from '../src/routing.js'
import { supportSite } from '../src/support-site.js'
import { stationFoundations } from '../src/station-foundations.js'
import { makeStation } from '../src/models.js'
import { concourseHeight, platformHeight } from '../src/platform.js'
import { updatePassengers } from '../src/passengers.js'
import { railLevel, railScale } from '../src/guideways.js'
import { geo, isWater } from './shoreline.js'

test('a rotated station over an intersection spans the lanes and keeps its stair traffic above cars', () => {
  const stop = { x: 0, z: 0 }
  const clear = supportSite([
    ['primary', false, [[0, -150], [0, 150]]],
    ['minor', false, [[-150, 37], [150, 37]]],
  ])
  const yaw = Math.PI / 2
  const plan = stationFoundations(stop, yaw, clear)
  assert.ok(plan.lifts.length)
  for (const { x, legs } of plan.rows) {
    assert.ok(legs.length)
    for (const z of legs) assert.ok(clear(z * railScale, -x * railScale, 2.5 * railScale))
  }
  const station = makeStation(false, stop, yaw, clear)
  const duplicate = makeStation(false, stop, yaw, clear)
  assert.equal(station.children[1].geometry, duplicate.children[1].geometry)
  assert.equal(station.userData.concourse, concourseHeight)
  const levels = [0.22, 4, platformHeight / 2, platformHeight]
  station.userData.flow = {
    update() {},
    draw(time, emit) {
      for (const y of levels) emit({ x: 1, y, z: 2, yaw: 0, slope: 1, phase: 0 }, 0, 'approach')
    },
  }
  const world = {
    stations: new Map([['test', station]]), trains: [], clock: 0, scale: 4, w: 200, h: 200,
    screen: () => ({ x: 100, y: 100 }), ridership: { byStop: {}, fansByStop: {} },
  }
  updatePassengers(world)
  assert.deepEqual(world.walkers.map(w => w.position.y), levels.map(y => railLevel(Math.max(y, concourseHeight + 0.22))))
  const clearSite = makeStation(false, stop, yaw, () => true)
  assert.equal(clearSite.children[0].geometry, makeStation().children[0].geometry)
})

test('Riverside Arts Market retains a street entrance where the interchange blocks both sides', () => {
  const site = cityPlanner(geo, newGame(), isWater).supportSite
  const stop = proposals.find(p => p.id === 'arts')
  for (const degrees of [50, 60, 65, 68, 69, 70, 75, 80, 85]) {
    const yaw = degrees * Math.PI / 180
    const plan = stationFoundations(stop, yaw, site)
    assert.ok(plan.rows.length >= 2)
    assert.ok(plan.lifts.length)
    for (const { x, z } of plan.lifts) {
      const p = {
        x: stop.x + railScale * (x * Math.cos(yaw) + z * Math.sin(yaw)),
        z: stop.z + railScale * (z * Math.cos(yaw) - x * Math.sin(yaw)),
      }
      assert.ok(site(p.x, p.z, 3.65 * railScale))
      assert.ok(!isWater(p))
    }
  }
})

test('station geometry clears mapped pavement on the original, campaign, regional and EverBank replay lines', () => {
  const base = newGame()
  base.metroLevel = 6
  const planner = cityPlanner(geo, base, isWater)
  const site = id => proposals.find(stop => stop.id === id)
  function check(stop, next) {
    const yaw = Math.atan(Math.tan(-Math.atan2(next.z - stop.z, next.x - stop.x)))
    const c = Math.cos(yaw) * railScale, s = Math.sin(yaw) * railScale
    const plan = stationFoundations(stop, yaw, planner.supportSite)
    if (plan) {
      assert.ok(plan.rows.length >= 2, 'Support spans at ' + stop.id)
      assert.ok(plan.lifts.length, 'Street access at ' + stop.id)
    }
    // Inspect both meshes, including the actual corners of the footings,
    // elevator trim, stair landings and all four palms where applicable.
    for (const mesh of makeStation(true, stop, yaw, planner.supportSite).children) {
      const positions = mesh.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        if (positions.getY(i) > 5.5) continue
        const x = positions.getX(i), z = positions.getZ(i)
        assert.ok(planner.supportSite.roadClear(stop.x + x * c + z * s, stop.z - x * s + z * c), stop.id)
      }
    }
  }
  for (const stop of base.stops) {
    const edge = connections(base, stop.id)[0]
    const path = pathFor(base, edge)
    check(stop, edge.a === stop.id ? path[1] : path.at(-2))
  }
  const replay = survey(base, 'central', site('stadium'), [], 'elevated', isWater, planner)
  check(replay.dest, replay.path.at(-2))
  let s = base
  for (const route of [
    ['lavilla', 'brooklyn', 'fivepoints', 'avondale'], ['rosa', 'main'], ['sanmarco', 'square'],
    ['central', 'arena', 'stadium'], ...Object.values(itineraries),
  ]) {
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1], id = route[i]
      if (get(s, id) || !get(s, from)) continue
      const link = survey(s, from, site(id), [], 'elevated', isWater, planner)
      assert.ok(!link.error, id + ' ' + link.error)
      check(link.dest, link.path.at(-2))
      s = link.next
    }
  }
  assert.ok(s.stops.length > 60)
})
