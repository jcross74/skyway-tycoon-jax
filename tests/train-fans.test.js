import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Vector3 } from 'three'
import { commuterMesh, readCommuter } from '../src/commuter.js'
import { jerseyModels } from '../src/hd-jerseys.js'
import { stationSize } from '../src/commuter-motion.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadFleet, makeTrain, openDoors } from '../src/models.js'
import { fanJerseys, fanOutfits } from '../src/riders.js'
import { cheerAmount, updateTrainFans } from '../src/trainFans.js'
import { stationFlow, updatePassengers } from '../src/passengers.js'
import { stadiumArrival, stadiumView } from '../src/ride.js'
import { platformDelay } from '../src/intercom.js'
import { platformHeight } from '../src/platform.js'
import { newGame, proposals, secondsPerDay, survey } from '../src/game.js'
import { World, servicePose } from '../src/world.js'

before(async t => {
  const data = await readFile(new URL('../public/skyway.glb', import.meta.url))
  const glb = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  t.mock.method(GLTFLoader.prototype, 'loadAsync', () => new GLTFLoader().parseAsync(glb, ''))
  await loadFleet()
})

function service(next) {
  const train = makeTrain(new Group())
  train.line = { stops: new Map([['central', 0], [next, 80]]) }
  train.next = next
  train.doors = 0
  return train
}

const cue = elapsed => ({ elapsed, duration: 3.65 })

test('both jersey sizes use the six game-day numbers and team teal', () => {
  assert.deepEqual(fanJerseys.map(j => j.number), [11, 12, 16, 23, 41, 44])
  assert.deepEqual(fanJerseys.filter(j => j.color === 0x006778).map(j => j.number), [11, 23, 44])
})

test('the first pregame approach has a full announcement window from either end of a line', () => {
  const site = proposals.find(stop => stop.id === 'stadium')
  for (const from of ['central', 'rosa', 'johnson']) {
    const city = survey(newGame(), from, site, [], 'elevated', () => false).next
    const w = { network: new Group(), clock: 0, update() {}, renderer: { shadowMap: {} } }
    const pregame = 6 * secondsPerDay + 33 // 12:30 PM on January 7
    for (const reloaded of [false, true]) {
      if (reloaded) {
        // The same home morning, after saving and reloading at 10 AM.
        city.day = 6
        w.clock = city.elapsed = 18
        w.firstGame = null
      }
      World.prototype.rebuild.call(w, city)
      const train = w.trains.find(t => t.service.stops.has('stadium'))
      const at = (reloaded ? 33 : pregame) + train.offset
      const approach = servicePose(train.service, at - 14)
      assert.equal(approach.next, 'stadium', from)
      assert.equal(approach.stop, null)
      assert.ok(Math.abs(approach.secondsToStop - 14) < 1e-6)
      assert.equal(servicePose(train.service, at + .1).stop, 'stadium')
    }
    w.deck.dispose()
  }
})

test('Watch the platform listens to one incoming EverBank train on game days', () => {
  const inbound = secondsToStop => ({ next: 'stadium', secondsToStop })
  const first = inbound(9), second = inbound(13)
  const w = {
    platform: 'stadium',
    ridership: { fansByStop: { stadium: 2500 } },
    trains: [second, { next: 'arena', secondsToStop: 2 }, first, { ...inbound(0), stop: 'stadium' }],
  }
  assert.equal(stadiumArrival(w), first)
  assert.equal(stadiumArrival(w, second), second, 'stay with an announcement already in progress')
  assert.equal(stadiumArrival(w, inbound(6)), first, 'ignore a train removed during a fleet change')
  first.stop = 'stadium'
  assert.equal(stadiumArrival(w, first), second)
  w.follow = 'train'
  assert.equal(stadiumArrival(w), null)
  w.follow = false
  w.platform = 'arena'
  assert.equal(stadiumArrival(w), null)
  w.platform = 'stadium'
  w.ridership.fansByStop = {}
  assert.equal(stadiumArrival(w), null)
})

