// A local stretch of the same projected survey as the builder. The large
// St. Johns polygon includes all its islands, including those off this tile.
import * as T from 'three'
import { inParking, parking } from './showcase-parking.js'
import { bayPalms } from './showcase-bay.js'
import { lauraPlanters, lauraPoint } from './showcase-laura.js'
import { canopy, treeShade } from './showcase-canopy.js'
import { supportSite } from './support-site.js'
import { acostaNorth, acostaSouth } from './acosta.js'
import { ramp } from './showcase-ramp.js'
import { deckOffset } from './showcase-bridge.js'
import { dressStreets } from './showcase-streets.js'
import { finishGround } from './showcase-ground.js'
import { addBridges } from './bridges.js'
import { roadWidths } from './road-widths.js'
import { addRoadMesh } from './road-mesh.js'
import { bridgeTraffic } from './showcase-traffic.js'
import { addBoats } from './boats.js'
import { footprintIndex } from './footprints.js'

function randomSource() {
  let seed = 738
  return () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
}
const close = ([x, z]) => Math.abs(x + 300) < 2250 && Math.abs(z - 300) < 2250
const box = new T.Object3D()
const col = new T.Color()
function plant(mesh, i, x, y, z, w, h, l, yaw, color) {
  box.position.set(x, y, z)
  box.scale.set(w, h, l)
  box.rotation.set(0, yaw, 0)
  box.updateMatrix()
  mesh.setMatrixAt(i, box.matrix)
  mesh.setColorAt(i, col.setHex(color))
}

