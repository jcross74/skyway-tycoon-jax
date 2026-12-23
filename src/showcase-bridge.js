import * as T from 'three'
import { acostaNorth, acostaSouth } from './acosta.js'
import { laneCenter } from './guideways.js'
import { planSupports, crossPoint } from './viaduct-supports.js'
import { supportSite } from './support-site.js'
import { footprintIndex } from './footprints.js'

// Local s points south along SR 13. Positive offsets are on the east,
// northbound carriageway. Use exactly the same profile for moving traffic.
const [x0, z0] = acostaNorth
const angle = Math.atan2(acostaSouth[0] - x0, acostaSouth[1] - z0)
const dx = Math.sin(angle),
  dz = Math.cos(angle)
const sides = [-1, 1]
const origin = (s, x = 0) => new T.Vector3(x0 + dx * s + dz * x, 0, z0 + dz * s - dx * x)
const along = (x, z) => (x - x0) * dx + (z - z0) * dz
const across = (x, z) => (x - x0) * dz - (z - z0) * dx

export function deckHeight(s) {
  const t = T.MathUtils.clamp(Math.max((70 - s) / 283, (s - 655) / 305), 0, 1)
  // Parabolic vertical curve easing into a straight approach.
  return 21 - (20.85 * (t < 0.24 ? (t * t) / 0.48 : t - 0.12)) / 0.88
}

export function deckOffset(s, offset) {
  // The two viaducts split towards Riverside and Broad Street, leaving
  // the railway independent between the ramps. Blend surveyed tangents.
  const arc = (t, r) => (t < 0 ? 0 : t < r ? (t * t) / (2 * r) : t - r / 2)
  if (offset > 0)
    return (
      offset +
      0.064 * arc(100 - s, 55) +
      0.41 * arc(-74 - s, 72) +
      0.76 * arc(-132 - s, 62) +
      0.023 * arc(s - 665, 60) -
      0.12 * arc(s - 836, 58)
    )
  return (
    offset -
    0.09 * arc(150 - s, 50) -
    0.19 * arc(-s, 75) -
    0.54 * arc(-65 - s, 86) -
    0.04 * arc(s - 630, 65) -
    0.18 * arc(s - 790, 85)
  )
}

