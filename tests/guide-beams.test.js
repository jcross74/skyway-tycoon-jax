import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import { distance, get, newGame, proposals, recover, survey, trackPath } from '../src/game.js'
import { buildCrossovers, railScale } from '../src/guideways.js'
import { itineraries } from '../src/metro.js'
import { cityPlanner, streetPath } from '../src/routing.js'
import alignments from '../src/street-alignments.json' with { type: 'json' }
import { viaduct } from '../src/viaduct.js'
import { westStops } from '../src/west-line.js'
import { linesFor, makeService, servicePose } from '../src/world.js'
import { geo, isWater } from './shoreline.js'

const planner = cityPlanner(geo, newGame(), isWater)
function build(routes, tunnels = []) {
  let city = { ...newGame(), cash: 1e9, metroLevel: 6 }
  for (const route of routes) {
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1], b = route[i]
      if (get(city, b)) continue // shared trunk already built
      const target = proposals.find(p => p.id === b)
      const type = tunnels.includes(b) ? 'tunnel' : 'elevated'
      const plan = survey(city, a, target, [], type, isWater, planner)
      assert.ok(plan.next, a + ' → ' + b + ' ' + plan.error)
      city = plan.next
    }
  }
  return city
}

// A vertical ray hits a horizontal triangle exactly when its XZ projection
// contains the point. Index the real mesh once to avoid raycasting the
// entire metropolitan viaduct for each wheel assembly at every sample.
function surfaceIndex(deck, height) {
  const pos = deck.getObjectByName('Skyway guideway').geometry.attributes.position.array
  const cells = new Map()
  const cell = x => Math.floor(x / 32)
  const key = (i, j) => i * 65536 + j
  for (let k = 0; k < pos.length; k += 9) {
    const y = pos[k + 1]
    // The crossover is raised 25 mm. Inspect the steel guide and the
    // two tyre strips separately so one cannot mask a gap in another.
    if (y < height - 0.001 || y > height + 0.026 || pos[k + 4] !== y || pos[k + 7] !== y) continue
    const ax = pos[k], az = pos[k + 2]
    const bx = pos[k + 3], bz = pos[k + 5]
    const cx = pos[k + 6], cz = pos[k + 8]
    const dx = bx - ax, dz = bz - az, ex = cx - ax, ez = cz - az
    const det = dx * ez - dz * ex
    if (det >= 0) continue
    const triangle = { ax, az, ux: ez / det, uz: -ex / det, vx: -dz / det, vz: dx / det }
    for (let i = cell(Math.min(ax, bx, cx)); i <= cell(Math.max(ax, bx, cx)); i++) {
      for (let j = cell(Math.min(az, bz, cz)); j <= cell(Math.max(az, bz, cz)); j++) {
        const id = key(i, j)
        if (!cells.has(id)) cells.set(id, [])
        cells.get(id).push(triangle)
      }
    }
  }
  return (x, z) => {
    for (const { ax, az, ux, uz, vx, vz } of cells.get(key(cell(x), cell(z))) ?? []) {
      const u = (x - ax) * ux + (z - az) * uz
      const v = (x - ax) * vx + (z - az) * vz
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) return true
    }
    return false
  }
}

// Both halves of the dwell can have valid support yet put the coach on
// different tracks. At a reversal the two cars exchange leading roles.
function checkBerths(service) {
  for (const [stop, t] of service.stops) {
    for (const time of [t, 2 * service.time - t]) {
      const arrival = servicePose(service, time - 0.1)
      const departure = servicePose(service, time + 0.1)
      for (const a of arrival.cars) {
        const stayed = departure.cars.some(b => distance(a, b) < 0.01 && Math.cos(a.yaw - b.yaw) > 0.999999)
        assert.ok(stayed, 'coach moved during dwell at ' + stop + ' at ' + time + 's')
      }
    }
  }
}

