import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Vector3,
} from 'three'
import { sprite } from './railDetail.js'
import { project } from './game.js'

// The three Met Park fingers end at z=153.5 in the local frame in shipyards.js.
// The yacht lies across their outer heads, clear of the stadium water taxi loop.
const marina = project(30.32056, -81.64165)
const angle = 0.274,
  c = Math.cos(angle),
  s = Math.sin(angle),
  yaw = Math.PI - angle
const berth = { x: marina.x + 60 * c - 168 * s, z: marina.z + 60 * s + 168 * c }
const sides = [-1, 1]

// The accelerated service clock covers only the final approach and cast-off.
// The pilot uses the bow thruster to crab over the last few meters. Deriving
// the pose from the schedule makes loading a save and seeking to dusk identical.
export function kismetPose(minutes, homeGame) {
  const inPort = homeGame && minutes >= 420 && minutes < 1140
  const inbound = Math.max(0, Math.min(1, (630 - minutes) / 210))
  const outbound = Math.max(0, Math.min(1, (minutes - 1095) / 45))
  const along = 194 * inbound ** 1.65 + 13 * outbound ** 2
  const off = 23 * inbound ** 1.22 + 18 * outbound ** 1.5
  return {
    x: berth.x + along * c - off * s,
    z: berth.z + along * s + off * c,
    yaw,
    visible: !!inPort,
    moored: !!inPort && minutes >= 630 && minutes <= 1095,
    wake: inbound,
    departing: outbound,
  }
}

const chalk = 0xfffcf2,
  shadow = 0xb4c1ca,
  steel = 0xa2bac2
const ink = 0x141d29,
  charcoal = 0x2b394a,
  glass = 0x204153,
  light = 0xffc97c
const teak = 0xd3a676,
  gold = 0xdaae66,
  ocean = 0x31d4d5