// Reusable PBR aggregate, with two polished tyre tracks across each 3.65m
// lane. World-distance UVs keep the grain consistent around the viaduct.
function aggregate(road = false) {
  const width = 256,
    height = 512
  const pixels = new Uint8Array(width * height * 4)
  let seed = 479
  function noise() {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296 - 0.5
  }
  const grain = Float32Array.from({ length: width * height }, noise)
  const bands = Float32Array.from({ length: width }, noise)
  for (let i = 0; i < width * height; i++) {
    const x = i % width,
      v = (Math.PI * 2 * i) / (width * height),
      u = x / width
    const tyre = Math.sin(Math.PI * 2 * u) ** 8
    const pore = grain[i] < -0.49 ? -52 : 0
    const tint = road
      ? 214 - 30 * tyre + 12 * bands[x] + 63 * grain[i]
      : 224 + 7 * bands[x] + 36 * grain[i] + 7 * Math.sin(v * 5 + u * 13) + pore
    const c = Math.min(255, Math.round(tint + Math.cos(2 * Math.PI * 7 * u + 3 * Math.sin(v * 9)) * 6))
    pixels[i * 4] = pixels[i * 4 + 1] = pixels[i * 4 + 2] = c
    pixels[i * 4 + 3] = 255
  }
  const map = new T.DataTexture(pixels, width, height)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

// Long extrusions share exact mitres, shorter fittings share a single unit
// mesh per material. Keep a few big buffers instead of a scene node per bolt.
function assemblies(scene) {
  const materials = [
    new T.MeshStandardMaterial({ vertexColors: true, map: aggregate(), roughness: 0.86 }),
    new T.MeshStandardMaterial({ vertexColors: true, map: aggregate(true), roughness: 0.78 }),
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.74, roughness: 0.33 }),
  ]
  const batches = materials.map(() => ({ positions: [], colors: [], uvs: [] }))
  const color = new T.Color()
  function strip(kind, a, b, x, y, w, h, tint, endY = y, endH = h) {
    const { positions, colors, uvs } = batches[kind]
    color.setHex(tint)
    const points = [a.at(x, y), b.at(x, endY), b.at(w, endH), a.at(w, h)]
    const u = kind === 1 ? (x - 9 * Math.sign(x)) / 3.65 : 0
    const endU = u + Math.hypot(w - x, h - y) / 3.65
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = points[i]
      positions.push(p.x, p.y, p.z)
      colors.push(color.r, color.g, color.b)
      uvs.push(i < 2 ? u : endU, (i === 0 || i === 3 ? a.s : b.s) / 7.3)
    }
  }
  function profile(a, b, points) {
    for (let i = 1; i < points.length; i++) {
      const [x, y, color, kind = 0] = points[i - 1]
      const [w, h] = points[i]
      strip(kind, a, b, x, y, w, h, color)
    }
  }
  const parts = [[], [], [], []]
  const up = new T.Vector3(0, 1, 0)
  const alongZ = new T.Vector3(0, 0, 1)
  function span(a, b, width, height, color, kind = 0) {
    const length = a.distanceTo(b)
    if (length < 1e-4) return
    const basis = Math.abs(b.y - a.y) > 0.9999 * length ? alongZ : up
    const matrix = new T.Matrix4().lookAt(b, a, basis)
    matrix.scale(new T.Vector3(width, height, length)).setPosition(a.clone().lerp(b, 0.5))
    parts[kind].push([matrix, color])
  }
  function finish() {
    batches.forEach(({ positions, colors, uvs }, i) => {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
      g.computeVertexNormals()
      const m = new T.Mesh(g, materials[i])
      m.name = ['Guideway and segmental decks', 'SR 13 pavement', 'Running beams'][i]
      m.receiveShadow = true
      m.castShadow = i !== 1
      scene.add(m)
    })
    const box = new T.BoxGeometry()
    const tube = new T.CylinderGeometry(0.5, 0.5, 1, 8).rotateX(Math.PI / 2)
    parts.forEach((set, i) => {
      const material = new T.MeshStandardMaterial(
        i === 1
          ? { metalness: 0.7, roughness: 0.32 }
          : i === 3
            ? { emissive: 0x74c7ff, emissiveIntensity: 1.8 }
            : { roughness: 0.8 },
      )
      const m = new T.InstancedMesh(i === 1 ? tube : box, material, set.length)
      m.name = ['Abutments and road paint', 'Acosta fittings', 'Expansion joints', 'Cable illumination'][i]
      set.forEach(([matrix, tint], k) => {
        m.setMatrixAt(k, matrix)
        m.setColorAt(k, color.setHex(tint))
      })
      m.receiveShadow = i !== 3
      m.castShadow = i < 2
      scene.add(m)
    })
  }
  return { span, strip, profile, finish }
}

const limestone = 0xc7bfb2,
  sidewalk = 0xaba79e,
  soot = 0x58544e
const dark = 0x202627,
  steel = 0x8b9699,
  nickel = 0xd5d9d4

