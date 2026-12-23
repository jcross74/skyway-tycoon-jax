import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { addRoadMesh, roadBatches } from '../src/road-mesh.js'
import { groundRoads, streetDetail } from '../src/streets.js'
import { roadWidths } from '../src/road-widths.js'
import { eastBay } from '../src/east-bay.js'
import { geo, isWater } from './shoreline.js'

test('road batches use the surveyed widths, continue dashes around bends and mark actual intersections', () => {
  const roads = [
    ['minor', 0, [[10,10],[110,10],[110,110],[110,110]]],
    ['primary', 0, [[110,10],[210,10]]],
    ['motorway', 1, [[10,10],[10,110],[110,110]]],
  ]
  const [{data}] = roadBatches(roads,roadWidths)
  assert.equal(data.length, 5*12)
  assert.deepEqual(data.slice(0,8), [10,10,1,0, 100,5.5,0,0])
  assert.deepEqual(data.slice(9,12), [1,0,11.5])
  assert.deepEqual(data.slice(12+7,12+12), [100,1,4,11.5,0])
  assert.deepEqual(data.slice(24+10,24+12), [11.5,0])
  assert.deepEqual(data.slice(36+10,36+12), [0,0])
})

test('the full road survey shares static buffers across passes and stays within culling bounds', () => {
  const roads = groundRoads(geo.roads, (x,z) => isWater({x,z}))
  assert.ok(roads.length < geo.roads.length, 'Acosta water crossing should remain clear')
  const bay = eastBay(roads)
  const group = addRoadMesh(new Scene(),roads,roadWidths,bay)
  let expected = 0, count = 0, boulevard = 0
  for (const [,,points] of roads) {
    for (let i=1; i<points.length; i++) {
      if (points[i][0] !== points[i-1][0] || points[i][1] !== points[i-1][1]) expected++
    }
  }
  assert.ok(group.children.length < expected/10)
  for (let i=0; i<group.children.length; i+=2) {
    const sidewalk = group.children[i], road = group.children[i+1]
    assert.ok(road.renderOrder >= group.children.length/2)
    assert.equal(road.material.depthWrite,false)
    assert.ok(road.material.depthTest && road.receiveShadow)
    const {segment, strip} = road.geometry.attributes
    assert.equal(segment.data, sidewalk.geometry.attributes.segment.data)
    assert.ok(segment.data.array.every(Number.isFinite))
    count += road.geometry.instanceCount
    const {center,radius} = road.geometry.boundingSphere
    for (let j=0; j<segment.count; j++) {
      const x = segment.getX(j)-center.x, z = segment.getY(j)-center.z
      const dx = segment.getZ(j)*strip.getX(j), dz = segment.getW(j)*strip.getX(j)
      const clearance = radius-strip.getY(j)-4.5
      assert.ok(Math.hypot(x,z) < clearance && Math.hypot(x+dx,z+dz) < clearance)
      if (strip.getZ(j) === 4) boulevard++
    }
  }
  assert.equal(count,expected)
  assert.equal(boulevard, [...bay.lines].reduce((n,p) => n+p.length-1,0))
})

test('Fuller Warren ground streets end at the west abutment and the opposite riverbank', () => {
  const west = ['motorway',1,[[-1683,865],[-1447,977],[-1376,1006],[-1240,1049]]]
  const east = ['motorway',1,[[-868,1154],[-529,1230],[19,1233]]]
  const span = ['motorway',1,[[ -1240,1049],[-868,1154]]]
  const result = groundRoads([west,east,span],(x,z) => isWater({x,z}))
  assert.equal(result.length,2)
  assert.equal(result[0][2].at(-1)[0],-1640)
  assert.equal(result[1][2][0][0],-445)
  assert.equal(west[2].at(-1)[0],-1240)
})

test('only the northern ramp remains on the ground beside Riverside Arts Market', () => {
  const roads = groundRoads(geo.roads, (x,z) => isWater({x,z}))
  // A north-south section through the market used to cross four painted
  // highways, including the three elevated lines over the stalls.
  const crossings = []
  for (const [kind,,points] of roads) {
    if (kind !== 'motorway') continue
    for (let i=1; i<points.length; i++) {
      const [x,z] = points[i-1], [u,v] = points[i]
      if ((x < -1480) === (u < -1480)) continue
      const at = z+(v-z)*(-1480-x)/(u-x)
      if (at >= 910 && at <= 1010) crossings.push(at)
    }
  }
  assert.equal(crossings.length, 1)
  assert.ok(crossings[0] < 930, 'the ramp must stay north of the market')
})

test('pan and zoom reuse street geometry, including in low graphics and river views', () => {
  const scene = new Scene()
  const update = streetDetail(scene,[['minor',0,[[0,0],[80,0]]]],roadWidths)
  const group = scene.getObjectByName('Jacksonville streets')
  const original = group.children[0].geometry.attributes.segment.data
  const w = {renderer:{getPixelRatio:() => 1}, low:true, scale:1}
  for (const scale of [34,4,1.16,.31,.12]) {
    update({...w, x:91/scale, scale})
    assert.ok(group.visible)
    assert.equal(group.children[0].geometry.attributes.segment.data,original)
    assert.equal(original.version,0)
  }
  update({...w,scale:.004})
  assert.equal(group.visible,false)
  update({...w,scale:.004,follow:'river'})
  assert.ok(group.visible)
})
