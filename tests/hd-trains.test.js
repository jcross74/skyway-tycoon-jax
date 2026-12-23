import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
import { loadFleet, makeTrain, openDoors } from '../src/models.js'
import { trainFinish } from '../src/hd-trains.js'
import { reducedTrains } from '../src/reduced-trains.js'
import { updateTrainFans } from '../src/trainFans.js'

// The loader uses two canvases for printing the wrap and run numbers.
// Exercise the physical panels and real glTF, without a browser dependency.
function printingSurface() {
  const noop = () => {}
  const context = {
    createLinearGradient: () => ({ addColorStop: noop }),
    fillRect: noop,
    fillText: noop,
    beginPath: noop,
    lineTo: noop,
    stroke: noop,
    scale: noop,
    restore: noop,
    save: noop,
    translate: noop,
  }
  return { getContext: () => context }
}

async function coachScene(t) {
  const previous = globalThis.document
  globalThis.document = { createElement: printingSurface }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async (path) => {
    const bytes = await readFile(new URL('../public' + path, import.meta.url))
    return new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
  })
  await loadFleet()
  const scene = new T.Scene()
  scene.userData.windowLight = { value: 0 }
  scene.userData.cityReflection = new T.Texture()
  return scene
}

test('compact glazing shares the sliding doors and swaps service numbers on reuse', async (t) => {
  const scene = await coachScene(t)
  const world = { scene, low: true, sun: new T.DirectionalLight(), h: 800 }
  const camera = new T.OrthographicCamera(-22, 22, 14, -14, .1, 100)
  camera.position.z = 30
  const update = await reducedTrains(world)
  const train = makeTrain(scene, world, 102)
  world.trains = [train]
  train.doors = .75
  train.doorSide = 1
  update(camera)
  function uniforms(mesh) {
    const shader = { ...T.ShaderLib[mesh.material.transparent ? 'basic' : 'lambert'], uniforms: {} }
    mesh.material.onBeforeCompile(shader)
    return shader.uniforms
  }
  const originals = train.cars.map(car => car.getObjectByName('Compact Skyway coach'))
  const signs = originals.map((car, i) => {
    const [body, glass] = car.children
    const panes = uniforms(glass)
    assert.equal(panes.coachCity.value, scene.userData.cityReflection)
    assert.equal(panes.coachNight, scene.userData.windowLight)
    assert.equal(panes.opening, uniforms(body).opening)
    assert.equal(panes.opening.value, i ? .75 : -.75)
    return panes.coachSign.value
  })
  assert.equal(signs[0], signs[1])
  train.doorSide = -1
  update(camera)
  assert.deepEqual(originals.map(car => uniforms(car.children[1]).opening.value), [.75, -.75])
  update(null)
  assert.ok(train.cars.every(car => car.children.length === 1 && car.children[0].visible))

  const next = makeTrain(scene, world, 109)
  world.trains = [next]
  update(camera)
  for (const car of next.cars) {
    const coach = car.getObjectByName('Compact Skyway coach')
    assert.ok(originals.includes(coach))
    const panes = uniforms(coach.children[1])
    assert.notEqual(panes.coachSign.value, signs[0])
    assert.equal(Math.abs(panes.opening.value), 0)
  }
})

test('HD coaches follow game door banks, leave room for supporters and release cleanly', async (t) => {
  const scene = await coachScene(t)
  const world = {
    scene,
    hdActive: true,
    h: 800,
    scale: 18,
    follow: 'train',
    ridership: { fansByStop: { stadium: 1000 } },
  }
  const train = makeTrain(scene, world, 109)
  world.trains = [train]
  train.line = { stops: new Map([['stadium', 0]]) }
  train.doors = 0.75
  train.doorSide = 1
  train.cars.forEach((car, i) => {
    car.position.x = (i ? 1 : -1) * 15 * 0.57
    car.rotation.y = i ? 0 : Math.PI
  })
  const camera = new T.PerspectiveCamera(45, 1, 0.1, 1000)
  camera.position.set(10, 4, 20)
  camera.lookAt(0, 2, 0)
  const update = await trainFinish(world)
  openDoors(train, train.doors)
  update(camera)
  for (const [i, root] of train.cars.entries()) {
    const [standard, coach] = root.children
    assert.equal(standard.visible, false)
    assert.ok(coach)
    const side = i ? 1 : -1
    const doors = coach.getObjectByName('Panel' + side + '1')
    assert.equal(doors.position.x, 0.75)
    assert.equal(coach.getObjectByName('Panel' + -side + '1').position.x, 0)
    assert.equal(coach.getObjectByName('Pane' + side + '1').position.x, 0.75)
    assert.ok(Math.abs(doors.geometry.boundingBox.min.y * coach.scale.y - 1.45) < 0.02)
    assert.ok(Math.abs(coach.scale.x * 4.79 - 8.4) < 0.001)
    assert.ok(Math.abs(coach.getObjectByName('Trim').geometry.boundingBox.min.y) < 0.01)
    assert.equal(coach.getObjectByName('Wrap').material.envMap, scene.userData.cityReflection)
  }
  const coach = train.cars[0].children[1]
  updateTrainFans(world, true, null, null)
  update(camera)
  assert.equal(train.supporters[0].parent, train.cars[0])
  assert.ok(coach.getObjectByName('Windows').material.opacity < 0.4)
  const numberOfChildren = train.cars[0].children.length
  train.doorSide = -1
  train.doors = 1
  openDoors(train, train.doors)
  update(camera)
  assert.equal(coach.getObjectByName('Panel11').position.x, 1)
  assert.equal(coach.getObjectByName('Panel-11').position.x, 0)
  world.hdActive = false
  update(null)
  assert.equal(train.cars[0].children.length, numberOfChildren - 1)
  assert.equal(train.cars[0].children[0].visible, true)
  assert.equal(train.supporters[0].parent, train.cars[0])
  world.hdActive = true
  update(camera)
  assert.equal(coach.parent, train.cars[0])
  world.trains = []
  update(camera)
  assert.equal(coach.parent, null)
})

test('HD finishes preserve platform lighting and restore the original guideway on rebuild', async () => {
  const { platformFinish } = await import('../src/hd-platforms.js')
  const { platformPaint } = await import('../src/vehicleLights.js')
  const world = { scene: new T.Scene(), sun: new T.DirectionalLight(), hdActive: true, stations: new Map() }
  world.scene.userData.windowLight = { value: 0.6 }
  world.scene.userData.cityReflection = new T.Texture()
  const platform = platformPaint(world)
  const shell = new T.Mesh(new T.BoxGeometry(), platform)
  world.stations.set('lavilla', new T.Group().add(shell))
  const guide = new T.MeshLambertMaterial({ vertexColors: true })
  const original = (world.deck = new T.Mesh(new T.BoxGeometry(), guide))
  const change = platformFinish(world)
  change(new T.PerspectiveCamera())
  assert.notEqual(shell.material, platform)
  assert.notEqual(original.material, guide)
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  shell.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.evening, world.scene.userData.windowLight)
  assert.ok(
    shader.fragmentShader.indexOf('finishStructure(') >
      shader.fragmentShader.indexOf('#include <lights_lambert_pars_fragment>'),
  )
  world.deck = new T.Mesh(new T.BoxGeometry(), guide)
  change(new T.OrthographicCamera())
  assert.equal(original.material, guide)
  assert.notEqual(world.deck.material, guide)
  world.hdActive = false
  change(null)
  assert.equal(world.deck.material, guide)
  assert.equal(shell.material, platform)
})