function railway(hop, geo, { profile, span }) {
  const { spans, length } = hop
  // miter directions are the negation of runningPaths' normals, pointing
  // east on the bridge to match the local roadway frame.
  const dirs = spans.map(({ a, b, d }) => [(b.z - a.z) / d, (a.x - b.x) / d])
  const joins = [...spans.map((t) => t.start), length]
  const ends = joins.map((s, i) => {
    const p = spans[i]?.a || spans.at(-1).b
    const [a, b] = dirs[i - 1] || dirs[0],
      [c, d] = dirs[i] || dirs.at(-1)
    const k = 1 / (1 + a * c + b * d)
    return { x: p.x, z: p.z, nx: (a + c) * k, nz: (b + d) * k }
  })
  function frame(s) {
    const i = Math.max(
      0,
      spans.findLastIndex((t) => t.start <= s),
    )
    const a = ends[i],
      b = ends[i + 1],
      t = (s - joins[i]) / spans[i].d
    const f = (k) => T.MathUtils.lerp(a[k], b[k], t)
    const x = f('x'),
      z = f('z'),
      nx = f('nx'),
      nz = f('nz')
    return { s, at: (u, y) => new T.Vector3(x + nx * u, y, z + nz * u) }
  }
  const stations = [-50, ...joins, length + 50].map(frame)
  const deck = [
    [-5.11, 22.28, limestone],
    [5.11, 22.28, limestone],
    [5.11, 22.08, soot],
    [4.94, 22.01, 0x938e84],
    [4.94, 21.35, 0x726d63],
    [4.15, 20, 0x57524a],
    [-4.15, 20, 0x736f66],
    [-4.94, 21.35, 0x96948d],
    [-4.94, 22.01, soot],
    [-5.11, 22.08, limestone],
    [-5.11, 22.28],
  ]
  const beam = [
    // The rigid coach spans a chord. Allow the 0.80–1.36 m tyre patches
    // to sweep up to 0.18 m sideways on the bends outside San Marco.
    [-1.76, 22.28, soot],
    [-1.76, 22.47, 0x8b8580],
    [-1.45, 22.47, dark, 2],
    [-1.45, 22.91, steel, 2],
    [-1.56, 22.91, steel, 2],
    [-1.56, 23, 0x53585b, 2],
    [-0.60, 23, steel, 2],
    [-0.60, 22.91, steel, 2],
    [-0.74, 22.91, dark, 2],
    [-0.74, 22.47, 0x6a6966],
    [-0.38, 22.47, 0x292d2d, 2],
    [-0.38, 22.65, steel, 2],
    [-0.31, 22.65, 0xa8a39c],
    [-0.31, 22.96, nickel, 2],
    [-0.255, 23, 0xc6c6bc],
    [0.255, 23, nickel, 2],
    [0.31, 22.96, 0x98948e],
    [0.31, 22.65, steel, 2],
    [0.38, 22.65, dark, 2],
    [0.38, 22.47, 0x6a6966],
    [0.74, 22.47, dark, 2],
    [0.74, 22.91, steel, 2],
    [0.60, 22.91, steel, 2],
    [0.60, 23, 0x53585b, 2],
    [1.56, 23, steel, 2],
    [1.56, 22.91, steel, 2],
    [1.45, 22.91, dark, 2],
    [1.45, 22.47, 0x837e76],
    [1.76, 22.47, soot],
    [1.76, 22.28],
  ]
  const rail = (a, b, x) =>
    profile(
      a,
      b,
      beam.map(([u, ...rest]) => [x + u, ...rest]),
    )
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      b = stations[i]
    profile(a, b, deck)
    for (const side of sides) {
      rail(a, b, side * laneCenter)
      const x = side * 5
      profile(a, b, [
        [x - 0.105, 22.28, sidewalk],
        [x - 0.105, 22.69, limestone],
        [x - 0.07, 22.73, 0xd7d3c9],
        [x + 0.07, 22.73, limestone],
        [x + 0.105, 22.69, sidewalk],
        [x + 0.105, 22.28],
      ])
    }
  }
  for (const { turnout } of hop.lanes) {
    // The diagonal switch connects the two beams at Central.
    let prev
    for (const { p, q } of turnout) {
      const step = { s: 0, at: (u, y) => new T.Vector3(q.x - u * p.nx, y + 0.015, q.z - u * p.nz) }
      if (prev) {
        step.s = prev.s + Math.hypot(q.x - prev.x, q.z - prev.z)
        rail(prev, step, 0)
      }
      prev = { ...step, x: q.x, z: q.z }
    }
  }
  for (let s = -45; s < length + 49; s += 4.5) {
    const p = frame(s),
      q = frame(s + 0.05)
    span(p.at(0, 22.289), q.at(0, 22.289), 2.72, 0.015, 0x676157, 2)
    for (const side of sides) {
      const x = side * laneCenter
      span(p.at(x, 23.004), q.at(x, 23.004), 0.5, 0.012, 0x66645d, 2)
      for (const n of sides) {
        const u = x + n * 0.48
        span(p.at(u, 22.515), frame(s + 0.26).at(u, 22.515), 0.18, 0.09, 0x24282b, 2)
      }
    }
  }
  const stops = [spans[0].a, spans.at(-1).b]
  const near = geo.buildings.filter(
    ([, ring]) => ring[0][0] > -980 && ring[0][0] < 150 && ring[0][1] > -480 && ring[0][1] < 1050,
  )
  const site = supportSite(geo.roads, footprintIndex(near))
  const clear = (x, z, r) => {
    const s = along(x, z),
      x1 = across(x, z)
    if (s >= -215 && s <= 962 && Math.abs(x1 - deckOffset(s, Math.sign(x1) * 12.65)) < 11 + r) return false
    return site(x, z, r)
  }
  const piers = planSupports(
    spans.map((t) => ({ ...t, length: t.d, offset: t.start })),
    stops,
    clear,
  )
  for (const p of piers) {
    const s = along(p.x, p.z)
    if (Math.abs(across(p.x, p.z)) < 34 && s >= -172 && s <= 888) continue
    function at(offset, y) {
      const v = crossPoint(p, offset)
      return new T.Vector3(v.x, y, v.z)
    }
    for (const u of p.offsets) {
      const r = p.legScale
      span(at(u, -0.1), at(u, 18), 3 * r, 3 * r, 0xb3aea4)
      span(at(u, 0), at(u, 1), 4 * r, 4 * r, 0x777670)
      for (const h of sides) {
        span(at(u, 14), at(u + h * 2.5, 18), 1.95 * r, 1.5 * r, sidewalk)
      }
    }
    span(
      at(Math.min(-5, ...p.offsets) - 0.55, 18.65),
      at(Math.max(5, ...p.offsets) + 0.55, 18.65),
      3.4,
      2.3,
      limestone,
    )
    for (const y of sides) span(at(y * laneCenter, 19.8), at(y * laneCenter, 20), 1.8, 1.8, dark)
  }
}

