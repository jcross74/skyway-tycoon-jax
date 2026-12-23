import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene, Texture } from 'three'
import { addLandmarks } from '../src/landmarks.js'
import { footprintIndex } from '../src/footprints.js'
import { curvedPath, get, newGame, proposals } from '../src/game.js'
import { landmarkExclusions, landmarkFootprints } from '../src/landmark-footprints.js'
import { trainConflict } from '../src/train-clearance.js'
import alignments from '../src/street-alignments.json' with { type: 'json' }
import { geo } from './shoreline.js'

test('EverBank skin rolls up over the end zones and switches without rebuilding the seating', () => {
  const scene = new Scene()
  scene.userData.cityReflection = new Texture()
  scene.userData.windowLight = { value: 0 }
  addLandmarks(scene, null, geo.buildings)
  const find = (name) => scene.getObjectByName(name)
  const skin = find('EverBank • reflective canopy')
  const membrane = find('EverBank • translucent field cover')
  const towers = find('Open-air light towers')
  const terrace = find('EverBank concourse')
  for (const mesh of [skin, membrane, towers, terrace]) {
    const { position, normal } = mesh.geometry.attributes
    assert.ok(position.array.every(Number.isFinite))
    assert.ok(normal.array.every(Number.isFinite))
  }
  const p = skin.geometry.attributes.position,
    uv = skin.geometry.attributes.uv
  const hem = Array.from({ length: p.count }, (_, i) => i).filter((i) => uv.getY(i) === 0)
  assert.ok(p.getY(hem[0]) < 20)
  assert.ok(p.getY(hem[hem.length / 4]) > 55)
  assert.ok(membrane.material.transparent)
  const count = scene.children.length
  for (const [future, cutaway] of [
    [true, false],
    [false, false],
    [true, true],
    [true, false],
  ]) {
    scene.userData.stadiumDesign(future, cutaway)
    assert.equal(skin.visible, future && !cutaway)
    assert.equal(membrane.visible, skin.visible)
    assert.equal(towers.visible, !future)
    assert.equal(terrace.visible, future)
    assert.equal(scene.children.length, count)
  }
})

test('Bay Street builds as drawn with the Shipyards, new roof and Gate 1 in the survey', () => {
  const s = newGame()
  const { blocked, platform } = footprintIndex(geo.buildings, landmarkExclusions, landmarkFootprints, s)
  const site = (id) => get(s, id) || proposals.find((stop) => stop.id === id)
  for (const key of [
    'central/stadium',
    'central/arena',
    'arena/stadium',
    'eastbay/stadium',
    'central/shipyards',
  ]) {
    const [start, end] = key.split('/').map(site)
    const [trim, via] = alignments[key]
    const path = curvedPath([start, ...via.map(([x, z]) => ({ x, z })), end], trim)
    assert.ok(!platform(end, path.at(-2)), key + ' platform')
    assert.ok(!trainConflict(path, blocked), key + ' coaches')
    for (let i = 1; i < path.length; i++) assert.ok(!blocked(path[i - 1], path[i]), key + ' guideway')
  }
})
