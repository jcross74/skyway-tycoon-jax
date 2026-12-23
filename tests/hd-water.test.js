import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { riverLight } from '../src/riverLight.js'
import { estuaryFinish } from '../src/hd-water.js'

test('HD reflections follow the live lens and sky while reusing the single river pass', () => {
  const scene = new T.Scene()
  const surface = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshLambertMaterial())
  const original = surface.material
  let target,
    passes = 0
  const renderer = {
    setRenderTarget(t) {
      target = t
    },
    getDrawingBufferSize(s) {
      return s.set(2560, 1600)
    },
    render(_, mirror) {
      assert.equal(surface.visible, false)
      assert.ok(mirror.position.y < 0)
      assert.ok(target.width <= 920 && target.height <= 590)
      passes++
    },
  }
  const w = {
    scene,
    surface,
    renderer,
    hdActive: true,
    hdHorizon: new T.Color(0xb0d2e9),
    w: 2560,
    h: 1600,
    scale: 28,
    follow: 'boat',
    clock: 15,
    sun: new T.DirectionalLight(),
  }
  scene.userData.hdSunDirection = new T.Vector3(0.3, 0.6, -0.7).normalize()
  const draw = riverLight(w, surface)
  const update = estuaryFinish(w)
  const lens = new T.PerspectiveCamera(38, 1.6, 1.2, 2700)
  lens.position.set(5, 8, 10)
  lens.lookAt(0, 0, 0)
  update(lens)
  const shader = {
    uniforms: {},
    vertexShader: T.ShaderLib.lambert.vertexShader,
    fragmentShader: T.ShaderLib.lambert.fragmentShader,
  }
  surface.material.onBeforeCompile(shader)
  const u = shader.uniforms
  draw(lens)
  const reflection = u.skyline.value
  assert.equal(passes, 1)
  assert.ok(reflection?.isTexture)
  assert.equal(u.riverFocal.value.x, lens.projectionMatrix.elements[0] / 2)
  assert.equal(u.riverFocal.value.y, -lens.projectionMatrix.elements[5] / 2)
  assert.deepEqual(u.riverSun.value, scene.userData.hdSunDirection)
  assert.deepEqual(u.riverHorizon.value, w.hdHorizon)
  assert.equal(u.tide.value, 15)

  w.follow = 'river'
  w.hdHorizon.setHex(0x354f76)
  w.night = 1
  w.reduce = true
  scene.userData.hdSunDirection.set(0.69, 0.3, -0.68).normalize()
  lens.fov = 52
  lens.updateProjectionMatrix()
  update(lens)
  draw(lens)
  assert.equal(passes, 2)
  assert.equal(u.skyline.value, reflection)
  assert.equal(u.tide.value, 0)
  assert.equal(u.twilight.value, 1)
  assert.deepEqual(u.riverHorizon.value, w.hdHorizon)
  assert.deepEqual(u.riverSun.value, scene.userData.hdSunDirection)
  assert.equal(u.riverFocal.value.y, -lens.projectionMatrix.elements[5] / 2)

  w.follow = 'train'
  update(lens)
  draw(lens)
  assert.equal(u.mirrorMix.value, 0)
  assert.equal(passes, 2)
  assert.equal(target, null)
  update(null)
  assert.equal(surface.material, original)
})