// Batched, flat-shaded triangles shared with the compatible renderer's sprite cache.
// Local X runs from the swim platform toward the bow. Positive Z faces the dock.
function builder() {
  const positions = [],
    colors = [],
    paint = new Color()
  function tri(a, b, c, color) {
    paint.setHex(color)
    positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(paint.r, paint.g, paint.b)
  }
  function skin(lower, upper, color) {
    for (let i = 0; i < lower.length; i++) {
      const j = (i + 1) % lower.length
      tri(lower[i], upper[i], upper[j], color)
      tri(lower[i], upper[j], lower[j], color)
    }
  }
  function lid(ring, color) {
    for (let i = 1; i < ring.length - 1; i++) tri(ring[0], ring[i + 1], ring[i], color)
  }
  function box(x, y, z, l, h, d, color) {
    const band = (t) => [
      [x - l / 2, t, z - d / 2],
      [x + l / 2, t, z - d / 2],
      [x + l / 2, t, z + d / 2],
      [x - l / 2, t, z + d / 2],
    ]
    const top = band(y + h)
    skin(band(y), top, color)
    lid(top, color)
  }
  function rail(start, end, r, color) {
    const a = new Vector3(...start),
      b = new Vector3(...end)
    const axis = b.clone().sub(a).normalize()
    const u = new Vector3()
      .crossVectors(axis, Math.abs(axis.y) > 0.96 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
      .setLength(r)
    const v = new Vector3().crossVectors(u, axis)
    const section = (p) =>
      [u, v, u.clone().negate(), v.clone().negate()].map((d) => p.clone().add(d).toArray())
    skin(section(a), section(b), color)
  }
  const sphere = new IcosahedronGeometry(1, 1).attributes.position
  function dome(x, y, z, l, h, d, color) {
    const p = (i) => [x + l * sphere.getX(i), y + h * sphere.getY(i), z + d * sphere.getZ(i)]
    for (let i = 0; i < sphere.count; i += 3) tri(p(i), p(i + 1), p(i + 2), color)
  }
  function model(name, emissive = false) {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(positions, 3))
    g.setAttribute('color', new Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    positions.length = colors.length = 0
    const material = emissive
      ? new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
      : new MeshLambertMaterial({ vertexColors: true })
    const mesh = new Mesh(g, material)
    mesh.receiveShadow = !emissive
    const group = new Group()
    group.name = name
    group.rotation.y = yaw
    group.add(mesh)
    return group
  }
  return { tri, skin, lid, box, rail, dome, model }
}

// A run of stations [longitudinal position, half beam, sheer] gives both sides
// of each loft. The separate waterline and deck profiles flare at the stem.
function section(profile, height, xscale = 1, zscale = 1) {
  const side = (sign) =>
    profile.map(([x, width, rise = 0]) => [x * xscale, height + rise, sign * width * zscale])
  return side(-1).concat(side(1).reverse())
}

// 2024 Lürssen Kismet, 122 m LOA. The distinctive bowsprit, silver cat,
// stepped aft decks and dark radar mast distinguish her from the earlier yacht.
// https://www.lurssen.com/en/new-build/yachts/kismet-2024/
function buildKismet(fallback) {
  const { tri, skin, lid, box, rail, dome, model } = builder()
  const lights = builder()
  const keel = [
    [-59, 4],
    [-57, 6],
    [-52, 7],
    [-38, 7.6],
    [-10, 7.9],
    [15, 7.7],
    [31, 6.6],
    [44, 4],
    [51, 1.8],
    [54, 0.12],
  ]
  const sheer = [
    [-57, 4.9],
    [-55, 6.7],
    [-50, 7.8],
    [-38, 8.35],
    [-10, 8.5],
    [15, 8.5, 0.1],
    [31, 8.1, 0.55],
    [44, 6.4, 1.48],
    [52, 3.8, 2.4],
    [58, 0.12, 3.3],
  ]
  const float = section(keel, 0.52)
  skin(section(keel, -0.15, 0.99, 0.98), float, ink)
  skin(float, section(keel, 0.75), chalk)
  skin(section(keel, 0.75), section(sheer, 5.7), charcoal)
  skin(section(sheer, 5.7), section(sheer, 6.1), ink)
  skin(section(sheer, 6.1), section(sheer, 6.36), chalk)
  lid(section(sheer, 6.36), teak)
  box(-58.4, 0.55, 0, 5.2, 0.72, 11.3, shadow)
  box(-58.4, 1.27, 0, 5.2, 0.24, 11.35, teak)
  for (const side of sides) {
    for (let i = 0; i < 13; i++) {
      const y = 1.52 + (i + 1) * 0.373
      box(-60 + i * 0.42, y - 0.42, side * 4.7, 0.46, 0.42, 1.65, chalk)
      box(-60 + i * 0.42, y, side * 4.7, 0.45, 0.06, 1.58, teak)
    }
    rail([-60.5, 2.4, side * 5.6], [-54.5, 7.2, side * 5.6], 0.14, steel)
    for (let x = -39; x <= 28; x += 3.1) {
      const z = side * (8.34 - 0.00058 * (x + 7) ** 2)
      box(x, 3.06, z, 1.65, 1.08, 0.44, ink)
      box(x, 3.15, z + side * 0.175, 1.39, 0.84, 0.18, glass)
      if (x % 4 < 1 && (!fallback || side < 0)) lights.box(x, 3.29, z + side * 0.29, 1.15, 0.53, 0.06, light)
    }
  }

  // White deck lips, swept windows and a continuous teak rail along the terraces.
  function deck(x0, x1, b, y, forward = false) {
    const profile = [
      [x0, b * 0.45],
      [x0 + 1, b * 0.74],
      [x0 + 3, b * 0.92],
      [x0 + 7, b],
    ]
    if (forward) profile.push([23, b], [34, 7.8], [43, 6.7], [51, 4.45], [x1, 1.2])
    else profile.push([x1 - 10, b], [x1 - 5, b * 0.93], [x1 - 1, b * 0.66], [x1, b * 0.4])
    const top = section(profile, y)
    skin(section(profile, y - 0.94, 0.988, 0.975), section(profile, y - 0.7), shadow)
    skin(section(profile, y - 0.7), top, chalk)
    lid(top, teak)
    const edge = section(profile, y + 0.93, 0.998, 0.99)
    for (let i = 0; i < edge.length; i++) {
      rail(top[i], edge[i], 0.085, steel)
      rail(edge[i], edge[(i + 1) % edge.length], 0.105, chalk)
    }
  }
  function salon(a, b, width, y) {
    const base = [
      [a, width * 0.6],
      [a + 1, width * 0.86],
      [a + 4, width],
      [b - 6, width],
      [b - 2, width * 0.85],
      [b, width * 0.44],
    ]
    const top = base.map(([x, z], i) => [x - (i > 2 ? 2.1 : 0.7), z * 0.96])
    skin(section(base, y), section(base, y + 0.48), chalk)
    skin(section(base, y + 0.48), section(top, y + 2.81), glass)
    skin(section(top, y + 2.81), section(top, y + 3.14), ink)
    for (const side of sides) {
      const n = Math.floor((b - a - 11) / 3.1)
      for (let j = 0; j <= n; j++) {
        const x = a + 4 + j * 3.1,
          z = side * width
        rail([x, y + 0.4, z], [x - 1.3, y + 2.87, z * 0.96], 0.19, j % 5 === 0 ? chalk : ink)
        if ((j + Math.floor(y)) % 4 !== 2 && j > 0 && j < n - 1) {
          const p = [x + 0.37, y + 0.63, z * 1.009],
            q = [x + 2.77, y + 0.63, z * 1.009]
          const r = [x + 1.51, y + 2.63, z * 0.971],
            t = [x - 0.89, y + 2.63, z * 0.971]
          const col = j % 3 ? light : 0xffebbc
          const tint = j % 3 === 1 ? 0x36657c : 0x295264
          const pane = side > 0 ? [p, q, r, t] : [q, p, t, r]
          const [u, v, w, k] = pane.map(([x, y, z]) => [x, y, z * 0.995])
          tri(u, v, w, tint)
          tri(u, w, k, tint)
          if (side > 0) {
            lights.tri(p, q, r, col)
            lights.tri(p, r, t, col)
          } else {
            lights.tri(p, r, q, col)
            lights.tri(p, t, r, col)
          }
        }
      }
      rail([a + 8, y, side * width], [a + 1, y + 3.65, side * (width + 0.36)], 0.53, chalk)
      rail([b - 4, y, side * width], [b - 10, y + 3.65, side * (width + 0.24)], 0.37, chalk)
    }
  }
  salon(-40, 26, 7.65, 6.36)
  // Carry the dark topsides up under the helipad and into the stem.
  const forebody = [
    [21, 7.75, 0.33],
    [31, 8, 0.56],
    [44, 6.32, 1.52],
    [52, 3.76, 2.42],
    [56, 1, 3.11],
  ]
  const chine = section(forebody, 6.29)
  skin(
    chine,
    section(
      [
        [21, 7.66],
        [31, 7.68],
        [44, 6.16],
        [52, 3.56],
        [56, 1],
      ],
      9.63,
    ),
    ink,
  )
  deck(-44, 56, 8.33, 10.44, true)
  salon(-32, 24, 7.04, 10.44)
  deck(-40, 27, 7.76, 14.52)
  salon(-26, 21, 6.4, 14.52)
  deck(-34, 22, 7.2, 18.6)
  salon(-18, 16, 5.5, 18.6)
  deck(-24, 16, 6.35, 22.68)

  // Forward landing circle and jackstaff, silver leaping figure beneath the bow.
  const pad = (a) => [39 + 5.42 * Math.cos(a), 10.56, 5.42 * Math.sin(a)]
  for (let i = 0; i < 40; i++) rail(pad((i * Math.PI) / 20), pad(((i + 1) * Math.PI) / 20), 0.17, chalk)
  for (let i = 0; i < 12; i++) {
    const [x, y, z] = pad((i * Math.PI) / 6)
    lights.box(x, y + 0.16, z, 0.31, 0.1, 0.31, 0xb3f9e7)
  }
  for (const x of [37.5, 40.5]) box(x, 10.47, 0, 0.67, 0.11, 4.8, chalk)
  box(39, 10.47, 0, 3.3, 0.12, 0.63, chalk)
  rail([53, 10, 0], [61, 10.37, 0], 0.32, steel)
  rail([57, 10.2, 0], [57, 13.6, 0], 0.12, steel)
  dome(57, 13.66, 0, 0.36, 0.2, 0.2, gold)
  dome(57.8, 8.74, 0, 1.85, 0.52, 0.47, chalk)
  dome(59.4, 9, 0, 0.65, 0.58, 0.52, shadow)
  for (const side of sides) {
    rail([58.7, 8.69, side * 0.26], [60.9, 8.46, side * 0.38], 0.22, chalk)
    rail([57.2, 8.7, side * 0.29], [55.3, 7.6, side * 0.77], 0.22, steel)
  }
  // Aft infinity pool, sun pads, spa tub and open dining terraces.
  for (const [x, y, l, b] of [
    [-48, 6.37, 9, 7],
    [-30, 18.61, 4, 5],
    [10, 22.7, 4, 5],
  ]) {
    box(x, y, 0, l, 0.54, b, chalk)
    box(x, y + 0.54, 0, l - 0.7, 0.07, b - 0.7, ocean)
    if (!fallback || x !== -48) lights.box(x, y + 0.61, 0, l - 0.83, 0.015, b - 0.83, 0x2bafbd)
    for (let i = 0; i < 3; i++) box(x - l * 0.5 + 0.6 + i * 0.4, y + 0.61, 0, 0.18, 0.04, b - 1.1, 0x9bf3df)
  }
  for (const side of sides) {
    for (const [x, y, z] of [
      [-49, 6.37, 5.33],
      [-45, 6.37, 5.33],
      [-29, 18.62, 4.35],
      [9, 22.69, 4.15],
    ]) {
      box(x, y, side * z, 3, 0.4, 1.36, teak)
      box(x, y + 0.4, side * z, 3, 0.31, 1.31, chalk)
      box(x + 1.1, y + 0.71, side * z, 0.63, 0.22, 1.25, 0x4d8989)
    }
    for (const [x, y] of [
      [-37, 10.45],
      [-30, 14.53],
      [-21, 18.61],
    ]) {
      box(x, y, side * 2.1, 3.3, 0.9, 1.32, chalk)
      box(x, y + 0.9, side * 2.5, 3.3, 0.58, 0.56, shadow)
      if (side < 0) box(x, y, 0, 2.6, 0.83, 1.43, teak)
    }
    if (!fallback || side < 0)
      lights.box(14.3, 19.2, side * 5.4, 0.7, 0.5, 0.8, side > 0 ? 0x35f87c : 0xff4932)
  }
  // Black, raked radar arch and the staggered white satellite domes.
  for (const side of sides) {
    rail([0.5, 22.6, side * 3.9], [-5.4, 29, side * 1.5], 1.16, ink)
    rail([-12, 22.6, side * 3.7], [-6, 29, side * 1.5], 0.93, charcoal)
    for (const [x, y, z, r] of [
      [-10, 26, 4, 1.52],
      [-4.6, 28.4, 3.6, 1.6],
      [0.2, 25.1, 4, 1.13],
    ]) {
      box(x, 22.6, side * z, r, y - 22.6, r, ink)
      dome(x, y, side * z, r, r, r, chalk)
    }
    for (let i = 0; i < 3; i++) {
      const x = -4.7 - i * 1.4
      box(x, 29, side * 1.9, 0.125, 2 + i * 0.7, 0.125, ink)
    }
  }
  box(-6, 28.4, 0, 5.6, 0.73, 5, ink)
  rail([-5, 29, 0], [-7.5, 33.4, 0], 0.63, ink)
  box(-7.5, 33.4, 0, 0.25, 2.48, 0.25, ink)
  box(-7.1, 32.43, 0, 1.5, 0.28, 4.9, shadow)
  dome(-7.5, 35.93, 0, 0.25, 0.25, 0.25, chalk)
  lights.dome(-7.5, 35.93, 0, 0.31, 0.31, 0.31, 0xff5343)
  // Gold transom lettering, also visible in the compatible map renderer.
  const letters = [
    '06 00 03 30 03 36',
    '00 06',
    '30 00 03 33 36 06',
    '06 00 23 40 46',
    '30 00 06 36/03 33',
    '00 40/20 26',
  ]
  const offsets = [-3.48, -2.29, -1.64, -0.47, 0.91, 2.08]
  letters.forEach((glyph, i) => {
    for (const stroke of glyph.split('/')) {
      const points = stroke.split(' ').map(([u, v]) => [offsets[i] + u * 0.21, v * 0.265])
      for (let j = 1; j < points.length; j++) {
        const segment = (p, w, illuminated) => {
          const from = p(...points[j - 1]),
            to = p(...points[j])
          rail(from, to, w, gold)
          if (illuminated) lights.rail(from, to, w + 0.02, light)
        }
        segment((u, v) => [-58.22, 4.7 - v, u], 0.09, !fallback)
        for (const side of sides)
          segment(
            (u, v) => {
              const x = 36 + side * u * 1.45
              return [x, 5.55 - v * 1.17, side * (8.2 - (x - 31) * 0.132 - v * 0.135)]
            },
            0.135,
            !fallback || side < 0,
          )
      }
    }
  })
  const yacht = model('Kismet')
  const lamps = lights.model('Kismet lights', true)
  // The heads use the existing pontoons. Leave the water between them open.
  for (const x of [-58, 0, 58]) {
    box(x, 0, 13, 11, 1.8, 4, shadow)
    box(x, 1.8, 13, 11, 0.24, 4, teak)
    for (const dx of [-4, 4]) {
      box(x + dx, 0.3, 11, 0.74, 2.3, 0.9, ink)
      box(x + dx, 2.6, 11, 0.85, 0.22, 0.97, chalk)
    }
  }
  const pier = model('Met Park moorings')
  for (const side of sides) {
    rail([side * 46, 6.35, 5], [side * 54, 2.54, 11], 0.15, teak)
    rail([side * 25, 5.4, 8], [side * 4, 2.54, 11], 0.13, teak)
  }
  const lines = model('Kismet mooring lines')
  for (const side of sides) {
    for (let i = 0; i < 8; i++) {
      const a = -58 - i * 4
      rail([a, 0.21, side * (6 + i * 1.55)], [a - 3.36, 0.21, side * (7 + i * 1.55)], 0.22, 0xb6efff)
    }
  }
  const foam = model('Kismet wake', true)
  return { yacht, lamps, pier, lines, foam }
}

export function addKismet(w) {
  const models = buildKismet(w.fallback)
  for (const group of Object.values(models)) {
    group.position.set(berth.x, 0, berth.z)
    w.scene?.add(group)
  }
  w.kismet = { ...models }
  updateKismet(w)
}

export function updateKismet(w) {
  if (!w.kismet) return
  const k = w.kismet
  Object.assign(k, kismetPose(w.kismetMinutes ?? w.minutes ?? 420, w.homeGame))
  const { yacht, lamps, lines, foam } = k
  yacht.visible = k.visible
  lines.visible = k.moored
  lamps.visible = k.visible && w.night > 0.01
  foam.visible = k.visible && k.wake > 0.04 && !w.reduce
  if (!k.visible) return
  const time = w.reduce ? 0 : (w.clock ?? 0)
  yacht.position.set(k.x, 0.06 * Math.sin(time * 1.2), k.z)
  lamps.position.copy(yacht.position)
  lamps.children[0].material.opacity = w.night ?? 0
  foam.position.set(k.x + Math.sin(time * 3) * c, 0, k.z + Math.sin(time * 3) * s)
  foam.children[0].material.opacity = k.wake * 0.78
}

// The fixed heading lets the compatible renderer reuse all five depth-tested
// sprites, including the lights as a separate pass for a gradual dusk transition.
export function paintKismet(ctx, w) {
  if (!w.kismet) return
  const { pier, lines, foam, yacht, lamps } = w.kismet
  // The foam is sparse but extends 90 m from the sprite origin. Restrict
  // secondary passes to 8 px/m so all five stay inside the shared cache.
  const secondary = w.scale < 6 ? w : { scale: 5, rotation: w.rotation, pitch: w.pitch, st: w.st, ct: w.ct }
  ctx.save()
  for (const group of [pier, foam, lines, yacht, lamps]) {
    if (!group.visible) continue
    const p = w.screen(group.position, group.position.y),
      m = 92 * w.scale
    if (p.x < -m || p.x > w.w + m || p.y < -m || p.y > w.h + m) continue
    const { canvas, cy, resolution } = sprite(group, group === yacht ? w : secondary)
    const width = (canvas.width * w.scale) / resolution
    ctx.globalAlpha = group.children[0].material.opacity
    ctx.filter = group === lamps || !w.night ? 'none' : 'brightness(' + (1 - 0.5 * w.night) + ')'
    ctx.drawImage(canvas, p.x - width / 2, p.y - width / 2 - cy * w.ct * w.scale, width, width)
  }
  ctx.restore()
}
