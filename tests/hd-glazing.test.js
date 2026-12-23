import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cityMaterials, splitDistricts } from '../src/city-facades.js'
import { updateGlass } from '../src/hd-glazing.js'

test('the city and landmarks share continuous sunlight and switch back to planning glass without recompile', (t) => {
  const scene = new T.Scene()
  const world = { scene, gold: 0.68, sun: new T.DirectionalLight() }
  const sky = new T.Texture()
  let ready
  const loader = t.mock.method(T.TextureLoader.prototype, 'load', (_, done) => {
    ready = done
    return sky
  })
  const city = cityMaterials(scene)
  const batches = [city.facade, city.landmark(new T.MeshLambertMaterial({ vertexColors: true }))]
  const shaders = batches.map((material) => {
    const shader = { ...T.ShaderLib.lambert, uniforms: {} }
    material.onBeforeCompile(shader)
    // vViewPosition is supplied by Three's Lambert chunk. Keep the added
    // functions below the varying declaration and above main.
    const src = shader.fragmentShader
    assert.match(
      src,
      /#include <lights_lambert_pars_fragment>[\s\S]*vec3 glassImage\([\s\S]*void main\(\) \{/,
    )
    assert.equal(src.match(/officeWindow\(/g)?.length, 2)
    assert.equal(shader.uniforms.uReflection.value, sky)
    assert.equal(shader.uniforms.uWindowLight, scene.userData.windowLight)
    return shader
  })
  const { facadeSun, uReflectionReady } = shaders[0].uniforms
  assert.equal(uReflectionReady.value, 0)
  ready()
  assert.equal(uReflectionReady.value, 1)
  assert.equal(loader.mock.callCount(), 1)
  scene.userData.loadOfficeInteriors()
  scene.userData.loadOfficeInteriors()
  assert.equal(loader.mock.callCount(), 2)
  assert.equal(loader.mock.calls[1].arguments[0], '/hd-offices.webp')
  assert.equal(shaders[0].uniforms.uRoomsReady.value, 0)
  ready()
  assert.equal(shaders[1].uniforms.uRoomsReady.value, 1)
  assert.equal(facadeSun, shaders[1].uniforms.facadeSun)
  assert.equal(facadeSun.value.w, -1)
  world.sun.position.set(3, 4, 0)
  updateGlass(world, true)
  assert.ok(Math.abs(facadeSun.value.x - 0.6) < 0.00001)
  scene.userData.hdSunDirection = new T.Vector3(0, 0.8, 0.6)
  updateGlass(world, true)
  assert.deepEqual(facadeSun.value.toArray(), [0, 0.8, 0.6, 0.68])
  updateGlass(world, false)
  assert.equal(facadeSun.value.w, -1)
  assert.ok(batches.every((material) => material.version === 0))
})

test('room heights follow the modeled opening and skip low balcony glazing', () => {
  const g = new T.BufferGeometry()
  const points = []
  for (const [base, height] of [
    [21, 1.25],
    [27, 4.8],
    [32, 13.1],
  ]) {
    points.push(0, base, 0, 0, base + height, 0, 4, base + height, 0)
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('glazing', new T.Uint8BufferAttribute(new Uint8Array(points.length / 3).fill(255), 1, true))
  splitDistricts(new T.Mesh(g), [])
  const v = g.attributes.glazingV.array
  assert.deepEqual(Array.from(v.slice(0, 3)), [-1, -1, -1])
  assert.equal(v[3] % 128, 1)
  assert.equal(v[4] % 128, 127)
  assert.equal(v[4], v[5])
  assert.equal(v[7] - v[6], 3 * 128 - 2)
  assert.equal(v.BYTES_PER_ELEMENT, 2)
})