// Three traffic lanes, shoulder and an outside Riverwalk on each deck.
// Five-span box-girder profile with a 192 m clear navigation span.
// https://invest.dtjax.com/poi/acosta-bridge/
// https://www.condotte1880.com/en/grandi-opere/progetto/acosta-bridge-over-the-st-johns-jacksonville-river/
const roadCuts = Array.from({ length: 166 }, (_, i) => -213 + (1173 * i) / 165)
// Exact mesh joints shared with the downtown off-ramp.
export const rampSplit = roadCuts[35], rampTaper = roadCuts[48]

function roadways(scene, { span, strip, profile }) {
  function local(s, x, y) {
    return origin(s, deckOffset(s, x)).setY(deckHeight(s) + y)
  }
  const supports = [-139, -78, -21, 43, 111, 180, 294, 486, 600, 669, 735, 760, 815, 840]
  const depth = (s) =>
    2.6 +
    5.3 * Math.max(0, 1 - Math.min(Math.abs(s - 294), Math.abs(s - 486)) / 92) ** 2 +
    1.78 * Math.max(0, 1 - Math.min(Math.abs(s - 180), Math.abs(s - 600)) / 65) ** 2
  for (const side of sides) {
    const section = (s) => ({ s, at: (x, y) => local(s, x, y) })
    const pt = (s, x, y) => local(s, side * x, y)
    const curb = (x, h) => [
      [x - 0.35, -0.03, 0x80786c],
      [x - 0.3, 0.23, 0x928e82],
      [x - 0.18, 0.49, sidewalk],
      [x - 0.14, h - 0.045, limestone],
      [x - 0.1, h, 0xddd8ce],
      [x + 0.1, h, limestone],
      [x + 0.14, h - 0.045, sidewalk],
      [x + 0.18, 0.49, 0x928e82],
      [x + 0.3, 0.23, 0x80786c],
      [x + 0.35, -0.03],
    ]
    const start = side > 0 ? 5.82 : -23.06
    const end = side > 0 ? 23.06 : -5.82
    const curbX = side * 6.28
    const cuts = roadCuts
    for (let i = 1; i < cuts.length; i++) {
      const a = section(cuts[i - 1]),
        b = section(cuts[i])
      profile(a, b, [
        [start + 0.4, -0.97, 0x8c877e],
        [start, -0.7, limestone],
        [start, 0, 0x85837d, 1],
        [end, 0, limestone],
        [end, -0.7, 0x8c877e],
        [end - 0.4, -0.97],
      ])
      const c = side * 14.1
      const da = -depth(a.s),
        db = -depth(b.s)
      strip(0, a, b, start + 0.4, -0.97, c - 5, -1.1, 0x575552)
      strip(0, a, b, c - 5, -1.1, c - 3.55, da, 0x969185, -1.1, db)
      strip(0, a, b, c - 3.55, da, c + 3.55, da, 0x787872, db, db)
      strip(0, a, b, c + 3.55, da, c + 5, -1.1, 0xa5a29a, db, -1.1)
      strip(0, a, b, c + 5, -1.1, end - 0.4, -0.97, 0x69645e)
      profile(a, b, curb(curbX, 1.1))
      if (side > 0 && a.s >= rampSplit && b.s <= rampTaper) {
        strip(0, a, b, 7.075, 0.018, 7.225, 0.018, 0xe4b455)
        continue
      }
      profile(a, b, curb(side * 19.85, 0.93))
      const sidewalkX = side * 21.58
      profile(a, b, [
        [sidewalkX - 1.46, 0, sidewalk],
        [sidewalkX - 1.46, 0.17, 0xb9b7af],
        [sidewalkX + 1.46, 0.17, sidewalk],
        [sidewalkX + 1.46, 0],
      ])
      for (const [x, color] of [
        [7.15, 0xe4b455],
        [18.15, 0xe6e4d9],
      ]) {
        strip(0, a, b, side * x - 0.075, 0.018, side * x + 0.075, 0.018, color)
      }
      for (const h of [0.44, 1.01, 1.47]) {
        const w = h > 1.4 ? 0.105 : 0.07
        span(pt(a.s, 22.86, h), pt(b.s, 22.86, h), w, w, steel, 1)
      }
    }
    for (let s = -213; s < 958; s += 3.05) {
      if (s + 3.05 < 960 && Math.round((s + 213) / 3.05) % 4 === 0) {
        for (const x of [10.825, 14.475]) {
          span(pt(s, x, 0.026), pt(s + 3.05, x, 0.026), 0.138, 0.025, 0xf7f2df, 2)
          span(pt(s - 0.2, x, 0.037), pt(s - 0.025, x, 0.037), 0.13, 0.043, nickel, 2)
        }
      }
      if (side > 0 && s >= rampSplit && s <= rampTaper) continue
      span(pt(s, 22.86, 0.17), pt(s, 22.86, 1.45), 0.1, 0.1, steel, 1)
      span(pt(s, 20.2, 0.178), pt(s, 22.77, 0.178), 0.029, 0.018, soot, 2)
    }
    for (const s of supports) {
      const h = deckHeight(s) - depth(s)
      const p = pt(s, 14.1, -deckHeight(s))
      const post = (y) => p.clone().setY(y)
      const water = s >= 111 && s <= 735
      const width = s === 294 || s === 486 ? 6.6 : 4.3
      // The southbound approach crosses the ramp fan. Carry it on a
      // portal with each leg on a surveyed verge outside the lanes.
      if (side < 0 && s >= 815) {
        const outer = origin(s, -49.5),
          inner = origin(s, 3)
        span(outer.clone(), outer.setY(h), 3.3, 3.3, sidewalk)
        span(outer.setY(h - 0.65), inner.setY(h - 0.65), 3.44, 1.44, sidewalk)
      } else if (h > 0) {
        for (const delta of [-0.34, 0.34]) {
          const pier = post(0).addScaledVector(new T.Vector3(dz, 0, -dx), delta * width)
          span(pier.clone().setY(-2), pier.setY(h), width * 0.63, width * 0.82, 0x948e83)
        }
        span(post(h - 0.55), post(h + 0.13), width * 1.26, width * 0.95, 0x777265)
        if (water) {
          span(post(-3.4), post(-0.45), width * 1.74, width * 1.52, 0x615e50)
          span(post(-0.45), post(-0.05), width * 1.64, width * 1.45, 0x928d83)
        }
      }
      span(pt(s, 6.58, 0.014), pt(s, 19.56, 0.014), 0.078, 0.018, 0x423f39, 2)
      // Bearings under the two tracks, supported by the inner deck webs.
      if (s >= -21 && s <= 760) {
        const middle = origin(s).setY(deckHeight(s) - 1.84)
        span(middle, pt(s, 12, -1.84), 2.35, 1.66, 0x8b867b)
        const y = deckHeight(s) - 1.04
        if (y < 19.85)
          span(origin(s, side * 2.7).setY(y), origin(s, side * 2.7).setY(20), 2.45, 2.45, sidewalk)
      }
    }
    // The LEDs follow existing steel catenaries, not structural stay cables.
    // https://www.rsandh.com/resources/bridge-led-lighting-design-reduces-maintenance-and-delights-the-community/
    for (let s = 22; s <= 697; s += 75) {
      const foot = origin(s, 5.88 * side)
      const post = (h) => foot.clone().setY(h)
      span(origin(s, side * 4.66).setY(21.63), post(21.63), 0.91, 0.93, 0x7a7772)
      span(post(21.52), post(22.66), 0.62, 0.62, 0xb3b1ab)
      span(post(22.66), post(34.27), 0.205, 0.205, 0x627579, 1)
      span(post(22.66), post(23.48), 0.292, 0.292, steel, 1)
      for (const h of [23.52, 31.72, 33.95]) span(post(h), post(h + 0.11), 0.323, 0.323, nickel, 1)
      span(post(34.3), post(34.41), 0.22, 0.22, nickel, 3)
      span(post(31.3), origin(s, side * 7.05).setY(32.3), 0.076, 0.076, steel, 1)
      span(post(31.85), origin(s, side * 8.07).setY(32.55), 0.125, 0.125, steel, 1)
      span(origin(s, side * 7.7).setY(32.53), origin(s, side * 8.76).setY(32.53), 0.44, 0.15, 0x727b7b)
      span(origin(s, side * 7.84).setY(32.45), origin(s, side * 8.6).setY(32.45), 0.33, 0.043, 0xf2ddb7, 3)
      if (s === 697) break
      for (let i = 0; i < 22; i++) {
        const line = (t) => origin(s + t * 75, 5.88 * side).setY(33.99 - 13 * t * (1 - t))
        const a = line(i / 22),
          b = line((i + 1) / 22)
        span(a, b, 0.053, 0.053, steel, 1)
        a.y -= 0.093
        b.y -= 0.093
        span(a, b, 0.058, 0.058, 0x7f9cba, 3)
      }
    }
  }
  // The elevated Skyway diverges from the central reservation above
  // each road split. Supports sit in the gap between the carriageways.
  for (const [s, x, u] of [
    [-165, 4, 3],
    [-119, -14, -19],
    [-72, -8, -10],
    [815, 3, -4],
    [840, 3, -5],
  ]) {
    const post = (y) => origin(s, x).setY(y)
    span(post(-0.2), post(18.9), 3.45, 3.45, sidewalk)
    span(
      origin(s, Math.min(x - 2, u - 5)).setY(19),
      origin(s, Math.max(x + 2, u + 5)).setY(19),
      3.15,
      2,
      sidewalk,
    )
  }

  if (typeof document !== 'undefined') signs(scene, span)
}

