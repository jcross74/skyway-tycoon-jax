import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { cityBlocks } from '../src/city.js'
import { frontage } from '../src/hd-frontage.js'
import { cinco, lofts, civic, pane, sign } from '../src/hd-shopfronts.js'
import { onBayStreet } from '../src/bay-parcels.js'
import { geo as jacksonville } from './shoreline.js'
import { supportSite } from '../src/support-site.js'
import { footprintIndex } from '../src/footprints.js'

function canvas() {
  const noop = () => {}
  const c = {
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    fillRect: noop,
    beginPath: noop,
    arc: noop,
    rect: noop,
    ellipse: noop,
    fill: noop,
    fillText: noop,
    clip: noop,
    measureText: () => ({ width: 680 }),
    createRadialGradient: () => ({ addColorStop: noop }),
  }
  return { getContext: () => c }
}

test('both modes reserve Bay for verified addresses and keep shops off 501', t => {
  const previous = globalThis.document
  globalThis.document = { createElement: canvas }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  for (const point of [[-1100, -400], [-103, -231], [12, -140], [456, -90], [1850, 337]])
    assert.ok(onBayStreet(...point))
  assert.equal(onBayStreet(560, -180), false)
  const geo = {
    roads: jacksonville.roads,
    buildings: jacksonville.buildings.filter(([, ring]) =>
      ring.some(([x, z]) => (x === 557 && z === -57) || (x === 798 && z === 2))),
  }
  for (const reduced of [false, true]) {
    const scene = new T.Scene()
    scene.userData.windowLight = { value: 0 }
    scene.userData.cityReflection = new T.Texture()
    cityBlocks(scene, geo, () => false, [], new T.MeshLambertMaterial())
    const update = frontage({ scene, sightline: new T.Plane() }, geo, reduced)
    const camera = new T.PerspectiveCamera(70, 1.8, 0.1, 1400)
    for (const [x, z, expected] of [[572, -54, [cinco, lofts]], [830, 10, [civic]]]) {
      camera.position.set(x, 5, z + 31)
      camera.lookAt(x, 3, z)
      update(camera)
      const signs = new Set()
      scene.traverseVisible(mesh => {
        if (mesh.name !== 'Street elevations') return
        const { shop } = mesh.geometry.attributes
        for (let i = 0; i < shop.count; i++) if (shop.getZ(i) === sign) signs.add(shop.getW(i))
      })
      assert.deepEqual([...signs], expected)
    }
  }
})

test('street facades align to the road and respect cutaways independently of passenger rendering', (t) => {
  const previous = globalThis.document
  globalThis.document = { createElement: canvas }
  t.after(() => {
    if (previous) globalThis.document = previous
    else delete globalThis.document
  })
  const scene = new T.Scene()
  scene.userData.windowLight = { value: 0.36 }
  scene.userData.cityReflection = new T.Texture()
  const geo = {
    buildings: [
      [
        21,
        [
          [0, 0],
          [65, 0],
          [65, -20],
          [0, -20],
        ],
      ],
    ],
    roads: [
      [
        'secondary',
        false,
        [
          [-12, 11.8],
          [85, 11.8],
        ],
      ],
    ],
  }
  cityBlocks(scene, geo, () => false, [], new T.MeshLambertMaterial())
  const camera = new T.PerspectiveCamera(60, 1.8, 0.1, 1400)
  camera.position.set(34, 5, 28)
  camera.lookAt(32, 2, 0)
  const planner = { supportSite: supportSite(geo.roads, footprintIndex(geo.buildings)) }
  const world = { scene, planner, clock: 0, scale: 24, sightline: new T.Plane() }
  const update = frontage(world, geo)
  update(camera)
  const mesh = scene.getObjectByName('Street elevations')
  const { position, shop } = mesh.geometry.attributes
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  mesh.material.onBeforeCompile(shader)
  const arcade = scene.getObjectByName('400 East Bay · Plaza arcade').material
  assert.equal(arcade.clippingPlanes[0], world.sightline)
  assert.equal(mesh.material.clippingPlanes, null)
  const plazaShader = { ...T.ShaderLib.lambert, uniforms: {} }
  arcade.onBeforeCompile(plazaShader)
  assert.equal(plazaShader.uniforms.shopAtlas.value, shader.uniforms.shopAtlas.value)
  assert.equal(shader.uniforms.shopNight, scene.userData.windowLight)
  assert.equal(shader.uniforms.shopSky.value, scene.userData.cityReflection)
  assert.equal(shop.count, position.count)
  let signs = 0,
    windows = 0
  for (let i = 0; i < position.count; i++) {
    assert.ok(position.getZ(i) < 11.8 - 8, 'Canopies must stop short of the traffic lane')
    if (shop.getZ(i) === sign) signs++
    if (shop.getZ(i) === pane) windows++
  }
  assert.equal(signs, 4 * 4)
  assert.equal(windows, 4 * 12)
  const { record } = scene.userData.blocks[0]
  const original = mesh.geometry.index.array.slice()
  record.geometry.attributes.position.setY(record.first, -1)
  update(camera)
  assert.ok(mesh.geometry.index.array.every((v) => v === 0))
  record.geometry.attributes.position.setY(record.first, 0)
  update(camera)
  assert.deepEqual(mesh.geometry.index.array, original)
  update(null)
  assert.equal(mesh.parent.visible, false)

  const reduced = frontage(world, geo, true)
  reduced(camera)
  const root = scene.getObjectByName('Reduced streetside shops')
  const close = root.getObjectByName('Street elevations')
  assert.ok(!mesh.parent.visible && root.visible)
  assert.ok(!close.castShadow && close.receiveShadow)
  assert.equal(close.material.clippingPlanes, null)
  const compact = { ...T.ShaderLib.lambert, uniforms: {} }
  close.material.onBeforeCompile(compact)
  assert.notEqual(close.material.customProgramCacheKey(), mesh.material.customProgramCacheKey())
  assert.ok('COMPACT_SHOPS' in close.material.defines)
  assert.ok(!mesh.material.defines?.COMPACT_SHOPS)
  assert.equal(compact.uniforms.shopAtlas.value.image.width, 1024)
  assert.equal(compact.uniforms.shopSky.value, scene.userData.cityReflection)
  const trim = close.geometry.attributes.shop
  let lettering = 0,
    panes = 0
  for (let i = 0; i < trim.count; i++) {
    if (trim.getZ(i) === sign) lettering++
    if (trim.getZ(i) === pane) panes++
  }
  assert.deepEqual([lettering, panes], [signs, windows])
  assert.ok(close.geometry.index.count < mesh.geometry.index.count / 2)
  const visible = close.geometry.index.array.slice()
  record.geometry.attributes.position.setY(record.first, -1)
  reduced(camera)
  assert.ok(close.geometry.index.array.every((v) => v === 0))
  record.geometry.attributes.position.setY(record.first, 0)
  reduced(camera)
  assert.deepEqual(close.geometry.index.array, visible)
  reduced(null)
  assert.equal(root.visible, false)
})
