import { scenicCommuter } from './scenic-commuter.js'
import * as T from 'three'
import { signBatch } from './showcase-lettering.js'

// The extract's outlines at 76 S Laura, 100 W Bay, and the service deck
// describe the two passages through this block, down to the gap beside 76.
// x runs toward Laura Street, z toward Independent Drive in this local frame.
const rotation = 0.238
const c = Math.cos(rotation),
  s = Math.sin(rotation)
const east = -Math.PI / 2,
  north = Math.PI
export const lauraPoint = (x, z) => [4 + c * x - s * z, -102 + s * x + c * z]
// Centre of the mapped 85 m tower, including the recessed entrance.
export const towerOffset = 0.75
export const lauraPlanters = [
  [21.5, -59],
  [21.5, -42],
  [21.12, -18],
  [20.96, 11],
  [8, -71.97],
  [-8, -71.97],
]
const iron = 0x292d35,
  red = 0x984e44,
  tile = 0xbe8474,
  nickel = 0xafb1b0,
  cream = 0xe4d8c5,
  night = 0x111f30

// Recessed shop bays with real space between the storefront and the
// back wall. Share the same river reflection as the tower windows.
function windows(scene, point) {
  const positions = [],
    indices = []
  function pane(x, z, width, lo, hi) {
    const start = positions.length / 3
    for (const [u, h] of [
      [-1, lo],
      [1, lo],
      [1, hi],
      [-1, hi],
    ])
      positions.push(...point(x + (u * width) / 2, h, z))
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
  }
  function finish() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const mat = new T.MeshStandardMaterial({
      color: 0x91b3c2,
      roughness: 0.1,
      metalness: 0.53,
      opacity: 0.38,
      transparent: true,
      depthWrite: false,
      envMapIntensity: 2.3,
      userData: { roadFinish: true },
    })
    const mesh = new T.Mesh(geo, mat)
    mesh.name = 'Laura Street • shop windows'
    scene.add(mesh)
  }
  return { pane, finish }
}

