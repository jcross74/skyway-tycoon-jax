import * as T from 'three'
import { roadWidths } from './road-widths.js'
import { supportSite } from './support-site.js'
import { footprintIndex } from './footprints.js'
import { scenicCommuter } from './scenic-commuter.js'
import { acostaNorth, acostaSouth } from './acosta.js'
import { deckOffset } from './showcase-bridge.js'

// Riverwalk Continuity, Downtown Investment Authority, pp. 10–15.
// Black acorn luminaires and banded concrete on the Northbank, curved
// paving and bent maritime luminaires on the Southbank.
const iron = 0x252d31,
  steel = 0x98a3a4,
  cream = 0xe6dfcb,
  lens = 0xffebc4
const height = 0.216
const sides = [-1, 1]

function paving(south) {
  const w = 512,
    h = 256,
    data = new Uint8Array(w * h * 4)
  let seed = 513
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const base = south ? [201, 147, 122] : [199, 191, 175]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const r = (y * w + x) * 4
      const edge = Math.min(y, h - y)
      const band = south ? (512 + x + 42 * Math.cos(y / 71)) % 512 : x
      const d = Math.min(band, w - band)
      const border = edge < 16 || d < 12
      const joint = border
        ? edge === 15 || Math.floor(d) === 12 || x % 11 === 0
        : x % 128 === 0 || y % 86 === 0
      const tint = border ? [159, 125, 95] : base
      const grain = (random() - 0.5) * 26 + (joint ? -54 : 0) + (edge < 5 ? 29 : 0)
      for (let k = 0; k < 3; k++) data[r + k] = tint[k] + grain
      data[r + 3] = 255
    }
  const map = new T.DataTexture(data, w, h)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// Physical paving has a narrow exposed fascia facing the river. Avoid
// stretching the edging on very short corners and tight marina returns.
function promenade(scene, south, edges) {
  const positions = [],
    uvs = []
  let phase = 0
  const add = (x, y, z, u, v) => {
    positions.push(x, y, z)
    uvs.push(u, v)
  }
  const section = (i, j) => {
    const edge = edges[i],
      other = edges[i + j]
    const [x, z] = j < 0 ? edge.a : edge.b
    const { dx, dz } = edge
    if (!other || other.south !== south) return { x, z, nx: -dz, nz: dx }
    const [a, b] = j < 0 ? other.b : other.a
    const dot = dx * other.dx + dz * other.dz
    if (x !== a || z !== b || dot < -0.44) return { x, z, nx: -dz, nz: dx }
    return { x, z, nx: -(dz + other.dz) / (1 + dot), nz: (dx + other.dx) / (1 + dot) }
  }
  function vertex(f, u, k) {
    const lateral = k === 0 ? -0.47 : 5.7
    add(f.x + lateral * f.nx, k === 2 ? -0.05 : height, f.z + lateral * f.nz, u, k === 0 ? 0 : 1)
  }
  for (const [i, edge] of edges.entries()) {
    if (edge.south !== south) continue
    const a = section(i, -1),
      b = section(i, 1)
    const next = phase + edge.length / 12
    // The surveyed St. Johns exterior is wound with dry land on +normal.
    for (const k of [0, 1]) {
      vertex(a, phase, k)
      vertex(a, phase, k + 1)
      vertex(b, next, k + 1)
      vertex(a, phase, k)
      vertex(b, next, k + 1)
      vertex(b, next, k)
    }
    phase = next
  }
  if (!positions.length) return
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.computeVertexNormals()
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: paving(south), roughness: 0.91 }))
  m.name = south ? 'Southbank Riverwalk' : 'Northbank Riverwalk'
  m.receiveShadow = true
  scene.add(m)
}

