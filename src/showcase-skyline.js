// The Acosta ride uses the same metre grid as GEODATA.md. The numbered towers
// use the extract's roof heights, with setbacks and equipment modelled separately.
// See https://bankofamericatowerjax.cbre-properties.com/ and https://1independentsquare.com/
import * as T from 'three'
import { waterStreet } from './showcase-water.js'
import { bayStreet } from './showcase-bay.js'
import { laura } from './showcase-laura.js'
import { central } from './showcase-central.js'
import { prudential } from './showcase-prudential.js'
import { jacoby } from './showcase-jacoby.js'
import { architecture } from './architecture.js'
import { footprintIndex } from './footprints.js'

export function buildSkyline(scene, geo, hop, carModels) {
  const kit = architecture(scene, geo, carModels)
  const { glass, masonry, stone, frames, site, box, point, plant, logo, ribbons, offsetRing, profile,
    pale, offwhite, metal, slate, limestone, sides, exclusions, random } = kit
  // CSX, 500 Water St. Main wall 315 × 217 ft, 184 ft roof enclosure.
  // https://dia.jacksonville.gov/cms/getattachment/14ba5d7c-d6af-44de-811c-d6fbb7c5edd7/CSX-Appeal
  site(-389, 54, 51, -0.3)
  box(116, 57, -0.06, 0.3, 0x978c81, { bevel: 4 })
  box(97, 42, 0, 6, 0xababad, { floors: 1 })
  box(96, 38, 6, 66, 0xaaa6a7, { floors: 15 })
  ribbons(96, 38, 6, 66, 15, 1.36, 0x928c84)
  for (let i = -16; i <= 16; i++) box(0.23, 38.56, 6, 66, pale, { x: i * 2.98 })
  for (const side of sides) {
    // Reveal joints between limestone panels on the shorter end walls.
    box(1.6, 39, 6, 66.5, 0x7d7569, { x: 47.6 * side })
    for (let j = -6; j <= 6; j++) {
      const panels = [0xc7bfb3, 0xd3ccc1, 0xc8c1b7, 0xbab3a7]
      const z = j * 3
      box(0.31, 2.92, 6, 66.5, panels[(j + 6) % 4], { x: 48.54 * side, z, skin: stone })
    }
    box(0.38, 6.35, 6, 66.5, 0xb9b9bb, { x: 48.74 * side, z: 10, floors: 15 })
    for (let i = 0; i <= 15; i++) {
      const y = 6 + i * 4
      box(0.47, 6.5, y, y + 0.61, pale, { x: 48.88 * side, z: 10 })
      box(0.22, 39.12, y, y + 0.1, 0x998d7d, { x: 48.71 * side })
    }
    box(75, 3.1, 0.27, 1, limestone, { z: side * 24 })
    box(74, 2.8, 1, 1.72, 0x415939, { z: side * 24 })
    box(5, 22, 0.17, 0.7, pale, { x: 55 * side })
    for (let x = -45; x < 46; x += 6) box(0.76, 1.3, 0, 6, pale, { x, z: 22 * side })
  }
  // Slightly recessed curtain wall, paired coloured spandrels and roof vents.
  for (const side of sides) {
    for (let j = 0; j < 15; j++) {
      const y = 8.58 + j * 4
      box(94, 0.28, y, y + 0.13, 0x353e46, { z: 19.24 * side })
    }
    for (let j = -23; j <= 23; j += 2) box(0.044, 0.035, 66.6, 76.45, 0xa7a8a3, { x: j, z: side * 10.51 })
    box(28, 3.6, 66.6, 68.1, 0x656b6c, { z: side * 14 })
    for (let i = 0; i < 5; i++) box(28, 4.1, 66.74 + i * 0.3, 66.86 + i * 0.3, 0x939492, { z: side * 14 })
    box(16, 7.5, 0.27, 0.55, 0xcfc5b9, { z: side * 29.75 })
    box(31, 1, 0.18, 1.15, limestone, { z: side * 31.2, x: 26 })
    box(31, 1, 0.18, 1.15, limestone, { z: side * 31.2, x: -26 })
  }
  box(99, 47, 5.4, 6.3, pale)
  box(98, 39, 65.6, 66.6, pale)
  box(56, 21, 66.6, 76.5, 0xced0c8)
  box(56.5, 21.5, 76.5, 76.9, pale)
  for (const side of sides) {
    logo('CSX', 17.6, 6.7, -6.5 * side, 71.5, side * 10.56, side > 0 ? 0 : Math.PI, '#0d3965')
    // Repeat the wordmark on the end cap for readability from the train.
    logo('CSX', 16.5, 6.4, side * 28.14, 71.5, 0, (side * Math.PI) / 2, '#0d3965')
    // Low hood, cab and locomotive trucks on the second LED panel.
    box(14, 0.13, 70.6, 72.7, 0x163e69, { x: 9 * side, z: side * 10.58 })
    box(3, 0.16, 72.7, 73.55, 0x163e69, { x: 13 * side, z: side * 10.58 })
    box(2.9, 0.21, 71.5, 72.2, 0xeaa52d, { x: 14.5 * side, z: side * 10.58 })
    for (const axle of [5, 13]) box(3.8, 0.14, 69.95, 70.61, slate, { x: axle * side, z: side * 10.58 })
  }

  jacoby(kit)

  // Bank of America. Chamfered granite shaft and the stepped, fluted crown.
  site(22, -227, 32)
  box(46, 45, 0, 16, 0x748998, { bevel: 6, floors: 3 })
  box(42, 42, 16, 157, 0x97a6b8, { bevel: 7, floors: 36 })
  ribbons(42, 42, 16, 157, 36, 0.42, slate, 7)
  for (const s of sides) {
    for (let x = -13; x <= 13; x += 2.6) {
      box(0.46, 0.8, 16, 157, metal, { x, z: 21 * s })
      box(0.8, 0.46, 16, 157, metal, { z: x, x: 21 * s })
    }
    for (const k of sides) {
      box(1.65, 2.1, 0, 159, 0x90969e, { x: 14 * k, z: s * 20.9 })
      box(2.1, 1.65, 0, 159, 0x90969e, { z: 14 * k, x: s * 20.9 })
    }
  }
  for (let i = 0; i < 5; i++) {
    const w = 41 - i * 6,
      y = 157 + 5.1 * i
    box(w, w, y, y + 4.6, 0xc2c9d2, { floors: 1, bevel: w * 0.17 })
    box(w + 0.5, w + 0.5, y + 4.6, y + 5.1, 0x989ba4, { bevel: w * 0.17 })
  }
  // Blue-granite corner flutes step back with the crown.
  for (let level = 0; level < 5; level++) {
    const y = 157 + 5.1 * level,
      edge = (41 - 6 * level) / 2
    for (const sign of sides) {
      for (let i = -2; i <= 2; i++) {
        const u = i * edge * 0.28
        box(0.64, 0.87, y, y + 4.63, 0x87949f, { x: u, z: edge * sign })
        box(0.87, 0.64, y, y + 4.63, 0x87949f, { z: u, x: edge * sign })
      }
    }
  }
  box(12, 12, 182.5, 188, 0x8b99a6, { taper: 0.35, bevel: 2 })

  // 1 Independent Square. Flared plinth and white corners. The former
  // Wells Fargo letters were removed in July 2024.
  // Built dimensions (American Bridge). Floors 2–8 flare from 97×167 ft
  // to 218×288 ft. Carry each of the four white piers through the rake.
  // https://www.southlandholdings.com/featured-projects/independent-square/
  site(104, -100, 49)
  box(88, 67, 0, 6, 0xbacbd2, { floors: 1 })
  const half = (y) => [25.45 + (18.45 * (31 - y)) / 25, 14.8 + (18.4 * (31 - y)) / 25]
  function plinth(y, extra) {
    const [x, z] = half(y).map((n) => n + extra)
    return [
      [-x, -z],
      [x, -z],
      [x, z],
      [-x, z],
    ].map(([a, b]) => point(a, y, b))
  }
  glass.sides(plinth(6, 0), plinth(31, 0), 0xbcd5e2, 6)
  for (let i = 0; i < 6; i++) {
    const y = 6 + (25 * i) / 6
    frames.sides(plinth(y, 0.28), plinth(y + 0.24, 0.28), 0xb6c0c3, 0)
  }
  box(50.9, 29.6, 31, 156, 0xc3e1eb, { floors: 29 })
  for (const s of sides) {
    for (const k of sides) {
      box(4.4, 4.4, 31, 158, offwhite, { x: k * 25.45, z: s * 14.8 })
      const pier = (y) => {
        const [x, z] = half(y)
        return [
          [-2.2, -2.2],
          [2.2, -2.2],
          [2.2, 2.2],
          [-2.2, 2.2],
        ].map(([u, v]) => point(k * x + u, y, s * z + v))
      }
      frames.sides(pier(6), pier(31), offwhite, 0)
    }
    for (let i = -7; i <= 7; i++) {
      box(0.32, 0.74, 31, 156, 0xafb7b7, { x: i * 3.18, z: s * 14.98 })
      if (Math.abs(i) < 5) box(0.74, 0.32, 31, 156, 0xafb7b7, { z: i * 2.88, x: s * 25.66 })
    }
    for (let i = -7; i <= 7; i++) box(0.92, 1.1, 0, 6.2, offwhite, { x: i * 5.7, z: s * 33.6 })
  }
  box(55.8, 34.5, 155.7, 156.55, 0x607887)
  box(56.1, 34.8, 156.55, 163, offwhite)
  box(52, 31, 163, 163.6, metal)
  box(20, 18, 163.6, 166, pale)
  for (const [x, z, h] of [
    [6, 0, 184],
    [-7, -4, 174],
    [-4, -4, 171],
  ]) {
    box(0.59, 0.59, 166, h, metal, { x, z })
    box(0.23, 0.23, h, h + 2, pale, { x, z })
  }

  laura(kit)
  bayStreet(kit)

  central(kit)

  // DoubleTree. The ten-storey room block faces the St. Johns, with
  // projecting individual balconies and a sundeck over the lobby.
  site(196, 597, 67, 0.079)
  box(125, 103, 0, 0.47, 0xc6b39c, { z: -24, bevel: 6 })
  box(113, 54, 0.47, 6.3, 0x89b9bf, { z: 6, floors: 1, bevel: 3 })
  box(117, 55, 6.3, 6.96, offwhite, { z: 6, bevel: 3 })
  box(115, 22, 6.96, 34.5, 0x939c9e, { z: 20, floors: 8 })
  for (let i = 0; i < 9; i++) {
    const y = 7 + 3.45 * i
    box(118, 26, y, y + 0.38, 0xe3d8c7, { z: 19 })
    if (i < 8) box(114, 0.15, y + 1.28, y + 1.43, offwhite, { z: 6.4 })
  }
  for (let i = -14; i <= 14; i++) box(0.27, 2.94, 7, 34.6, pale, { x: i * 4, z: 7.63 })
  for (const x of [-55, 1, 55]) box(5.4, 27, 0, 35.55, 0xd1c2ae, { x, z: 20 })
  box(29, 18, 35, 37.4, limestone, { z: 19 })
  box(56, 48, 0.47, 4.34, 0xc7b6a4, { z: -44, bevel: 5 })
  box(26, 12, 4.34, 4.43, 0x29899d, { z: -48, bevel: 3 })
  for (const z of [-58, -38]) for (let i = -4; i <= 4; i++) box(1.5, 3, 4.34, 4.84, offwhite, { x: i * 3, z })

  // Riverplace's prestressed concrete edge beams project past both faces
  // of the corner columns. Office glazing is recessed along all four sides.
  site(314, 627, 37, 0.088)
  box(54, 54, 0, 6, limestone)
  box(34, 34, 6, 14, 0x9dabb1, { floors: 1 })
  box(41, 41, 14, 125, 0x8fa3b8, { floors: 26 })
  // https://riverplacetower.com/property-history/
  for (let i = 1; i <= 26; i++) {
    const y = 14 + (111 * i) / 26
    for (const s of sides) {
      box(44.6, 1.32, y - 1.35, y, pale, { z: 21.48 * s })
      box(1.32, 44.6, y - 1.35, y, pale, { x: 21.48 * s })
    }
  }
  for (let i = -5; i <= 5; i++) {
    box(0.23, 41.45, 14, 125, 0x576071, { x: i * 3.47 })
    box(41.45, 0.23, 14, 125, 0x576071, { z: i * 3.47 })
  }
  for (const s of sides) {
    for (const k of sides) {
      box(2.2, 3.5, 6, 132, pale, { x: s * 17, z: k * 21 })
      box(3.5, 2.2, 6, 132, pale, { x: s * 21, z: k * 17 })
    }
    logo('Ameris Bank', 29, 5, 0, 128.5, s * 22.1, s > 0 ? 0 : Math.PI, '#23558c')
  }
  box(44, 44, 125, 132, pale)
  plant(45, 45, 132)

  for (const [x, z, h, levels] of [
    [444, 643, 99, 23],
    [510, 652, 132, 32],
  ]) {
    site(x, z, 34, 0.04)
    box(52, 66, 0, 19, 0xd6c8ba, { floors: 5, skin: masonry })
    box(32, 56, 19, h - 6, 0xdce8ed, { floors: levels, bevel: 7 })
    ribbons(36, 59, 19, h - 6, levels, 0.55, offwhite, 8)
    for (const s of sides) {
      box(4, 57.5, 19, h - 2, offwhite, { x: s * 6 })
      box(34, 8, 19, h - 3, pale, { z: s * 10 })
    }
    box(27, 42, h - 6, h, limestone, { bevel: 8 })
    box(28, 43, h - 0.7, h, offwhite, { bevel: 8 })
  }

  prudential(kit)

  // Gensler's FIS riverfront headquarters. The blue glass wraps the
  // southern face as one arc, with a narrow silver rim at each slab edge.
  // https://www.gensler.com/projects/fis-headquarters
  site(-1196, 507, 63, 0.83)
  const bow = Array.from({ length: 33 }, (_, i) => {
    const u = i / 16 - 1
    return [u * 47, -16.5 - 8 * (1 - u * u)]
  })
  bow.push([47, 14], [39, 21], [-39, 21], [-47, 14])
  profile(bow, 0, 7.5, 0x7697a4, { smooth: true, floors: 1 })
  profile(offsetRing(bow, 2), 7.5, 8.2, pale, { smooth: true })
  profile(bow, 8.2, 62, 0x97d0ea, { smooth: true, floors: 11 })
  const rim = offsetRing(bow, 0.57)
  for (let i = 1; i < 12; i++) {
    const y = 8.2 + (i * 53.8) / 11
    profile(rim, y - 0.43, y, pale, { smooth: true, cover: false })
  }
  profile(offsetRing(bow, 1.45), 62, 63.5, offwhite, { smooth: true })
  box(54, 19, 63.5, 66.9, metal, { z: 5, bevel: 3 })
  // A simplified rooftop mark, tangent to the outer pane of the bow.
  logo('FIS', 14.5, 6.86, 34, 58.7, -20.93, Math.PI - 0.24)

  waterStreet(kit)

  // The second row of the skyline, including 200 W Forsyth and Hyatt.
  for (const [x, z, w, d, h, f, angle, clad, skin, band] of [
    [-85, -255, 46, 57, 85, 18, 0.247, 0xb6bebf, glass, 1.57],
    [266, -165, 89, 57, 110, 22, 0.25, 0x97a5b2, glass, 1.04],
    [426, 98, 131, 37, 67, 19, 0.28, 0xe2ded9, masonry, 0.55],
    [732, 37, 47, 33, 80, 21, 0.23, 0xf4dbbc, masonry, 0.68],
    [-1523, 572, 75, 42, 87, 19, -1.19, 0x718698, glass, 0.55],
    [-322, -561, 175, 90, 42, 6, 0.25, 0xd0c2b0, masonry, 1.62],
    [-359, -213, 79, 28, 19, 5, 0.246, 0xc0b5a5, masonry, 1],
    [-253, -180, 80, 34, 24, 6, 0.246, 0x75797f, glass, 2.23],
    [-450, -318, 88, 31, 28, 7, 0.008, 0xafa095, masonry, 0.9],
  ]) {
    const bevel = Math.min(w, d) * 0.075
    site(x, z, Math.min(62, Math.hypot(w, d) * 0.51), angle)
    box(w, d, 0, h, clad, { floors: f, skin, bevel })
    ribbons(w, d, 0, h, f, band, limestone, bevel)
    for (const s of sides) {
      box(1.35, d + 0.73, 0, h + 0.38, pale, { x: s * (w * 0.5 - bevel) })
    }
    plant(w, d, h)
  }

  // Retain the mapped street wall along the two approaches. A typical
  // 5 m height in this extract means unknown. Use low-rise massing outside
  // of the measured buildings, with smaller roof plant in the foreground.
  const alignment = footprintIndex(
    hop.spans.map(({ a, b, d }) => {
      const dx = ((b.x - a.x) * 8) / d,
        dz = ((b.z - a.z) * 8) / d
      return [
        0,
        [
          [a.x - dz, a.z + dx],
          [a.x + dz, a.z - dx],
          [b.x + dz, b.z - dx],
          [b.x - dz, b.z + dx],
        ],
      ]
    }),
  )
  const brick = [0xa97f6b, 0xb8aea6, 0xc8b3a1, 0xd5cec9, 0xa79387, 0x997d74, 0xe2ded3]
  for (const [survey, ring] of geo.buildings) {
    if (ring.length < 3 || Math.abs(ring[0][0] + 300) > 1970 || Math.abs(ring[0][1] - 300) > 1970) continue
    const xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1])
    const w = Math.max(...xs) - Math.min(...xs),
      d = Math.max(...zs) - Math.min(...zs)
    const x = Math.min(...xs) + w / 2,
      z = Math.min(...zs) + d / 2
    if (exclusions.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < p.radius ** 2)) continue
    if (alignment.occupied(x, z, 0.5 * Math.max(w, d))) continue
    let area = 0
    const points = ring.map(([x, z], i) => {
      const [u, v] = ring[(i + 1) % ring.length]
      area += x * v - z * u
      return [x, 0, z]
    })
    if (Math.abs(area) < 110) continue
    if (area < 0) points.reverse()
    const big = Math.abs(area) > 2550
    const cbd = x > -820 && x < 820 && z < 60 && z > -900
    const height = survey > 5 ? survey : (1 + Math.floor(random() * (big ? (cbd ? 9 : 5) : 3))) * 3.6 + 1.2
    const roof = points.map(([x, , z]) => [x, height, z])
    const skin = big && random() < 0.32 ? glass : masonry
    skin.sides(
      points,
      roof,
      skin === glass ? 0xaaaab4 : brick[Math.floor(random() * brick.length)],
      Math.max(1, Math.round(height / 3.75)),
    )
    frames.cap(roof, random() < 0.7 ? 0x9a9591 : 0xd3d0c8, true)
    if (big && Math.abs(x + 280) < 950 && Math.abs(z - 240) < 980) {
      const ledge = roof.map(([x, y, z]) => [x, y - 0.55, z])
      frames.sides(
        ledge.map(([u, y, v]) => [u + (u - x) * 0.003, y, v + (v - z) * 0.003]),
        roof,
        limestone,
        0,
      )
      // Concave lots can contain an open court at their bounding centre.
      if (Math.abs(area) > 1.53 * w * d) {
        site(x, z, 0, Math.atan2(ring[1][1] - ring[0][1], ring[1][0] - ring[0][0]))
        box(8, 5, height, height + 1.7, limestone)
        for (const s of sides) box(2.6, 2.6, height + 1.7, height + 1.84, slate, { x: s * 2, bevel: 0.72 })
      }
    }
  }
  kit.finish()
}
