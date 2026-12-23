import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { concreteFinish } from '../src/hd-concrete.js'
import { platformFinish } from '../src/hd-platforms.js'
import { platformPaint } from '../src/vehicleLights.js'
import { viaduct } from '../src/viaduct.js'
import { makeStation } from '../src/models.js'
import { supportSite } from '../src/support-site.js'
import { newGame } from '../src/game.js'

test('concrete shares maps across the deck, piers and station without displacing night lights', async (t) => {
  const textures = new Map()
  t.mock.method(T.TextureLoader.prototype, 'loadAsync', async (path) => {
    const bytes = await readFile(new URL('../public' + path, import.meta.url))
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP')
    const tile = new T.Texture()
    textures.set(path, tile)
    return tile
  })
  const scene = new T.Scene()
  scene.userData.windowLight = { value: 0.85 }
  const world = { scene, hdActive: true, stations: new Map(), sun: new T.DirectionalLight() }
  const station = makeStation(
    false,
    { x: 0, z: 0 },
    0,
    supportSite([
      [
        'primary',
        false,
        [
          [0, -150],
          [0, 150],
        ],
      ],
    ]),
  )
  station.children[0].material = platformPaint(world)
  world.stations.set('central', station)
  world.deck = viaduct(scene, newGame())
  const platforms = platformFinish(world)
  const concrete = await concreteFinish(world)
  const camera = new T.PerspectiveCamera()
  const piers = world.deck.getObjectByName('Skyway piers')
  const track = world.deck.getObjectByName('Skyway guideway')
  const targets = [piers, track, ...station.children]
  const original = targets.map((mesh) => mesh.material)
  assert.equal(targets.length, 4)
  platforms(camera)
  concrete(camera)
  for (const mesh of targets) {
    const shader = { ...T.ShaderLib.lambert, uniforms: {} }
    mesh.material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.tFormwork.value, textures.get('/hd-concrete-formwork.webp'))
    assert.equal(shader.uniforms.tSmoothCast.value, textures.get('/hd-concrete-smooth.webp'))
    assert.match(shader.vertexShader, /instanceMatrix \* castPoint/)
    assert.match(shader.fragmentShader, /textureGrad\(tSmoothCast/)
    if (mesh === station.children[0]) {
      assert.equal(shader.uniforms.evening, scene.userData.windowLight)
      assert.match(shader.fragmentShader, /finishStructure\(diffuseColor/)
    }
  }
  assert.equal(piers.material, track.material)
  world.deck = viaduct(scene, newGame())
  platforms(camera)
  concrete(camera)
  assert.equal(piers.material, original[0])
  const rebuilt = world.deck.getObjectByName('Skyway guideway')
  assert.notEqual(rebuilt.material, original[1])
  platforms(null)
  concrete(null)
  assert.equal(rebuilt.material, original[1])
  targets.forEach((mesh, i) => assert.equal(mesh.material, original[i]))
})

test('one missing tile leaves the existing finish intact and releases its partner', async (t) => {
  const texture = new T.Texture()
  const dispose = t.mock.method(texture, 'dispose')
  t.mock.method(T.TextureLoader.prototype, 'loadAsync', async (path) => {
    if (path.endsWith('smooth.webp')) throw Error('missing tile')
    return texture
  })
  const update = await concreteFinish({ hdActive: true, deck: new T.Group() })
  update(new T.PerspectiveCamera())
  update(null)
  assert.equal(dispose.mock.callCount(), 1)
})