test('the game-day shortcut stays available for the arrival and clears on departure', () => {
  const train = { next: 'stadium' }
  const w = { follow: 'train', trains: [train], ridership: { fansByStop: { stadium: 2500 } } }
  assert.equal(stadiumView(w), 'train')
  train.stop = 'stadium'
  train.next = 'central'
  assert.equal(stadiumView(w), 'train')
  train.stop = null
  assert.equal(stadiumView(w), null)
  w.follow = false
  w.platform = 'stadium'
  assert.equal(stadiumView(w), 'platform')
  w.ridership.fansByStop = {}
  assert.equal(stadiumView(w), null)
})

test('only waiting EverBank supporters raise their arms and keep their place in line', () => {
  const train = service('stadium')
  train.model.position.x = -43
  const stations = new Map()
  for (const id of ['stadium', 'arena']) {
    const station = new Group()
    station.userData.flow = stationFlow(0)
    station.userData.commute = 0
    stations.set(id, station)
  }
  const w = {
    stations, trains: [train], platform: 'stadium', clock: 0, scale: 10,
    w: 1200, h: 800, screen: () => ({ x: 600, y: 400 }),
    ridership: { byStop: { stadium: 4900, arena: 2800 }, fansByStop: { stadium: 2850, arena: 900 } },
  }
  updatePassengers(w)
  const positions = w.walkers.map(walker => walker.position.clone())
  const expected = []
  for (const [id, station] of stations) {
    station.userData.flow.draw(0, (p, outfit, role) => {
      expected.push(id === 'stadium' && fanOutfits.includes(outfit) &&
        (role === 'platform' || role === 'waiting') && p.y === platformHeight && !p.slope)
    })
  }
  assert.ok(w.platformFans.some(person => person.z < 0) && w.platformFans.some(person => person.z > 0))
  const changed = () => w.walkers.map(walker => walker.userData.motion.cheer > 0)
  const run = time => updateTrainFans(w, true, train, time == null ? null : cue(time))
  run(platformDelay)
  assert.ok(!changed().some(Boolean))
  run(platformDelay + 0.2)
  const joining = changed().filter(Boolean).length
  assert.ok(joining > 0 && joining < w.platformFans.length, 'the response travels along the platform')
  run(1.34)
  assert.deepEqual(changed(), expected)
  assert.ok(train.supporters.every(mesh => mesh.userData.cheer > 0.5))
  assert.equal(w.fanShot, null, 'station view stays on the platform')
  run(null)
  assert.ok(!changed().some(Boolean))
  assert.ok(w.walkers.every(walker => walker.userData.motion.cheer === 0))
  assert.ok(train.supporters.every(mesh => mesh.userData.cheer === 0))
  w.reduce = true
  run(1.34)
  assert.ok(!changed().some(Boolean))
  assert.deepEqual(w.walkers.map(walker => walker.position), positions)
})

test('only lines carrying game-day riders get occupied windows, independent of the door cycle', () => {
  const stadium = service('stadium'), arena = service('arena'), regular = service('lavilla')
  const world = {
    trains: [stadium, arena, regular], scale: 12,
    ridership: { fansByStop: { stadium: 2300, arena: 640 } },
  }
  updateTrainFans(world, false, stadium, null)
  assert.ok(world.trains.every(t => t.cars.every(c => c.children.length === 1)))
  updateTrainFans(world, true, stadium, null)
  assert.equal(regular.supporters, undefined)
  for (const train of [stadium, arena]) {
    assert.equal(train.supporters.length, 2)
    for (const car of train.cars) {
      const shell = car.children[0].geometry
      assert.ok(shell.drawRange.count < shell.attributes.position.count)
      assert.equal(car.children[1].geometry, stadium.supporters[0].geometry)
    }
  }
  for (const doors of [0.5, 1, 0]) {
    stadium.doors = doors
    openDoors(stadium, doors)
    openDoors(regular, doors)
    const cut = stadium.cars[0].children[0].geometry
    const normal = regular.cars[0].children[0].geometry
    assert.equal(cut.attributes.position, normal.attributes.position)
    assert.ok(cut.drawRange.count < normal.drawRange.count)
  }
  updateTrainFans(world, false, stadium, null)
  assert.ok(world.trains.every(t => t.cars.every(c => c.children.length === 1)))
  assert.equal(stadium.cars[0].children[0].geometry, regular.cars[0].children[0].geometry)
})