function furniture(scene) {
  // Split the two banks and the near streets so the river camera can
  // frustum-cull whole sets. The wire rails need no shadow pass.
  const batches = new Map()
  const unit = new T.Object3D()
  const color = new T.Color()
  const shapes = {
    box: new T.BoxGeometry(),
    post: new T.CylinderGeometry(0.5, 0.5, 1, 12),
    globe: new T.SphereGeometry(0.5, 14, 10),
  }
  const finish = new T.MeshStandardMaterial({ roughness: 0.74, metalness: 0.12 })
  function box(x, y, z, w, h, d, yaw, tint, roll = 0, kind = 'streets') {
    unit.position.set(x, y, z)
    unit.rotation.set(0, yaw, roll, 'YXZ')
    unit.scale.set(w, h, d)
    unit.updateMatrix()
    const id = (z < 400 ? 'Northbank ' : 'Southbank ') + kind
    if (!batches.has(id)) batches.set(id, [])
    batches.get(id).push([unit.matrix.clone(), tint])
  }
  function finishMeshes() {
    for (const [name, list] of batches) {
      const shape = shapes[name.split(' ').at(-1)] ?? shapes.box
      const mesh = new T.InstancedMesh(shape, finish, list.length)
      mesh.name = name
      mesh.castShadow = !name.endsWith('rails')
      mesh.receiveShadow = true
      list.forEach(([m, tint], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, color.setHex(tint))
      })
      scene.add(mesh)
    }
  }
  return { box, finishMeshes }
}

function light(box, south, index) {
  const post = (y, w, h, tint = iron) => box(0, y, 0, w, h, w, tint, 0, 'post')
  post(0.04, 0.41, 0.08)
  post(0.35, 0.32, 0.7)
  post(0.72, 0.27, 0.11)
  post(0.78, 0.22, 0.22)
  post(2.69, 0.118, 4.08)
  post(0.91, 0.18, 0.062, 0x846f4e)
  if (south) {
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) * Math.PI) / 5
      box(0.56 - 0.56 * Math.cos(a), 4.64 + 0.56 * Math.sin(a), 0, 0.37, 0.089, 0.086, iron, Math.PI / 2 - a)
    }
    box(1.12, 4.57, 0, 0.62, 0.11, 0.62, iron)
    box(1.12, 4.44, 0, 0.44, 0.15, 0.44, lens)
    box(1.12, 4.32, 0, 0.49, 0.08, 0.49, iron)
  } else {
    post(4.71, 0.24, 0.21)
    post(4.78, 0.32, 0.05)
    box(0, 5, 0, 0.43, 0.57, 0.43, lens, 0, 'globe')
    box(0, 5.245, 0, 0.51, 0.28, 0.51, iron, 0, 'globe')
    post(5.2, 0.52, 0.046)
    post(5.42, 0.107, 0.143)
  }
  if (index % 3 === 0) {
    const banner = index % 2 ? 0x0f7086 : 0x244677
    box(-0.39, 4.32, 0, 0.88, 0.048, 0.048, iron)
    box(-0.43, 3.56, 0, 0.685, 1.44, 0.036, banner)
    box(-0.43, 3.13, 0, 0.68, 0.145, 0.048, 0xd2ab68, 0.14)
    box(-0.43, 3.37, 0, 0.68, 0.078, 0.048, 0xe5ede4, 0.14)
    box(-0.43, 3.79, 0, 0.372, 0.372, 0.055, 0xffbe60, 0, 'globe')
    box(-0.43, 3.65, 0, 0.54, 0.061, 0.061, cream, -0.04)
    box(-0.43, 3.56, 0, 0.47, 0.022, 0.065, cream, -0.037)
  }
}

function bench(box) {
  for (const side of sides) {
    box(side * 0.74, 0.23, 0, 0.098, 0.46, 0.45, iron)
    box(side * 0.74, 0.59, 0.24, 0.086, 0.73, 0.085, iron)
  }
  for (const y of [0.65, 0.83]) box(0, y, 0.232, 2.09, 0.141, 0.074, 0x3d4744)
  for (const v of [-0.21, -0.07, 0.07, 0.21]) box(0, 0.49, v, 2.09, 0.074, 0.127, 0x644e3e)
  for (const u of [-0.81, 0, 0.81]) {
    box(u, 0.592, -0.15, 0.053, 0.17, 0.058, iron)
    box(u, 0.67, 0, 0.064, 0.056, 0.42, iron)
  }
  const bin = (y, d, h, tint) => box(1.79, y, 0, d, h, d, tint, 0, 'post')
  bin(0.45, 0.58, 0.87, iron)
  bin(0.12, 0.617, 0.047, 0x424d4c)
  bin(0.81, 0.617, 0.046, 0x424d4c)
  bin(0.895, 0.641, 0.068, steel)
  bin(0.933, 0.38, 0.014, 0x090c0e)
}

