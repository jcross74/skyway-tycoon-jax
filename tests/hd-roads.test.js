import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { addRoadMesh } from '../src/road-mesh.js'
import { roadWidths } from '../src/road-widths.js'
import { roadFinish } from '../src/hd-roads.js'
import { asphaltTile } from '../src/hd-roads-grain.js'

test('street finish preserves survey, striping and deck materials across HD changes', () => {
  const scene = new T.Scene()
  const streets = addRoadMesh(
    scene,
    [
      [
        'secondary',
        0,
        [
          [0, 0],
          [100, 0],
          [133, 41],
        ],
      ],
    ],
    roadWidths,
  )
  const deck = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), 1)
  deck.name = 'Acosta road decks'
  scene.add(deck)
  scene.userData.windowLight = { value: 0.35 }
  scene.userData.cityReflection = new T.Texture()
  const world = { scene, sun: new T.DirectionalLight(), hdActive: false }
  const update = roadFinish(world)
  const [sidewalk, road] = streets.children
  const source = road.material,
    original = deck.material
  const data = road.geometry.attributes.segment.data
  update(null)
  assert.equal(road.material, source)
  world.hdActive = true
  update(new T.PerspectiveCamera())
  const high = road.material
  assert.notEqual(high, source)
  assert.equal(sidewalk.material, high)
  assert.equal(high.depthWrite, false)
  assert.notEqual(deck.material, original)
  const shader = { ...T.ShaderLib.lambert, uniforms: {} }
  high.onBeforeCompile(shader)
  assert.match(shader.fragmentShader, /paintStreet\(\)/)
  assert.match(shader.fragmentShader, /streetFinish\(diffuseColor.rgb\)/)
  assert.equal(shader.uniforms.tRoadSky.value, scene.userData.cityReflection)
  assert.equal(shader.uniforms.roadNight, scene.userData.windowLight)
  const bridge = { ...T.ShaderLib.lambert, uniforms: {} }
  deck.material.onBeforeCompile(bridge)
  assert.equal(shader.uniforms.tAggregate.value, bridge.uniforms.tAggregate.value)
  world.hdActive = false
  update(null)
  assert.equal(road.material, source)
  assert.equal(deck.material, original)
  world.hdActive = true
  update(new T.OrthographicCamera())
  assert.equal(road.material, high)
  assert.equal(road.geometry.attributes.segment.data, data)
  assert.equal(data.version, 0)
})

test('asphalt aggregate is deterministic, tiled and mip-filtered', () => {
  const texture = asphaltTile()
  assert.equal(texture.wrapS, T.RepeatWrapping)
  assert.equal(texture.wrapT, T.RepeatWrapping)
  assert.equal(texture.minFilter, T.LinearMipmapLinearFilter)
  assert.equal(texture.generateMipmaps, true)
  assert.deepEqual(texture.image.data, asphaltTile().image.data)
  const counts = [0, 0, 0, 0]
  texture.image.data.forEach((value, i) => {
    if (value > 64) counts[i % 4]++
  })
  assert.ok(counts.every((n) => n > 0))
  assert.ok(counts[2] < counts[0] * 0.1 && counts[3] < counts[0] * 0.1)
})
