import test from 'node:test'
import assert from 'node:assert/strict'
import { makeStation } from '../src/models.js'
import { stationFlow, updatePassengers } from '../src/passengers.js'
import { platformHeight } from '../src/platform.js'
import { railLevel, railScale, trackOffset } from '../src/guideways.js'

test('both outside platforms meet the paired tracks at train floor height', () => {
  for (const upgraded of [false, true]) {
    const station = makeStation(upgraded)
    assert.equal(station.scale.x, railScale)
    assert.equal(station.scale.z, railScale)
    const p = station.children[0].geometry.attributes.position
    const edges = new Map([[-1, Infinity], [1, Infinity]])
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), z = p.getZ(i), side = Math.sign(z)
      if (y < railLevel(platformHeight) - 0.0001) continue
      assert.ok(Math.abs(z) >= trackOffset + 3.7, 'Keep the train envelope open')
      if (Math.abs(y - railLevel(platformHeight)) < 0.0001)
        edges.set(side, Math.min(edges.get(side), Math.abs(z)))
    }
    for (const edge of edges.values()) assert.ok(Math.abs(edge - trackOffset - 3.95) < 0.0001)
  }
})

test('opposing trains exchange passengers independently at a rotated station', () => {
  const station = makeStation()
  station.rotation.y = Math.PI / 2
  station.position.set(-26, 0, 33)
  const flow = station.userData.flow = stationFlow(0)
  const world = {
    stations: new Map([['central', station]]), scale: 4, w: 800, h: 600,
    screen: () => ({ x: 400, y: 300 }), ridership: { byStop: { central: 1600 }, fansByStop: {} },
  }
  function service(clock, ...sides) {
    world.clock = clock
    world.trains = sides.map(platformSide => ({ stop: 'central', platformSide, doorTime: clock }))
    updatePassengers(world)
    assert.deepEqual(flow.exchange, sides.length ? { on: sides.length * 4, off: sides.length * 4 } : null)
    const occupied = new Set()
    for (const walker of world.walkers) {
      assert.equal(walker.scale.y, railScale)
      if (walker.position.y < railLevel(platformHeight)) continue
      const localZ = (walker.position.x - station.position.x) / railScale
      assert.ok(Math.abs(localZ) > trackOffset, 'Passengers stay outside the gap between tracks')
      if (Math.abs(localZ) < trackOffset + 3.85) occupied.add(Math.sign(localZ))
    }
    assert.deepEqual(occupied, new Set(sides))
  }
  service(0, 1)
  service(0.1, 1, -1)
  service(3.4, 1, -1)
  service(3.5, -1)
  service(3.6)
})