function walkway(scene, edges, box, clear, low) {
  const groups = []
  const wardrobe = [5, 2, 11, 7, 0, 6, 3, 1, 8, 4, 9]
  for (const {
    a: [x, z],
    dx,
    dz,
    length,
    south,
  } of edges) {
    const yaw = -Math.atan2(dz, dx)
    function at(t, v) {
      return [x + dx * t - dz * v, z + dz * t + dx * v]
    }
    function relative(t, v, extra = 0) {
      const [a, b] = at(t, v)
      const r = yaw + extra,
        c = Math.cos(r),
        s = Math.sin(r)
      return (u, y, w, width, h, d, tint, roll, kind) =>
        box(a + c * u + s * w, height + y, b - s * u + c * w, width, h, d, r, tint, roll, kind)
    }
    const rail = relative(length / 2, 0.09)
    for (const h of low ? [1.17] : [0.53, 1.17]) rail(0, h, 0, length + 0.08, 0.076, 0.074, steel, 0, 'rails')
    const count = Math.ceil(length / (low ? 5 : 3.5))
    for (let i = 0; i < count; i++)
      rail(length * (i / count - 0.5), 0.56, 0, 0.086, 1.19, 0.086, steel, 0, 'rails')
    for (let i = 0, t = 9; t < length - 5; t += low ? 38 : 24, i++) {
      // The lamp faces the water and the bench backs onto the verge.
      if (clear(...at(t, 4.98), 0.74)) light(relative(t, 4.98, Math.PI / 2), south, i)
      if (t + 11 < length && clear(...at(t + 8, 4.78), 1.86)) bench(relative(t + 8, 4.78))
    }
    if (low || length < 29) continue
    const [gx, gz] = at(length * 0.42, 1.55)
    if (
      !clear(gx, gz, 1.42) ||
      groups.some((g) => g.position.distanceToSquared(new T.Vector3(gx, height, gz)) < 79 ** 2)
    )
      continue
    if (gx < -835 || gx > 125 || groups.length >= 11) continue
    const people = new T.Group()
    for (const j of [0, 1]) {
      const outfit = wardrobe[(groups.length + j) % wardrobe.length]
      const m = scenicCommuter(outfit, groups.length * 2 + j)
      if (!m) continue
      m.position.set(j ? 0.52 : -0.52, 0, j ? 0.19 : 0)
      m.rotation.y = j ? -1.85 : 0.65
      people.add(m)
    }
    const lod = new T.LOD()
    lod.position.set(gx, height, gz)
    lod.rotation.y = yaw
    lod.name = 'Riverwalk visitors'
    lod.addLevel(people, 0)
    lod.addLevel(new T.Group(), 285)
    scene.add(lod)
    groups.push(lod)
  }
}

