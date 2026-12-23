import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { streetscape } from '../src/hd-streetscape.js'

test('close fan palms replace only six visible crowns and release them back to the map', async (t) => {
  const prior = globalThis.document
  const ctx = new Proxy(
    { createRadialGradient: () => ({ addColorStop() {} }) },
    {
      get: (object, name) => object[name] ?? (() => {}),
    },
  )
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => {
    if (prior) globalThis.document = prior
    else delete globalThis.document
  })
  const request = t.mock.method(T.ImageLoader.prototype, 'loadAsync', async () => ({}))
  const scene = new T.Scene()
  const palms = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 9)
  for (let i = 0; i < palms.count; i++)
    palms.setMatrixAt(i, new T.Matrix4().makeScale(8, 8, 8).setPosition(0, 10, -5 * i))
  palms.userData.treeKind = 'palm'
  scene.userData.treeBatches = [palms]
  const world = { scene, hdActive: true, x: 0, z: 0, scale: 7, w: 800, h: 600, st: 0.7 }
  const update = streetscape(world, { roads: [], buildings: [] })
  const group = scene.getObjectByName('River City streetscape')
  const count = (label) =>
    group.children.filter((m) => m.name.startsWith(label)).reduce((sum, m) => sum + m.count, 0)
  const map = new T.OrthographicCamera(-90, 90, 90, -90, 1, 250)
  map.position.set(0, 110, 80)
  map.lookAt(0, 0, 0)
  update(map)
  assert.equal(request.mock.callCount(), 0)
  const camera = new T.PerspectiveCamera(65, 1.5, 0.2, 200)
  camera.position.set(0, 8, 10)
  update(camera)
  assert.equal(count('Sabal palms'), 9)
  await new Promise((resolve) => setImmediate(resolve))
  update(camera)
  assert.equal(count('Sabal palms · fan'), 6)
  assert.equal(count('Sabal palms'), 9)
  const fan = group.getObjectByName('Sabal palms · fan')
  assert.ok(fan.castShadow && fan.material.alphaTest > 0)
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  fan.material.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /directionalLights\[0\].direction/)
  update(map)
  assert.equal(count('Sabal palms · fan'), 0)
  assert.equal(count('Sabal palms'), 9)
  assert.equal(request.mock.callCount(), 1)
  world.hdActive = false
  update(null)
  assert.ok(palms.visible && !group.visible)
})