function check(city, misses) {
  const services = linesFor(city).map(ids => makeService(city, ids))
  const deck = viaduct(new Group(), city, planner.supportSite, builder => buildCrossovers(services, builder))
  const supported = surfaceIndex(deck, 23.08)
  const tyre = surfaceIndex(deck, 23)
  deck.dispose()
  const halfWheelbase = 9.4 * railScale
  for (const service of services) {
    checkBerths(service)
    for (const hop of service.hops) {
      const duration = hop.travel + 2 * hop.dwell
      // At most 1.9 m apart at speed, 0.32 m through platforms and
      // turnouts. Include both sides of every hop boundary during dwell.
      for (let t = 0.01; t < duration; t += Math.min(t, duration - t) < 12 ? 1 / 60 : 0.1) {
        for (const time of [hop.time + t, 2 * service.time - hop.time - t]) {
          const pose = servicePose(service, time)
          if (pose.hidden) {
            assert.ok(hop.tunnel && !pose.stop)
            continue
          }
          for (const { x, z, yaw } of pose.cars) {
            const c = Math.cos(yaw), s = Math.sin(yaw)
            for (const sign of [-1, 1]) {
              const px = x + sign * halfWheelbase * c, pz = z - sign * halfWheelbase * s
              // Tyre centres on the fitted HD coach (showcase-train.glb).
              const u = x + sign * 5.225 * c, v = z - sign * 5.225 * s
              const beam = supported(px, pz)
              if (beam && tyre(u + 1.1925 * s, v + 1.1925 * c) && tyre(u - 1.1925 * s, v - 1.1925 * c)) continue
              const id = pose.from + ' → ' + pose.next + (beam ? ' tyre' : ' guide')
              if (!misses.has(id)) misses.set(id, [time, px, pz].map(n => n.toFixed(2)).join(', '))
            }
          }
        }
      }
    }
  }
  return services.flatMap(s => s.hops.map(h => [h.start, h.end]))
}

function verify(cities) {
  const misses = new Map()
  const hops = cities.flatMap(city => check(city, misses))
  assert.deepEqual(Object.fromEntries(misses), {}, 'Unsupported bogies (service seconds, X, Z)')
  return hops
}

test('the opening lines share the Central fork without losing either guide beam', () => {
  verify([newGame()])
})

test('both directions stay on the rendered guides for every surveyed street alignment', () => {
  const remaining = new Set(Object.keys(alignments))
  const regional = Object.entries(itineraries).filter(([id]) => id !== 'campuses').map(([, ids]) => ids)
  const networks = [
    [...regional, ['rosa', 'main'], ['sanmarco', 'square']],
    [
      westStops, ['central', 'eastbay', 'stadium'], ['central', 'shipyards'],
      ...['memorial', 'stockton', 'parkking', 'edgewood'].map(id => ['fivepoints', id]),
      ...['ritz', 'waters', 'durkee', 'uf-lavilla'].map(id => ['lavilla', id]),
      ['rosa', 'klutho'], ['rosa', 'randolph'], ['sanmarco', 'baptist'], ['kings', 'library'], ['johnson', 'florida'],
    ],
    [['lavilla', 'brooklyn', 'fivepoints', 'willow', 'avondale'], ['rosa', 'eighth'], ['central', 'stadium']],
  ]
  const cities = networks.map(routes => {
    const city = build(routes)
    for (const stop of city.stops) stop.upgraded = true
    return city
  })
  for (const [a, b] of verify(cities)) {
    remaining.delete(a + '/' + b)
    remaining.delete(b + '/' + a)
  }
  assert.deepEqual([...remaining], [], 'untested survey links')
})

test('visible tunnel trains have guide beams at mixed and tunnel-only stations', () => {
  const routes = [['lavilla', 'brooklyn', 'arts'], ['central', 'stadium']]
  verify([build(routes, ['brooklyn', 'arts', 'stadium'])])
})

test('all branches can share the same stations, including connections back to existing stops', () => {
  let city = { ...newGame(), cash: 1e9, metroLevel: 6 }
  const remaining = new Set(Object.keys(alignments))
  while (remaining.size) {
    const before = remaining.size
    for (const pair of remaining) {
      const [from, to] = pair.split('/')
      if (!get(city, from)) continue
      const target = get(city, to) || proposals.find(p => p.id === to)
      const plan = survey(city, from, target, [], 'elevated', isWater, planner)
      assert.ok(plan.next, pair + ' ' + plan.error)
      city = plan.next
      remaining.delete(pair)
    }
    assert.ok(remaining.size < before, 'unreachable links ' + [...remaining].join(', '))
  }
  assert.equal(verify([city]).length, city.edges.length)
})

test('a saved side entrance at San Marco gets a clear bend without changing the save', () => {
  const city = build([['sanmarco', 'square']])
  const edge = city.edges.at(-1)
  const surveyed = trackPath(city, edge)
  edge.alignment = streetPath(get(city, edge.a), get(city, edge.b)).slice(1, -1)
  const saved = JSON.stringify(city)
  const restored = recover(saved)
  const fitted = planner.railNetwork(restored)
  assert.equal(JSON.stringify(restored), saved)
  const line = trackPath(fitted, fitted.edges.at(-1))
  assert.deepEqual(line, surveyed)
  assert.notDeepEqual(line.slice(1, -1), edge.alignment)
  verify([fitted])
})