test('pregame return trips leave the crowd at the stadium', () => {
  const inbound = service('stadium'), outbound = service('stadium')
  outbound.from = 'stadium'
  outbound.next = 'central'
  const w = { trains: [inbound, outbound], gameTraffic: 1, scale: 12, ridership: { fansByStop: { stadium: 1500 } } }
  updateTrainFans(w, true, inbound, null)
  assert.equal(inbound.supporters.length, 2)
  assert.ok(!outbound.supporters)
  w.gameTraffic = -1
  updateTrainFans(w, true, inbound, null)
  assert.equal(outbound.supporters.length, 2)
})

test('the tracked EverBank train reacts only to the crowd, with a separate camera lead-in', () => {
  const train = service('stadium'), other = service('stadium')
  const w = { follow: 'train', trains: [train, other], scale: 10, ridership: { fansByStop: { stadium: 2500 } } }
  const run = time => updateTrainFans(w, true, train, time == null ? null : cue(time))
  run(-1)
  assert.ok(w.fanShot.amount > 0 && w.fanShot.amount < 1)
  const idle = train.supporters[0].userData.cheer
  assert.equal(cheerAmount(cue(-0.2), 0), 0)
  assert.ok(cheerAmount(cue(0.14), 0) > cheerAmount(cue(0.14), 1))
  run(0.61)
  const raised = train.supporters[0].userData.cheer
  assert.notEqual(raised, idle)
  assert.equal(w.fanShot.amount, 1)
  assert.equal(w.fanShot.board, 0)
  assert.ok(other.supporters.every(mesh => mesh.userData.cheer === idle))
  run(0.61)
  assert.equal(train.supporters[0].userData.cheer, raised, 'pause holds the pose')
  run(2.9)
  assert.ok(w.fanShot.board > 0)
  run(null)
  assert.equal(w.fanShot, null)
  assert.ok(train.supporters.every(mesh => mesh.userData.cheer === idle))
  w.reduce = true
  run(0.61)
  assert.equal(w.fanShot, null)
  assert.ok(train.supporters.every(mesh => mesh.userData.cheer === idle))
  w.reduce = false
  w.fallback = true
  run(0.61)
  assert.equal(w.fanShot, null)
  assert.equal(train.supporters[0].userData.cheer, raised)
  w.scale = 0.5
  run(0.63)
  assert.equal(train.supporters, null)
})

test('each compact jersey stays behind the glass with both fists visible on the chant', async () => {
  const v = new Vector3()
  for (const name of jerseyModels) {
    const bytes = await readFile(new URL('../public/commuters/' + name + '.lod.bin', import.meta.url))
    const model = readCommuter(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length))
    const actor = commuterMesh(model, true)
    for (const cheer of [0, 0.25, 0.5, 0.75, 1]) {
      const sides = actor.userData.pose({ phase: 0, stride: 0, slope: 0, cabin: true, time: 0, cheer })
      for (let i = 0; i < model.geometry.attributes.position.count; i++) {
        actor.getVertexPosition(i, v).multiplyScalar(stationSize)
        assert.ok(Math.abs(v.x) < 1.48, name)
        assert.ok(v.z + 2.48 < 3.53, name)
        assert.ok(v.y + 2.35 < 7, name)
      }
      if (cheer === 1) for (const side of sides) {
        assert.ok(side.hand.position.y > 1.72, name)
      }
    }
  }
})