// Keep lamp and signal footings on a clear sidewalk. The height and arm
// length vary with the surveyed curb width. Only sufficiently wide
// three- and four-way junctions get signal heads.
function streets(roads, box, clear, low) {
  const nodes = new Map()
  const poles = []
  function fixture(x, z, dx, dz, width, signal) {
    const yaw = -Math.atan2(dz, dx)
    if (!clear(x, z, 0.42) || poles.some(([u, v]) => (u - x) ** 2 + (v - z) ** 2 < (signal ? 10 : 25) ** 2))
      return
    poles.push([x, z])
    const put = (u, y, w, h, d, tint, v = 0) =>
      box(x + u * dx - v * dz, y, z + u * dz + v * dx, w, h, d, yaw, tint)
    const top = signal ? 6.69 : 8
    put(0, 0.42, 0.45, 0.82, 0.45, iron)
    put(0, top * 0.5, 0.17, top, 0.17, iron)
    if (signal) {
      put(width * 0.38, top - 0.13, width * 0.78, 0.16, 0.16, iron)
      const lamps =
        Math.abs(dx) > Math.abs(dz) ? [0xe7452e, 0x553d18, 0x173730] : [0x512021, 0x553d18, 0x26c694]
      for (const offset of [0.26, 0.57]) {
        const t = offset * width
        put(t, top - 0.77, 0.47, 1.24, 0.34, iron)
        for (const [n, tint] of lamps.entries()) put(t, top - 0.39 - 0.38 * n, 0.27, 0.27, 0.1, tint, 0.2)
      }
    } else {
      put(1.06, top - 0.07, 2.25, 0.103, 0.106, iron)
      put(2.36, top - 0.12, 1.03, 0.16, 0.48, 0x44484a)
      put(2.36, top - 0.21, 0.91, 0.056, 0.38, lens)
    }
  }
  const lines = []
  for (const [kind, bridge, line] of roads) {
    if (bridge || kind === 'motorway' || kind === 'rail' || kind === 'trunk') continue
    const width = roadWidths[kind]
    if (!width) continue
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        [u, v] = line[i]
      const length = Math.hypot(u - x, v - z)
      if (
        !length ||
        Math.min(x, u) > 135 ||
        Math.max(x, u) < -975 ||
        Math.min(z, v) > 950 ||
        Math.max(z, v) < -360
      )
        continue
      const dx = (u - x) / length,
        dz = (v - z) / length
      lines.push({ x, z, length, dx, dz, width })
      for (const [a, b, r] of [
        [x, z, 1],
        [u, v, -1],
      ]) {
        const key = a + ',' + b
        if (!nodes.has(key)) nodes.set(key, [])
        nodes.get(key).push({ x: a, z: b, dx: r * dx, dz: r * dz, width, length })
      }
    }
  }
  for (const arms of nodes.values()) {
    if (arms.length < 3 || arms.every((a) => a.width < 14)) continue
    const edge = Math.max(...arms.map((a) => a.width / 2)) + 4
    for (const { x, z, dx, dz, length, width } of arms) {
      if (length < edge + 6 || width < 14) continue
      fixture(
        x + dx * edge - dz * (width / 2 + 1.83),
        z + dz * edge + dx * (width / 2 + 1.83),
        dz,
        -dx,
        width,
        true,
      )
    }
  }
  for (const { x, z, dx, dz, width, length } of lines) {
    const half = width / 2 + 2.06
    for (let t = 19, n = 0; t < length - 14; t += low ? 64 : 42, n++) {
      const sign = n % 2 ? 1 : -1
      fixture(
        x + t * dx - sign * dz * half,
        z + t * dz + sign * dx * half,
        sign * dz,
        -sign * dx,
        width,
        false,
      )
    }
  }
}

export function dressStreets(scene, { roads, shore, sites, geo, low, hop, isLand }) {
  const { box, finishMeshes } = furniture(scene)
  const nearby = ([x, z]) => x > -980 && x < 570 && z > -389 && z < 970
  const buildings = footprintIndex(geo.buildings.filter(([, ring]) => nearby(ring[0])))
  const clearSite = supportSite([...roads, ...geo.roads.filter(([kind]) => kind === 'rail')], buildings)
  const trunks = sites.filter(({ x, z }) => nearby([x, z]))
  const [x0, z0] = acostaNorth
  const r = Math.atan2(acostaSouth[1] - z0, acostaSouth[0] - x0)
  const c = Math.cos(r),
    s = Math.sin(r)
  function clear(x, z, radius) {
    if (!nearby([x, z]) || !isLand(x, z) || !clearSite(x, z, radius)) return false
    if (trunks.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < ((p.palm ? 0.56 : 1.35) + radius) ** 2))
      return false
    const u = c * (x - x0) + s * (z - z0),
      v = s * (x - x0) - c * (z - z0)
    if (u > -220 && u < 970 && sides.some((side) => Math.abs(v - deckOffset(u, side * 13)) < 11 + radius))
      return false
    if (
      hop.spans.some(({ a, b, d }) => {
        const t = T.MathUtils.clamp(((x - a.x) * (b.x - a.x) + (z - a.z) * (b.z - a.z)) / (d * d), 0, 1)
        return (a.x + t * (b.x - a.x) - x) ** 2 + (a.z + t * (b.z - a.z) - z) ** 2 < (7 + radius) ** 2
      })
    )
      return false
    return true
  }
  // Ignore inland ponds and the small basin off the Main Street lift.
  const main = new Set(geo.water.reduce((a, [b]) => (a.length > b.length ? a : b), []))
  const edges = []
  for (const [a, b] of shore) {
    if (!main.has(a)) continue
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2
    if (x < -885 || x > 545 || z < 45 || z > 715) continue
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 6) continue
    const dx = (b[0] - a[0]) / length,
      dz = (b[1] - a[1]) / length
    if (!isLand(x - dz * 3, z + dx * 3)) continue
    edges.push({ a, b, dx, dz, length, south: z > 415 })
  }
  for (const south of [false, true]) promenade(scene, south, edges)
  walkway(scene, edges, box, clear, low)
  streets(roads, box, clear, low)
  finishMeshes()
}