// Continue both Florida East Coast tracks beyond the edge of the lift bridge.
// Read their surveyed bends so the approach through LaVilla stays recognisable.
function freightApproach(scene, roads) {
  const parts = []
  for (const [kind, bridge, line] of roads) {
    if (kind !== 'rail' || bridge) continue
    const i = line.findIndex(([x, z]) => Math.hypot(x + 695, z + 30) < 4)
    if (i < 0) continue
    const path = (i === 1 ? line.slice(i) : line.slice(0, i + 1).reverse()).filter(([x]) => x > -1400)
    if (path.length < 2) continue
    const rail = new T.CatmullRomCurve3(path.map(([x, z]) => new T.Vector3(x, 0.05, z)))
    const steps = rail.getSpacedPoints(Math.ceil(rail.getLength() / 2.5))
    for (let n = 1; n < steps.length; n++) {
      const p = steps[n - 1],
        q = steps[n]
      const a = Math.atan2(q.z - p.z, q.x - p.x)
      const d = p.distanceTo(q)
      function piece(s, y, v, len, h, w, tint) {
        parts.push([
          p.x + Math.cos(a) * s - Math.sin(a) * v,
          y,
          p.z + Math.sin(a) * s + Math.cos(a) * v,
          len,
          h,
          w,
          -a,
          tint,
        ])
      }
      piece(d / 2, 0.09, 0, d + 0.14, 0.19, 4.1, 0x574f48)
      for (const side of [-1, 1]) piece(d / 2, 0.34, side * 0.76, d + 0.08, 0.14, 0.1, 0xb6aca1)
      for (let j = 0; j < 3; j++) piece(((j + 0.5) * d) / 3, 0.22, 0, 0.26, 0.15, 2.68, 0x332b25)
    }
  }
  if (!parts.length) return
  const tracks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.77 }),
    parts.length,
  )
  parts.forEach((args, i) => plant(tracks, i, ...args))
  tracks.receiveShadow = true
  scene.add(tracks)
}
function bank(scene, geo, low, hop) {
  const size = low ? 2048 : 4096
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#7b825f'
  ctx.fillRect(0, 0, size, size)
  ctx.scale(size / 4200, size / 4200)
  ctx.translate(2400, 1800)
  function trace(points) {
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
  }
  const roads = geo.roads.filter(([kind, bridge, p]) => {
    if (kind === 'rail' || !p.some(close)) return false
    // Riverside Avenue runs underneath the Acosta approaches.
    return !bridge || (kind === 'primary' && p.every(([x, z]) => x < -575 && x > -910 && z < 52 && z > -135))
  })
  // Small transition pieces between the ends of the modelled ramps
  // and the nearest surveyed approach on either bank.
  roads.push(
    [
      'motorway',
      false,
      [
        [-798, -72],
        [-825, -53],
        [-844, -24],
        [-848, -4],
        [-840, 16],
      ],
    ],
    [
      'motorway',
      false,
      [
        [-591, -189],
        [-571, -199],
        [-548, -208],
      ],
    ],
    [
      'motorway',
      false,
      [
        [-143, 900],
        [-121, 932],
      ],
    ],
    [
      'motorway',
      false,
      [
        [-96, 872],
        [-90, 901],
        [-78, 924],
      ],
    ],
  )
  // Keep the lane paint and pavement edges crisp below both trains.
  const streetGroup = addRoadMesh(
    scene,
    roads.filter(([, , p]) => p.some(([x, z]) => Math.abs(x + 330) < 1070 && Math.abs(z - 295) < 945)),
    roadWidths,
  )
  ctx.fillStyle = '#5a7439'
  for (const park of geo.parks)
    if (park[0].some(close)) {
      ctx.beginPath()
      park.forEach(trace)
      ctx.fill('evenodd')
    }
  // Sidewalks, paved streets and their center stripes share a single texture.
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const pass of [0, 1, 2]) {
    ctx.strokeStyle = ['#aea594', '#3e4145', '#ded2af'][pass]
    if (pass === 2) ctx.setLineDash([4, 7])
    for (const [kind, , points] of roads) {
      ctx.beginPath()
      ctx.lineWidth = pass === 2 ? 0.26 : roadWidths[kind] + (pass ? 0 : 5)
      trace(points)
      ctx.stroke()
    }
  }
  ctx.setLineDash([])
  const shore = []
  for (const water of geo.water)
    if (water[0].some(close)) {
      ctx.beginPath()
      water.forEach(trace)
      ctx.lineWidth = 13
      ctx.strokeStyle = '#c3b19c'
      ctx.stroke()
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fill('evenodd')
      ctx.globalCompositeOperation = 'source-over'
      for (const line of water)
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1],
            b = line[i]
          if (close(a) && close(b)) shore.push([a, b])
        }
    }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const land = new T.Mesh(
    new T.PlaneGeometry(4200, 4200),
    new T.MeshStandardMaterial({ map, alphaTest: 0.47, roughness: 0.87 }),
  )
  land.rotation.x = -Math.PI / 2
  land.position.set(-300, 0, 300)
  land.receiveShadow = true
  scene.add(land)
  const wall = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.9 }),
    shore.length,
  )
  shore.forEach(([[x, z], [a, b]], i) =>
    plant(
      wall,
      i,
      (x + a) / 2,
      -1,
      (z + b) / 2,
      Math.hypot(x - a, z - b) + 0.45,
      2.35,
      1.35,
      -Math.atan2(b - z, a - x),
      0x92887a,
    ),
  )
  wall.receiveShadow = true
  scene.add(wall)
  // Read once, before uploading. Never plant in the river or on a roadway.
  const pixels = ctx.getImageData(0, 0, size, size).data
  const random = randomSource(),
    sites = []
  // Use the same segment clearance check as the bridge supports. Include
  // elevated roads and railways that aren't part of the ground paint.
  const obstructions = geo.roads.filter(([kind, bridge, p]) => (kind === 'rail' || bridge) && p.some(close))
  // The guideway and its service walk have the same width as a local road.
  const guideway = hop.spans.map(({ a }) => [a.x, a.z])
  const end = hop.spans.at(-1).b
  guideway.push([end.x, end.z])
  const clear = supportSite(
    [...roads, ...obstructions, ['minor', true, guideway]],
    footprintIndex(geo.buildings.filter(([, line]) => line.length && close(line[0]))),
  )
  const [x0, z0] = acostaNorth,
    [x1, z1] = acostaSouth
  const angle = Math.atan2(z1 - z0, x1 - x0),
    co = Math.cos(angle),
    si = Math.sin(angle)
  const planting = new Map()
  const key = (x, z) => Math.floor(x / 12) * 1000 + Math.floor(z / 12)
  function tree(x, z, palm = false, small = false) {
    if (Math.abs(x + 300) > 1550 || Math.abs(z - 300) > 1520) return
    const p = 4 * (Math.floor(((z + 1800) * size) / 4200) * size + Math.floor(((x + 2400) * size) / 4200))
    if (pixels[p + 3] < 230 || pixels[p] < 76 || pixels[p] > 149) return
    const r = (4.3 + random() * 3.22) * (small ? 0.73 : 1)
    const variant = Math.floor(random() * 3)
    const h = key(x, z)
    for (let i = -1; i < 2; i++)
      for (let j = -1; j < 2; j++) {
        const neighbors = planting.get(h + i * 1000 + j)
        if (
          neighbors?.some(
            (t) => (x - t.x) ** 2 + (z - t.z) ** 2 < ((t.r + r) * (palm && t.palm ? 0.58 : 0.82)) ** 2,
          )
        )
          return
      }
    if (!clear(x, z, palm ? 1.7 : 3.1) || inParking(x, z)) return
    const u = (x - x0) * co + (z - z0) * si,
      v = (x - x0) * si - (z - z0) * co
    if (u > -225 && u < 972 && [-1, 1].some((side) => Math.abs(v - deckOffset(u, side * 13)) < 16)) return
    if (u > -150 && u < 80 && v > 0 && v < deckOffset(u, u < -90 ? 56 : 43)) return
    const item = { x, z, r, palm, variant }
    sites.push(item)
    if (!planting.has(h)) planting.set(h, [])
    planting.get(h).push(item)
  }
  for (const [kind, , points] of roads) {
    if (kind === 'motorway' || kind === 'trunk') continue
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [a, b] = points[i],
        len = Math.hypot(a - x, b - z)
      for (let t = 8; t < len - 4; t += 14 + random() * 16) {
        const off = (roadWidths[kind] / 2 + 6.8) * (random() > 0.5 ? 1 : -1)
        const u = x + ((a - x) * t - (b - z) * off) / len,
          v = z + ((b - z) * t + (a - x) * off) / len
        if ((Math.abs(u + 320) < 810 && Math.abs(v - 273) < 815) || random() < 0.26)
          tree(u, v, random() < 0.22)
      }
    }
  }
  for (const [[x, z], [a, b]] of shore) {
    const len = Math.hypot(a - x, b - z)
    for (let d = 5; d < len; d += 13.5) {
      for (const side of [-10, 10])
        tree(x + ((a - x) * d - (b - z) * side) / len, z + ((b - z) * d + (a - x) * side) / len, true)
    }
  }
  // Break up the lawns around the rail yards. Keep the platforms, streets,
  // tracks and building footprints clear of new vegetation.
  for (let i = 0; i < 510; i++) {
    const x = -691 - random() * 656,
      z = 44 - random() * 513
    tree(x, z)
  }
  // Loose groups beside the approaches and in parks, with open stretches
  // along the river where passengers can see through to the buildings.
  for (let i = 0; i < 650; i++) {
    const x = -1300 + random() * 2110,
      z = -685 + random() * 1890
    if (z < 120 && x < -505 && x > -685 && z > -210) continue
    for (let j = 0; j < 3; j++) tree(x + random() * 31, z + random() * 28, random() < 0.17, j === 2)
  }
  // Filter after placement to preserve the spacing of nearby trees.
  // The building extract omits entrance steps, service lanes and arcades.
  for (let i = sites.length - 1; i >= 0; i--) {
    const { x, z } = sites[i]
    const theatreDrive = x > -282 && x < -190 && z > -74 && z < -33
    const plazaWalk = Math.abs(x + 125) < 6 && z > -36 && z < 53
    const bayWalk = Math.abs(x + 203) < 11 && z > -270 && z < -243
    const hotelDrive = x > -222 && x < -158 && z > -84 && z < -62
    const breezeway = x > -18 && x < 0 && z > -181 && z < -102
    const eastBay = x > 317 && x < 386 && z > -155 && z < -96
    if (eastBay || theatreDrive || plazaWalk || bayWalk || hotelDrive || breezeway) sites.splice(i, 1)
  }
  // Short ornamental trees in planters along Laura and Bay streets.
  for (const [u, v] of lauraPlanters) {
    const [x, z] = lauraPoint(u, v)
    sites.push({ x, z, r: 1.84, palm: false, variant: 1 })
  }
  for (const [i, [x, z]] of bayPalms.entries())
    sites.push({ x, z, r: i ? 4.26 : 3.71, palm: true, variant: i % 3 })
  const isLand = (x, z) => {
    const col = Math.floor(((x + 2400) * size) / 4200),
      row = Math.floor(((z + 1800) * size) / 4200)
    return row >= 0 && col >= 0 && row < size && col < size && pixels[(row * size + col) * 4 + 3] > 180
  }
  dressStreets(scene, { roads, shore, sites, geo, low, hop, isLand })
  finishGround(land, streetGroup, { geo, roads })
  freightApproach(scene, geo.roads)
  treeShade(ctx, sites)
  return canopy(scene, sites, random, low)
}

export function buildBanks(scene, geo, low, assets, hop) {
  const wind = bank(scene, geo, low, hop)
  const group = new T.Group()
  addBridges(group, geo)
  for (const child of [...group.children]) {
    if (child.name === 'Main Street lift and FEC railway' || child.name === 'Fuller Warren Bridge') {
      scene.add(child)
      child.castShadow = false
      child.material = new T.MeshStandardMaterial({ color: 0xb4bcc6, metalness: 0.23, roughness: 0.57 })
    }
  }
  const river = { scene }
  addBoats(river)
  const hull = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.17, roughness: 0.36 })
  for (const { boat } of river.boats) {
    const mesh = boat.children[0]
    mesh.geometry = mesh.geometry.clone()
    mesh.material = hull
  }
  const moveCars = bridgeTraffic(scene, assets, randomSource())
  ramp(scene, geo)
  parking(scene)
  return (time, camera) => {
    river.moveBoats(time + 14)
    for (const { boat } of river.boats) boat.position.y -= 1.5
    moveCars(time, camera)
    wind(time, camera)
  }
}
