import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three'

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildPlatform, concourseHeight } from './platform.js'
import { buildFoundations, stationFoundations } from './station-foundations.js'
import { palms } from './palms.js'
import { enamelLights } from './vehicleLights.js'
import { railScale, railLevel } from './guideways.js'
import { finishCar, coachwork, cabLights, splitCabin, numberBoard, cabIndex } from './trainFinish.js'
import { skyline } from './train-livery.js'

// One vertex-colored mesh per vehicle or station. Cloning shares the buffers
// between all stops on the network, including stops built during play.
const paint = new MeshLambertMaterial({ vertexColors: true })
const prototypes = new Map()
export function miniature(name, build) {
  if (!prototypes.has(name)) {
    const positions = [],
      colors = [],
      color = new Color()
    function triangle(a, b, c, tint) {
      positions.push(...a, ...b, ...c)
      color.setHex(tint)
      for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
    }
    function quad(a, b, c, d, tint) {
      triangle(a, b, c, tint)
      triangle(c, d, a, tint)
    }
    // In x,z plan the corners run clockwise. Join the two horizontal rings.
    function walls(bottom, top, tint) {
      for (let i = 0; i < bottom.length; i++) {
        const j = (i + 1) % bottom.length
        quad(bottom[i], top[i], top[j], bottom[j], tint)
      }
    }
    function cap(ring, tint) {
      for (let i = 2; i < ring.length; i++) triangle(ring[0], ring[i], ring[i - 1], tint)
    }
    function box(x, y, z, length, height, width, tint, angle = 0) {
      const cos = Math.cos(angle),
        sin = Math.sin(angle)
      function ring(v) {
        const pt = (dx, dz) => [x + dx * cos - v * sin, y + dx * sin + v * cos, z + dz]
        const a = length / 2,
          b = width / 2
        return [pt(-a, -b), pt(a, -b), pt(a, b), pt(-a, b)]
      }
      const top = ring(height / 2),
        bottom = ring(-height / 2)
      walls(bottom, top, tint)
      cap(top, tint)
      cap(bottom.reverse(), tint)
    }
    function beam(x, y, endX, endY, z, thickness, width, tint) {
      const dx = endX - x,
        dy = endY - y
      box((x + endX) / 2, (y + endY) / 2, z, Math.hypot(dx, dy), thickness, width, tint, Math.atan2(dy, dx))
    }

    build({ box, beam, quad, cap, walls })
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    const mesh = new Mesh(geometry, paint)
    mesh.castShadow = mesh.receiveShadow = true
    const group = new Group()
    group.name = name
    group.add(mesh)
    prototypes.set(name, group)
  }
  return prototypes.get(name).clone()
}

// Share the canopy, stairs and boarding deck. Only the comparatively small
// street-level supports vary by alignment. Bound the cache for custom stops.
const layouts = new WeakMap()
const foundations = new Set()
const fitted = new WeakSet()
export function makeStation(upgraded = false, stop, yaw = 0, site) {
  let layout
  if (stop && site) {
    let cached = layouts.get(stop)
    if (!cached || cached.yaw !== yaw || cached.site !== site) {
      cached = { yaw, site, layout: stationFoundations(stop, yaw, site) }
      layouts.set(stop, cached)
    }
    layout = cached.layout
  }
  const name = upgraded ? 'Accessible station' : 'Skyway station'
  const station = miniature(layout ? 'Raised ' + name : name, (parts) => {
    buildPlatform(parts, upgraded, !!layout)
    if (!layout) palms(parts)
  })
  if (layout) {
    const key = 'Foundations ' + name + JSON.stringify(layout)
    const lower = miniature(key, parts => buildFoundations(parts, layout, concourseHeight, upgraded))
    station.add(lower.children[0])
    station.userData.concourse = concourseHeight
    foundations.delete(key)
    foundations.add(key)
    if (foundations.size > 96) {
      const first = foundations.values().next().value
      prototypes.get(first).children[0].geometry.dispose()
      prototypes.delete(first)
      foundations.delete(first)
    }
  }
  // Keep the street clearance, and fit the upper deck and canopy to
  // the scaled train. All clones of a given station share this mesh.
  station.scale.set(railScale, 1, railScale)
  for (const {geometry} of station.children) {
    if (fitted.has(geometry)) continue
    fitted.add(geometry)
    const p = geometry.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, railLevel(p.getY(i)))
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  return station
}

