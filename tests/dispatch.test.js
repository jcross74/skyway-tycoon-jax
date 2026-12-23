import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { newGame } from '../src/game.js'
import { dispatchTime } from '../src/dispatch.js'
import { railScale } from '../src/guideways.js'
import { servicePose, World } from '../src/world.js'

function network() {
  const world = { clock: 0, network: new Group(), update() {}, renderer: { shadowMap: {} } }
  World.prototype.rebuild.call(world, newGame())
  return world
}

test('Northbank and Southbank clear the shared track, the fork and the crossover through repeated trips', () => {
  const world = network()
  const previous = []
  let held = 0
  assert.equal(world.trains.length, 5)
  for (let i = 0; i <= 36000; i++) {
    world.clock = i / 10
    const poses = world.trains.map((t, j) => {
      const at = dispatchTime(world, t, t.service)
      const pose = servicePose(t.service, at)
      if (i) {
        const delta = at - previous[j]
        assert.ok(delta >= -1e-8 && delta <= 0.10000001)
        if (delta < 1e-8) {
          held++
          assert.equal(pose.stop, 'kings')
          assert.equal(pose.speed, 0)
          assert.equal(pose.doors, 0)
        }
      }
      previous[j] = at
      return pose
    })
    for (const [j, a] of poses.entries()) {
      for (const b of poses.slice(j + 1)) {
        for (const p of a.cars) for (const q of b.cars) {
          const x = p.x - q.x, z = p.z - q.z
          if (x * x + z * z > 20 ** 2) continue
          // Project the other car onto each car's axes. In a turn its
          // nose can enter the swept width before the centers line up.
          const c = Math.abs(Math.cos(p.yaw - q.yaw)), s = Math.abs(Math.sin(p.yaw - q.yaw))
          const length = 15.5 * railScale, width = 3.875 * railScale
          const separated = [p, q].some(({ yaw }) =>
            Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw)) > length * (1 + c) + width * s ||
            Math.abs(x * Math.sin(yaw) + z * Math.cos(yaw)) > width * (1 + c) + length * s)
          assert.ok(separated, 'Conflicting trains at ' + world.clock)
        }
      }
    }
  }
  assert.ok(held > 0)
  world.deck.dispose()
})

test('skipping ahead or rewinding preserves the timetable and other fleets remain unchanged', () => {
  const world = network()
  const read = () => world.trains.map(t => dispatchTime(world, t, t.service))
  world.clock = 761
  const expected = read()
  world.clock = 6200
  read()
  world.clock = 0
  read()
  world.clock = 761
  assert.deepEqual(read(), expected)
  assert.deepEqual(read(), expected)
  world.trains.pop()
  assert.deepEqual(read(), world.trains.map(t => world.clock + t.offset))
  world.deck.dispose()
})