export function laura({
  stone,
  faceBrick,
  scene,
  site,
  box,
  profile,
  logo,
  point,
  oval,
  ribbons,
  sides,
  metal,
  pale,
}) {
  function at(x, z, turn = 0, r = 0) {
    site(...lauraPoint(x, z), r, rotation + turn)
  }
  const { sign, finish } = signBatch(scene, point, 'VyStar campus • entrance signs')
  const glass = windows(scene, point)
  const post = (x, z, w, d, b, t, color) => box(w, d, b, t, color, { x, z })
  function retail(width, bays, entry, tall = 4.6) {
    const pitch = width / bays
    post(0, -0.85, width, 1.9, 0, 0.14, 0xada898)
    post(0, -1.77, width, 0.1, 0.14, tall, 0x302f2c)
    post(0, -0.82, width, 1.96, tall - 0.13, tall, cream)
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * pitch
      const door = i === entry
      const z = door ? -0.42 : 0
      // Warm soffit, shadowed reveal and individual deep mullions.
      post(x, -1.56, pitch * 0.87, 0.2, 0.18, tall - 0.24, i % 3 ? 0x665243 : 0x463f3a)
      post(x, -1.52, pitch * 0.73, 0.23, 0.22, 0.95, 0x312e2d)
      post(x, -1.48, pitch * 0.75, 0.25, tall - 0.65, tall - 0.57, 0xffd99d)
      for (const side of sides) post(x + side * pitch * 0.48, -0.23, 0.135, 0.71, 0.06, tall, iron)
      post(x, z, pitch, 0.16, 2.78, 2.87, metal)
      post(x, z, pitch, 0.16, 0.08, 0.22, iron)
      post(x, z, 0.087, 0.14, 0.19, tall, door ? nickel : iron)
      glass.pane(x, z + 0.03, pitch - 0.18, 0.18, tall - 0.12)
      if (door) {
        post(x, -0.1, pitch, 0.76, 2.93, 3.06, iron)
        for (const side of sides) {
          post(x + side * 0.133, z + 0.17, 0.045, 0.06, 1, 1.86, 0xe2c290)
          for (const y of [1.05, 1.81]) post(x + side * 0.133, z + 0.105, 0.038, 0.14, y, y + 0.032, 0xe2c290)
        }
      }
    }
  }
  // Polished granite entry and curving stainless header at 76 South Laura.
  // https://www.bizjournals.com/orlando/news/2022/05/19/vystar-credit-union-branch-lake-county-florida.html
  // https://www.vystarcu.org/personal/resources/news/vagabond-coffee-co-opens-second-location-in-vystar-tower
  at(0, towerOffset, 0, 29)
  box(34.8, 52.5, 0, 0.1, 0xa59b90)
  box(31.1, 51.8, 0, 9.12, 0x736862, { floors: 2 })
  box(35, 52.5, 8.9, 9.85, red)
  box(35, 52.5, 9.85, 71.7, 0xb1c3d1, { floors: 17 })
  ribbons(35, 52.5, 9.85, 71.7, 17, 1.31, 0xb19081)
  for (const side of sides) {
    for (let j = -7; j <= 7; j++) post(side * 17.51, j * 3.5, 0.09, 0.071, 9.87, 71.5, metal)
    for (let j = -5; j <= 5; j++) post(j * 3.42, side * 26.28, 0.074, 0.09, 9.87, 71.5, metal)
    for (let j = -3; j <= 3; j++) post(j * 5.6, side * 26.14, 0.72, 0.74, 0.07, 9.85, red)
    for (let j = -4; j <= 4; j++) post(-17.03, j * 6.17, 0.85, 0.73, 0.07, 9.85, red)
    post(side * 17.2, 0, 0.76, 52.4, 5.02, 5.52, red)
  }
  for (let i = 0; i < 4; i++) {
    const y = 71.7 + 3.65 * i
    box(35, 52 - 7 * i, y, y + 3.65, 0x7a959e, { floors: 1 })
    box(35.6, 52.6 - 7 * i, y + 2.91, y + 3.66, pale)
  }
  for (const side of sides) {
    post(side * 17.88, 0, 0.34, 30.7, 72.14, 79.24, night)
    logo('VyStar', 27, 5.78, 18.11 * side, 75.76, 0, (side * Math.PI) / 2, '#fff')
  }
  for (const side of sides) {
    const y = 75
    post(0, side * 23.02, 27.9, 0.64, y, y + 4.46, night)
    logo('VyStar', 21.89, 4.4, 0, y + 2.23, side * 23.39, side > 0 ? 0 : Math.PI, '#efefeb')
  }
  at(17.42, towerOffset, east)
  retail(51.8, 15, 7, 5.06)
  box(52, 0.32, 5.38, 8.9, 0xc3d2da, { floors: 1 })
  for (let j = -4; j <= 4; j++) {
    if (!j) continue
    const x = j * 5.94
    box(1.25, 1.3, 0.1, 9.34, red, { x, skin: stone })
    for (const y of [1.26, 4.43, 6.82, 8.84]) post(x, 0.66, 1.24, 0.044, y, y + 0.16, tile)
  }
  post(0, 0.79, 6.59, 1.45, 4.28, 6.44, red)
  for (const side of sides) {
    const x = side * 2.72
    post(x, 0.76, 1.17, 1.56, 0.09, 4.72, red)
    post(x, 1.56, 1.16, 0.04, 2.97, 3.27, cream)
    post(x, 1.6, 0.17, 0.2, 1.95, 2.78, nickel)
    post(x, 1.73, 0.11, 0.06, 2, 2.68, 0xffe8b5)
  }
  for (const y of [4.35, 6.08]) post(0, 1.51, 6.59, 0.14, y, y + 0.105, cream)
  profile(oval(0, 0.5, 2.09, 1.76, 32), 3.03, 3.93, 0xabacab, { smooth: true })
  profile(oval(0, 0.5, 2.11, 1.78, 32), 3.91, 4, 0xd9d8d5, { smooth: true })
  for (const side of sides) post(side * 1.35, 0.68, 0.13, 1.5, 0.13, 3.12, nickel)
  post(0, 1.53, 2.72, 0.14, 0.11, 0.21, nickel)
  glass.pane(0, 1.54, 2.53, 0.21, 3.07)
  logo('VyStar', 5.08, 1.48, 0, 5.36, 1.6, 0, '#ffffff', '#163575')
  sign('76 SOUTH LAURA', 0, 3.51, 2.29, 2.4, 0.28, 0, null, '#162231')
  // The coffee counter is inside the tower lobby, inset behind glass.
  post(-8.94, -0.76, 4.17, 0.9, 0.11, 1.16, 0x7aa4b2)
  post(-8.94, -0.76, 4.36, 0.93, 1.14, 1.22, cream)
  for (let i = 0; i < 7; i++)
    post(-10.39 + 0.47 * i, -1.18, 0.24, 0.17, 1.22, 1.64, i % 2 ? 0x875637 : 0xe7d3a7)
  sign('VAGABOND', -8.94, 2.28, -0.84, 2.93, 0.57, 0, '#744124', '#ffefc4')

  // 100 W Bay. The tall buff brick piers continue past the parapet.
  // https://www.thejaxsonmag.com/article/six-food-halls-proposed-for-the-urban-core/
  // https://jaxtoday.org/2025/08/29/askjaxtdy-will-bread-board-ever-return-downtown/
  // Model the empty shopfronts without signage for the former tenants.
  at(4, -51.5, 0, 24)
  box(28, 31, 0.1, 5.1, 0x40342e)
  box(31.46, 34.9, 5, 25.78, 0xa49a8d, { floors: 6 })
  box(32, 35.65, 4.87, 6.41, 0xe8d8be)
  box(31.9, 35.62, 25.55, 26.04, 0xdcd2b6)
  box(26, 21, 26, 26.22, 0x766a62)
  box(13, 8, 26.17, 29.37, 0xb4ac98)
  box(13.3, 8.3, 29.36, 29.52, cream)
  for (const [x, z, turn, width, count] of [
    [20, -51.5, east, 35.44, 11],
    [4, -69.31, north, 32, 10],
    [-12, -51.5, -east, 35.44, 11],
    [4, -33.69, 0, 32, 10],
  ]) {
    at(x, z, turn)
    retail(width, count, Math.floor(count / 2), 4.88)
    for (let j = 0; j <= count; j++) {
      const u = (j / count - 0.5) * width
      box(0.84, 0.65, 6.28, 26.12, 0xc6986a, { x: u, z: -0.1, skin: faceBrick })
      post(u, 0.24, 0.44, 0.18, 6.26, 26.27, 0xd7b78b)
      if (j % 3 === 0 || j === count) post(u, -0.04, 0.69, 0.77, 0.1, 4.93, 0xa37767)
      if (j === count) continue
      const mid = u + (width / count) * 0.5
      post(mid, -0.22, 0.093, 0.43, 6.29, 25.87, 0x9b8b75)
      for (let f = 1; f < 6; f++) {
        const y = 6.1 + f * 3.29
        box(width / count - 0.8, 0.18, y - 0.51, y + 0.3, 0xd1af8d, { x: mid, z: -0.059, skin: faceBrick })
        post(mid, 0.07, width / count - 0.72, 0.27, y + 0.27, y + 0.364, 0xf1d6ad)
      }
    }
    post(0, 0.28, width, 0.3, 4.99, 5.16, 0xf6ebdf)
    post(0, 0.2, width, 0.34, 6.25, 6.41, 0xf6ebdf)
    if (turn === east || turn === north) {
      const dir = turn === east ? 1 : -1
      const corner = (width / 2 - 0.57) * dir
      post(corner, 0.47, 1.83, 0.89, 6.3, 11.66, 0x173368)
      for (const [i, char] of ['1', '0', '0', 'WEST', 'BAY'].entries()) {
        const y = [10.84, 9.69, 8.54, 7.49, 6.93][i]
        sign(char, corner, y, 0.929, i < 3 ? 0.95 : 1.26, i < 3 ? 1.05 : 0.41, 0, '#173368')
      }
      post(corner - dir * 5.05, 0.44, 8.31, 0.75, 8.4, 11.34, 0x143365)
      logo('VyStar', 7.81, 2.04, corner - dir * 5.05, 9.91, 0.85, 0, '#fff')
    }
  }
  // The second garage, at 61 N Laura, has a different façade. This
  // open-sided deck is the one immediately west of the two offices.
  at(-47, -24, 0, 28)
  box(38.3, 88.9, 0, 21.2, 0x29282a)
  for (let j = 0; j < 7; j++) {
    const y = 2.8 + 3.19 * j
    box(39.21, 89.71, y, y + 1.08, 0xada196)
    box(39.38, 89.83, y + 1, y + 1.12, pale)
    for (let i = -5; i <= 5; i++) post(19.25, i * 7.63, 0.24, 2.51, y - 0.26, y - 0.18, 0xffdfaa)
  }
  for (let i = -6; i <= 6; i++) post(19.46, i * 7.4, 0.42, 0.68, 0, 22.9, 0xc9b7a7)
  // Two passages and the two-window container lunch counter.
  // https://dtjax.com/blog/ribbon-cutting-celebration/
  // https://dtjax.com/poi/firstlove-brewing/
  at(-26, -32, east)
  box(6.11, 2.4, 0, 2.68, 0x086599)
  for (let j = -20; j <= 20; j++) post(j * 0.148, 1.21, 0.053, 0.076, 0.11, 2.51, 0x197cb5)
  for (const end of sides) {
    post(end * 3.02, 1.24, 0.12, 0.11, 0, 2.69, 0x003856)
    post(end * 1.46, 1.258, 2.53, 0.059, 1.07, 2.29, 0x16242c)
    post(end * 1.46, 1.35, 2.63, 0.54, 1, 1.11, 0xbbc3bf)
    post(end * 1.46, 1.68, 2.62, 0.96, 2.28, 2.35, metal)
    post(end * 1.46, 1.97, 2.24, 0.08, 2.23, 2.28, 0xffe1a2)
    post(end * 1.46, 0, 1.17, 1.17, 2.68, 3.04, metal)
  }
  for (const side of sides) {
    for (let j = 0; j < 5; j++) {
      post(side * 1.53 + (j - 2) * 0.19, 1.32, 0.149, 0.104, 1.11, 1.33, j % 2 ? 0xc5ad82 : 0xead6bc)
    }
    post(side * 1.42, 1.3, 1.18, 0.038, 1.68, 2.03, 0xa89373)
    for (let j = 0; j < 4; j++) post(side * 1.42, 1.34, 0.84, 0.027, 1.72 + j * 0.08, 1.74 + j * 0.08, night)
  }
  sign('FIRST LOVE SUBS', 0, 2.72, 1.27, 4.76, 0.61, 0, '#10283a')
  // Café tables, parasols and bands of pavers down the breezeway.
  at(0, 0)
  post(-23, -21, 10.97, 96, 0.01, 0.068, 0xb8a398)
  post(2, -30, 40, 7.63, 0, 0.075, 0xb8a398)
  for (let j = -16; j <= 6; j++) post(-23, j * 4, 10.92, 0.26, 0.068, 0.08, 0x927063)
  for (const z of [-48, -41, -22, -13, -3, 7]) {
    const x = -24.2
    profile(oval(x, z, 0.61, 0.61, 12), 0.77, 0.82, 0xab804d)
    post(x, z, 0.11, 0.11, 0.08, 2.88, iron)
    for (const side of sides) {
      post(x + side * 0.89, z, 0.51, 0.56, 0.47, 0.52, 0x99472e)
      post(x + side * 1.11, z, 0.071, 0.56, 0.41, 0.92, 0xb45939)
      for (const i of sides) post(x + side * 0.89, z + i * 0.23, 0.067, 0.054, 0.08, 0.47, iron)
    }
    if (z === -41 || z === -13 || z === 7) {
      box(2.87, 2.87, 2.35, 2.91, 0xe7d7b8, { x, z, bevel: 0.86, taper: 0.08 })
      box(2.88, 2.88, 2.23, 2.35, 0xe4c796, { x, z, bevel: 0.86 })
    }
  }

  // Brick aprons, curbs and street furniture. Leave a break in the
  // planters on the centre lines of the service passage and both doors.
  post(21.25, -51.51, 3.17, 36.7, 0.028, 0.122, 0xaf9485)
  post(20.03, -2.54, 4.98, 52.83, 0.026, 0.118, 0xb2a79b)
  post(1.58, -71.32, 41.72, 3.97, 0.03, 0.116, 0xb29d92)
  for (let j = -35; j <= 11; j++) post(21.69, j * 2, 1.73, 0.019, 0.119, 0.125, 0x867872)
  for (let j = -8; j < 10; j++) post(j * 2, -71.38, 0.028, 3.52, 0.117, 0.123, 0x806759)
  post(22.65, -48.8, 0.23, 47.6, 0.04, 0.149, pale)
  post(22.39, -4.6, 0.24, 40, 0.03, 0.139, pale)
  post(1.6, -73.25, 41.72, 0.18, 0.03, 0.136, pale)
  for (const [x, z] of lauraPlanters) {
    profile(oval(x, z, 0.63, 0.63, 12), 0.12, 0.52, iron)
    profile(oval(x, z, 0.65, 0.65, 12), 0.52, 0.59, nickel)
    profile(oval(x, z, 0.56, 0.56, 12), 0.59, 0.62, 0x604333)
    for (let i = 0; i < 10; i++) {
      const a = i * 2.4
      box(0.34, 0.31, 0.61, 0.9 + 0.16 * Math.cos(i), [0x627936, 0x658544, 0x7d9a3e][i % 3], {
        x: x + Math.sin(a) * 0.43,
        z: z + Math.cos(a) * 0.43,
        taper: 0.28,
        bevel: 0.11,
      })
    }
  }
  for (const z of [-65.8, -37, -12.2, 7]) {
    const x = 21.86
    const shaft = (w, b, t, color) => profile(oval(x, z, w, w, 10), b, t, color, { smooth: true })
    shaft(0.25, 0.1, 0.24, iron)
    shaft(0.149, 0.24, 0.95, iron)
    shaft(0.073, 0.95, 4.15, iron)
    shaft(0.14, 4.15, 4.27, nickel)
    shaft(0.21, 4.27, 4.74, 0xffe9b9)
    shaft(0.29, 4.74, 4.81, iron)
    box(0.54, 0.54, 4.8, 5.04, iron, { x, z, bevel: 0.15, taper: 0.13 })
  }
  glass.finish()
  finish()

  const visitors = new T.Group()
  for (const [outfit, x, z, bearing] of [
    [3, 20.59, -7, 0.98],
    [13, 21.32, -6.1, -2.48],
    [8, 20.36, 15, 0.48],
    [1, 21.49, -55, -0.9],
    [9, 20.91, -54.14, 2.32],
    [2, -21.75, -32, -1.61],
    [6, -20.15, -33, -1.09],
    [0, 1, -71, 1.95],
  ]) {
    const person = scenicCommuter(outfit)
    if (!person) continue
    person.position.set(...point(x, x < -15 ? 0.082 : 0.13, z))
    person.rotation.y = bearing - rotation
    visitors.add(person)
  }
  const group = new T.LOD()
  group.name = 'Laura Street • customers'
  group.position.set(4, 0, -125)
  visitors.position.copy(group.position).negate()
  group.addLevel(visitors, 0)
  group.addLevel(new T.Group(), 155)
  scene.add(group)
}