// Blender uses metres. Coachwork and passengers share the original
// miniature's local coordinates. Scale the complete car at its root.
const carFrames = []
const cabinFrames = []
const doorSteps = 12
export async function loadFleet() {
  if (carFrames.length) return
  const { scene } = await new GLTFLoader().loadAsync('/skyway.glb')
  const fixed = []
  const doors = []
  scene.updateMatrixWorld(true)
  scene.traverse((mesh) => {
    // The swept blue cab replaces the former windshield and its sign.
    if (!mesh.isMesh || mesh.name === 'Windshield') return
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
    g.applyMatrix4(mesh.matrixWorld).scale(3, 3, 3)
    finishCar(mesh.name, g)
    if (mesh.name === 'DoorL' || mesh.name === 'DoorR') {
      const dir = mesh.name === 'DoorL' ? -1 : 1
      const wrap = miniature('Skyline ' + mesh.name, p => skyline(p, dir)).children[0].geometry
      doors.push({ g: mergeGeometries([g, wrap]), dx: dir * 1.83 })
    } else fixed.push(g)
  })
  if (doors.length !== 2 || !fixed.length) throw Error('Incomplete Skyway car')
  fixed.push(cabLights(miniature('Skyway coachwork', coachwork).children[0].geometry))
  const [shell, glass] = splitCabin(mergeGeometries(fixed))
  const display = cabLights(miniature('Cab display', numberBoard).children[0].geometry)
  const body = mergeGeometries([display, shell, miniature('Riverfront skyline', skyline).children[0].geometry])
  // The same merged buffers also supply the software renderer with
  // triangles. Door animation costs one pointer change per car at runtime.
  for (let i = 0; i <= doorSteps * 2; i++) {
    const side = i > doorSteps ? -1 : 1
    const fraction = (i > doorSteps ? i - doorSteps : i) / doorSteps
    const panels = doors.map(({ g, dx }) => {
      const panel = g.clone()
      const p = panel.attributes.position
      for (let j = 0; j < p.count; j++) {
        if (p.getZ(j) * side > 0) p.setX(j, p.getX(j) + fraction * dx)
      }
      return panel
    })
    // Keep the opaque panes last so an occupied car can omit them without
    // copying the train or changing the door position.
    const frame = mergeGeometries([body, ...panels, glass])
    frame.computeBoundingSphere()
    carFrames.push(frame)
    const cutaway = new BufferGeometry()
    cutaway.attributes = frame.attributes
    cutaway.boundingSphere = frame.boundingSphere
    cutaway.setDrawRange(0, frame.attributes.position.count - glass.attributes.position.count)
    cabinFrames.push(cutaway)
  }
}

// A train number needs only a small index shared by both ends and every
// door position. Reuse the entire fleet's vertex, paint and lamp buffers.
const units = new Map()
function numbered(frame, number = 102) {
  if (!frame) return
  let unit = units.get(number)
  const count = frame.attributes.position.count
  if (!unit) {
    unit = { index: cabIndex(number, count), poses: new Map() }
    units.set(number, unit)
  }
  if (!unit.poses.has(frame)) {
    const g = new BufferGeometry()
    g.attributes = frame.attributes
    g.boundingSphere = frame.boundingSphere
    g.setIndex(unit.index)
    g.setDrawRange(0, frame.drawRange.count - (count - unit.index.count))
    unit.poses.set(frame, g)
  }
  return unit.poses.get(frame)
}

export function makeTrain(scene, world, number = 102) {
  const material = world?.scene ? enamelLights(world, carFrames, 'rail') : paint
  const cars = [-1, 1].map(() => {
    const car = new Group()
    car.name = 'Skyway train'
    car.scale.setScalar(railScale)
    const shell = new Mesh(numbered(carFrames[0], number), material)
    shell.receiveShadow = true
    car.add(shell)
    scene.add(car)
    return car
  })
  return { cars, model: new Group(), number }
}

export function openDoors(train, fraction, occupied = !!train.supporters) {
  const frames = occupied ? cabinFrames : carFrames
  const step = Math.round(fraction * doorSteps)
  // The two cabs face away from one another. The platform is on the
  // same physical side of both cars, hence opposite local door banks.
  for (const [i, car] of train.cars.entries()) {
    const side = (train.doorSide || 1) * (i ? 1 : -1)
    car.children[0].geometry = numbered(frames[step && side < 0 ? doorSteps + step : step], train.number)
  }
}