function signs(scene, span) {
  // Directional panels for the northbound fork. Backing rails are exposed
  // to southbound traffic. No font request or external texture is needed.
  const s = 140
  const at = (x, y, z = 0) => origin(s + z, x).setY(21 + y)
  for (const x of [6.29, 19.84]) {
    span(at(x, 0.91), at(x, 8.22), 0.29, 0.29, steel, 1)
    span(at(x, 0.91), at(x, 1.39), 0.43, 0.43, nickel, 1)
  }
  for (const h of [6.25, 7.95]) {
    span(at(6.28, h), at(19.9, h), 0.173, 0.173, steel, 1)
  }
  for (let i = 0; i < 12; i++) {
    const a = i % 2 === 0
    span(
      at(6.28 + i * 1.13, a ? 6.25 : 7.95),
      at(6.28 + (i + 1) * 1.13, a ? 7.95 : 6.25),
      0.08,
      0.08,
      steel,
      1,
    )
  }
  for (const [x, label, direction] of [
    [9.85, 'Riverside Ave', '↖'],
    [16.26, 'Broad St', '↑'],
  ]) {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 288
    const g = c.getContext('2d')
    g.fillStyle = '#035a42'
    g.fillRect(0, 0, 768, 288)
    g.strokeStyle = '#edf2e3'
    g.lineWidth = 7
    g.strokeRect(10, 10, 748, 268)
    g.fillStyle = '#faffee'
    g.font = 'bold 90px Arial, sans-serif'
    g.textAlign = 'center'
    g.fillText(label, 384, 128)
    g.font = 'bold 116px Arial, sans-serif'
    g.fillText(direction, 384, 245)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 8
    const m = new T.Mesh(new T.PlaneGeometry(6.1, 2.29), new T.MeshStandardMaterial({ map, roughness: 0.67 }))
    m.name = label
    m.position.copy(at(x, 7.11, 0.29))
    m.rotation.y = angle
    span(at(x - 3.055, 7.11, 0.2), at(x + 3.055, 7.11, 0.2), 0.11, 2.3, steel)
    m.receiveShadow = true
    scene.add(m)
  }
}

export function buildBridge(scene, geo, hop) {
  const kit = assemblies(scene)
  railway(hop, geo, kit)
  roadways(scene, kit)
  kit.finish()
}
