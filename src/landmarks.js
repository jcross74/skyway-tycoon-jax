import { addWestHouses } from './west-houses.js'
import { addAvondale } from './west-avondale.js'
import { addBrooklyn } from './west-brooklyn.js'
import { addWestRiverfront } from './west-riverfront.js'
import { bayMap } from './bay-map.js'
import { addCampuses } from './campuses.js'
import { signArtwork } from './sign-art.js'
import { theatreArt } from './florida-theatre.js'
import { addArrivalSites } from './arrival-sites.js'
import { addAirports } from './airports.js'
import { addBeaches } from './beaches.js'
import { addRegency } from './regency.js'
import { addNeighborhoods } from './neighborhoods.js'
import { addDowntown } from './downtown.js'
import { addBayElbow } from './bay-elbow.js'
import { addStadiumStructure, stadiumTowers } from './bay-stadium.js'
import { futureRoof } from './stadium-2028.js'
import { futureTerrace } from './stadium-terrace.js'
import { addDailysPlace } from './dailysPlace.js'
import { addShipyards } from './shipyards.js'
import { addArenaDistrict } from './arenaDistrict.js'
import { addRiverParks } from './riverParks.js'
import {
  CanvasTexture,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  ShapeUtils,
  Uint8BufferAttribute,
  Vector2,
  Mesh,
  MeshLambertMaterial,
} from 'three'
import { addScoreboards, stadium } from './scoreboard.js'
import { seatRing, aislesAt } from './stadium-seats.js'

// One crown pattern for the landmark planting beds and the instanced street trees.
// Each half of a leaf folds down from the midrib and ends in a tapered tip.
export function palmCrown(angle, draw) {
  const dark = [0x116451, 0x176a47, 0x378647]
  const light = [0x298952, 0x5da23f, 0x97ba3c]
  for (let i = 0; i < 12; i++) {
    const a = angle + i * 2.4,
      c = Math.cos(a),
      s = Math.sin(a)
    const tier = i % 3,
      length = 1 - tier * 0.14
    const leaf = (r, y, side = 0) => [
      length * r * c - side * s,
      y + r * tier * 0.38,
      length * r * s + side * c,
    ]
    const root = leaf(0, 0),
      crest = leaf(0.36, 0.27),
      bend = leaf(0.74, 0.17),
      tip = leaf(1, -0.26)
    for (const side of [-1, 1]) {
      const inner = leaf(0.36, 0.15, side * 0.15),
        outer = leaf(0.74, 0.08, side * 0.126)
      const face = (a, b, c) => (side > 0 ? draw(a, b, c, light[tier]) : draw(a, c, b, dark[tier]))
      face(root, inner, crest)
      face(crest, inner, outer)
      face(crest, outer, bend)
      face(bend, outer, tip)
    }
  }
}

// Approximate locations and relative heights from the Jacksonville skyline inventory:
// https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Jacksonville
// The miniature buildings share a vertex-colored mesh per district. Dimensions are in map meters.
export function addLandmarks(scene, partition, buildings) {
  const positions = [],
    colors = [],
    glazing = [],
    glazingU = [],
    smoothJoins = [],
    curvedPanes = [],
    exclusions = []
  const paint = new Color()
  const logos = new Map()
  const windowsAtNight = [],
    windowColors = []
  const white = 0xfff7dc,
    ivory = 0xffe4b2,
    stone = 0xe7c89b,
    clay = 0xd96e42
  const steel = 0x7eaeb6,
    glass = 0x286e88,
    blue = 0x15496b
  const both = [-1, 1]
  const downtown = 0.25
  let center, cos, sin
  let district
  const sites = [], lightingSites = [], palms = []

  function site(lat, lon, r, angle = downtown) {
    center = { x: (lon + 81.66) * 96150, z: (30.325 - lat) * 110900, r }
    // Record safe batch breaks for the live camera. Keep the original
    // contiguous meshes for collision surveys and fixed-map tooling.
    if (partition && (!district || Math.hypot(center.x - district.x, center.z - district.z) > 410)) {
      sites.push(positions.length / 3)
      lightingSites.push(windowsAtNight.length / 3)
      district = center
    }
    if (r > 0) exclusions.push(center)
    cos = Math.cos(angle)
    sin = Math.sin(angle)
  }

  function point(x, y, z) {
    return [center.x + cos * x - sin * z, y, center.z + sin * x + cos * z]
  }

  // A few painted surfaces have an illuminated counterpart. Batch those
  // triangles with office windows and fade them up together at sunset.
  const emissions = new Map(
    [
      [0xffe690, 0xffcd72],
      [0x76a2a4, 0xf1bc7b],
      [0x669894, 0x90cdda],
      [0xc8deea, 0x0a80d9],
      [0xe7f2f4, 0x37a6ff],
      [0xc5dedf, 0x6db8c6],
      [0x41d6da, 0x10c5dd],
      [0xb3fafa, 0x4eafff],
      [0xceffff, 0x49e6db],
      [0xe6ffff, 0xc7fafb],
      [0xc98d5d, 0x84513a],
      [0x11888d, 0x149397],
      [0x38758d, 0x315c78],
    ].map(([base, tint]) => [base, new Color(tint)]),
  )
  // The district batches share a material. Tag glass at assembly time, before
  // adding color gradients, so signs, roofs and stone bands remain matte.
  const windowTints = new Set([
    glass, 0x236789, 0x366783, 0x538eaa, 0x36627b, 0x6da2b0,
    0x38758d, 0x38637c, 0x76a2a4, 0x669894, 0x346681, 0x285671, 0x2a6179,
    // One Tower Court and Four Seasons, see the two pane palettes in shipyards.js.
    0x2c6474, 0x437e88, 0x43878d, 0x326f7c, 0x48888c,
    0x5892a6, 0x649dab, 0x74afb9, 0x84b9be, 0x568aa0,
  ])
  function triangle(a, b, c, pane = false, u0, u1, u2) {
    const tint = paint.getHex()
    const mask = (pane || windowTints.has(tint)) && (a[1] !== b[1] || a[1] !== c[1]) ? 255 : 0
    glazing.push(mask, mask, mask)
    if (!mask) glazingU.push(0, 0, 0)
    else if (u0 !== u2) glazingU.push(u0, u1, u2)
    else {
      // Freestanding panes (e.g. balconies at the Shipyards) are emitted
      // directly as triangles. Project in site space along their tangent.
      const dy = b[1] - a[1], ey = c[1] - a[1]
      const x = dy * (c[0] - a[0]) - ey * (b[0] - a[0])
      const z = dy * (c[2] - a[2]) - ey * (b[2] - a[2])
      const length = Math.hypot(x, z) || 1
      for (const p of [a, b, c]) glazingU.push(((p[0] - center.x) * x + (p[2] - center.z) * z) / length)
    }
    const glow = emissions.get(tint)
    if (glow) {
      windowsAtNight.push(...a, ...b, ...c)
      for (let i = 0; i < 3; i++) windowColors.push(glow.r, glow.g, glow.b)
    }
    positions.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) colors.push(paint.r, paint.g, paint.b)
  }

  // Mullions interrupt the curved hotel glass, so adjacent panes cannot
  // share vertices. Carry the radial normal across each interruption.
  function windowPanel(a, b, c, d, start, end, left, right) {
    if (left) curvedPanes.push({ first: glazing.length, left, right })
    triangle(a, b, c, true, start, start, end)
    triangle(a, c, d, true, start, end, end)
  }

  // Stitch successive contours. Traversing an outer wall upwards or an inner
  // wall downwards gives outward-facing triangles, including sloping terraces.
  function wall(from, to, color, pane = false) {
    paint.setHex(color)
    // Accumulate metres along the wall. Deriving U from the interpolated
    // normal would stretch reflections around a bow far from the map origin.
    const glazed = pane || windowTints.has(color)
    let u = 0
    for (let i = 0; i < from.length; i++) {
      const j = (i + 1) % from.length
      const next = glazed ? u + Math.hypot(from[j][0] - from[i][0], from[j][2] - from[i][2]) : 0
      triangle(from[i], to[i], to[j], pane, u, u, next)
      triangle(from[i], to[j], from[j], pane, u, next, next)
      u = next
    }
  }

  function cap(top, color, concave = false) {
    paint.setHex(color)
    if (concave) {
      const ring = top.map(([x, , z]) => new Vector2(x, z))
      for (const [a, b, c] of ShapeUtils.triangulateShape(ring, [])) triangle(top[a], top[c], top[b])
      return
    }
    for (let i = 1; i < top.length - 1; i++) triangle(top[0], top[i + 1], top[i])
  }

  function block(width, depth, base, roof, color, { x = 0, z = 0, bevel = 0, scale = 1, pane = false } = {}) {
    const a = width / 2,
      b = depth / 2,
      u = a - bevel,
      v = b - bevel
    const corners = bevel
      ? [
          [a, v],
          [u, b],
          [-u, b],
          [-a, v],
          [-a, -v],
          [-u, -b],
          [u, -b],
          [a, -v],
        ]
      : [
          [a, b],
          [-a, b],
          [-a, -b],
          [a, -b],
        ]
    const top = corners.map(([i, j]) => point(x + i * scale, roof, z + j * scale))
    wall(
      corners.map(([i, j]) => point(x + i, base, z + j)),
      top,
      color,
      pane,
    )
    cap(top, color)
  }

  function litPane(x, z, y, u, v, height, seed) {
    if (seed < 0.4) return
    paint.setHex(seed > 0.92 ? 0x8ee5ff : seed > 0.72 ? 0xffcb7b : 0xffecbf)
    const a = point(x - u, y, z - v),
      b = point(x + u, y, z + v)
    const c = point(x + u, y + height, z + v),
      d = point(x - u, y + height, z - v)
    windowsAtNight.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let i = 0; i < 6; i++) windowColors.push(paint.r, paint.g, paint.b)
  }

  // Group floors into bands so windows read clearly from the overhead camera.
  function facade(w, d, base, roof, count, windows, trim, options = {}) {
    const step = (roof - base) / count
    const first = positions.length
    block(w, d, base, roof, windows, { ...options, pane: true })
    // Let the upper windows pick up sky and the lower floors reflect the quay.
    // The gradient uses the existing wall vertices and leaves the trim solid.
    const reflection = new Color(windows).lerp(new Color(0x9be5e6), 0.17)
    if (count > 3) {
      for (let i = first; i < positions.length; i += 3) {
        if (positions[i + 1] === roof) reflection.toArray(colors, i)
        else {
          colors[i] *= 0.52
          colors[i + 1] *= 0.58
          colors[i + 2] *= 0.71
        }
      }
    }
    // Limit the lit panes to glass, leaving the floor slabs and corners dark.
    const { x = 0, z = 0, bevel = 0, band = 0.29, ledge = 1, mullions = count >= 10 } = options
    for (let i = 0; i < count; i++)
      for (const side of both) {
        const y = base + (i + 0.12) * step
        for (let n = 0; n < 2; n++) {
          const extent = (n ? d : w) / 2 - bevel
          for (let k = 2.65; k < extent * 2 - 1.8; k += 5.4) {
            const seed = Math.sin(center.x * 3 + k * 11.24 + i * 55.2 + side * 6.6 + n * 8.8)
            if (n) litPane(x + side * (w / 2 + 0.14), z + k - extent, y, 0, -side * 1.8, step * 0.42, seed)
            else litPane(x + k - extent, z + side * (d / 2 + 0.14), y, side * 1.8, 0, step * 0.42, seed)
          }
        }
      }
    for (let i = 1; i <= count; i++) {
      const y = base + step * i
      block(w + 2 * ledge, d + 2 * ledge, y - step * band, y + 0.3, i === count ? white : trim, options)
    }
    if (mullions) {
      // Thin vertical mullions catch light between the heavier horizontal slabs.
      const nx = Math.floor((w / 2 - bevel - 2) / 6.5),
        nz = Math.floor((d / 2 - bevel - 2) / 6.5)
      for (let u = -nx; u <= nx; u++) block(0.5, d + 0.88, base, roof, 0x76a7b0, { x: x + u * 6.5, z })
      for (let v = -nz; v <= nz; v++) block(w + 0.88, 0.5, base, roof, 0x76a7b0, { x, z: z + v * 6.5 })
    }
  }

  // Non-rectangular towers. Keep the glass and spandrels edge-to-edge,
  // so even the short returns between adjacent corner offices read cleanly.
  function tower(outline, base, roof, floors, tint, trim, band, crown, arc = 0) {
    const ring = (y) => outline.map(([x, z]) => point(x, y, z))
    const step = (roof - base) / floors
    const sky = new Color(tint).lerp(new Color(0xb4edf3), 0.17)
    let below = ring(base)
    for (let i = 0; i < floors; i++) {
      const y = base + step * (i + 1)
      const glassTop = ring(y - band)
      for (let j = 1; j < arc; j++) smoothJoins.push(glazing.length + j * 6)
      wall(below, glassTop, new Color(tint).lerp(sky, i / floors).getHex(), true)
      below = ring(y)
      wall(glassTop, below, trim)
    }
    const top = ring(roof + crown)
    wall(below, top, trim)
    paint.setHex(white)
    for (const [a, b, c] of ShapeUtils.triangulateShape(outline.map(([x, z]) => new Vector2(x, z)), []))
      triangle(top[a], top[c], top[b])

    outline.forEach(([x, z], j) => {
      const [x1, z1] = outline[(j + 1) % outline.length]
      const length = Math.hypot(x1 - x, z1 - z)
      const dx = (x1 - x) / length, dz = (z1 - z) / length
      const panes = Math.max(1, Math.round(length / 5.4)), pitch = length / panes
      for (let k = 0; k < panes; k++) {
        const a = x + dx * k * pitch, b = z + dz * k * pitch
        block(0.54, 0.54, base, roof, 0x9eb6be, { x: a, z: b })
        for (let i = 0; i < floors; i++) {
          const seed = Math.sin(center.x * 3 + (j * 19 + k) * 11.24 + i * 55.2)
          litPane(a + dx * pitch / 2 + dz * 0.14, b + dz * pitch / 2 - dx * 0.14,
            base + step * (i + 0.12), -dx * pitch * 0.34, -dz * pitch * 0.34, step * 0.42, seed)
        }
      }
    })
  }

  function mechanicalDeck(x, z, y, width, depth) {
    const slate = 0x455763
    block(width, depth, y, y + 3, 0xa3afaf, { x, z, bevel: 1 })
    for (const side of both) {
      for (let i = -1; i <= 1; i++)
        block(width - 2, .16, y + 1.25 + .52 * i, y + 1.5 + .52 * i, slate, { x, z: z + side * depth / 2 })
    }
    block(width + .3, depth + .3, y + 3, y + 3.35, 0xdbe0db, { x, z, bevel: 1 })
    const fans = Math.floor(width / 8)
    for (let i = 0; i < fans; i++) {
      const u = x + width * ((i + .5) / fans - .5)
      for (const side of both) {
        const v = z + side * depth * .22
        disk(u, v, 2.74, y + 3.35, y + 3.75, steel, 14)
        disk(u, v, 2.38, y + 3.75, y + 3.82, slate, 14)
        disk(u, v, .58, y + 3.82, y + 3.98, 0x93a09e, 8)
      }
    }
  }

  // Bank of America Tower. Dark chamfered corners, narrow ribs and a tiered crown.
  site(30.32706, -81.65977, 45)
  block(73, 66, 0, 15, ivory, { bevel: 7 })
  facade(55, 52, 15, 220, 20, 0x114771, 0x80adb4, { bevel: 9, band: 0.14 })
  for (const sign of both) {
    for (const x of [-16, 16]) {
      block(3.4, 4, 15, 226, 0xb8d1cf, { x, z: 26 * sign })
      block(4, 3.4, 15, 226, 0xb8d1cf, { x: 27 * sign, z: x })
    }
    block(4, 6, 15, 229, 0x133956, { x: sign * 26 })
  }
  for (let i = 0; i < 4; i++) {
    const size = 51 - i * 9,
      start = 221 + i * 10
    block(size, size - 2, start - 1, start + 8, blue, { bevel: 6, pane: true })
    for (const sign of both) {
      for (const k of [-1, 0, 1]) {
        const u = k * (size / 2 - 7.5)
        block(1.2, 1.5, start - 1, start + 8, steel, { x: u, z: (size / 2 - 1) * sign })
        block(1.5, 1.2, start - 1, start + 8, steel, { z: u, x: size / 2 * sign })
      }
    }
    block(size + 2, size, start + 8, start + 10, i > 1 ? white : 0xb8d1cf, { bevel: 6 })
  }
  block(18, 16, 261, 272, ivory, { bevel: 4, scale: 0.38 })
  block(2, 2, 272, 276, clay)

  // 1 Independent Square. The shaft narrows to a 167:97 rectangle above
  // the raked glass. Interpolate the two spans independently up the plinth.
  // https://www.southlandholdings.com/featured-projects/independent-square/
  site(30.3259, -81.65892, 52)
  block(91, 78, 0, 9, ivory)
  const plinth = (y, offset) => {
    const t = (46 - y) / 37, x = 29 + 14.5 * t + offset, z = 17 + 20 * t + offset
    return [[x, z], [-x, z], [-x, -z], [x, -z]].map(([a, b]) => point(a, y, b))
  }
  wall(plinth(9, 0), plinth(46, 0), glass)
  for (let i = 1; i <= 6; i++) {
    const y = 9 + 37 * i / 6
    wall(plinth(y - 0.48, 0.23), plinth(y, 0.23), 0xabc6ca)
  }
  facade(58, 34, 46, 219, 23, 0x277f9f, 0x235f7b, { band: 0.074, mullions: false })
  for (let i = -3; i <= 3; i++) {
    block(0.68, 36.4, 46, 219, 0xbad9d3, { x: 6 * i })
    block(60.4, 0.68, 46, 219, 0xbad9d3, { z: 3.5 * i })
    for (const side of both) {
      beam([i * 9, 9, side * 37.3], [i * 6, 46, side * 17.3], 0.78, 0.96, steel)
      beam([side * 43.8, 9, i * 7.5], [side * 29.4, 46, i * 3.5], 0.78, 0.96, steel)
    }
  }
  for (const i of both)
    for (const j of both) {
      // Carry the concrete corners down the slope to the podium.
      const pier = (x, y, z) =>
        [
          [3.5, 4],
          [-3.5, 4],
          [-3.5, -4],
          [3.5, -4],
        ].map(([u, v]) => point(i * x + u, y, j * z + v))
      wall(pier(42, 9, 35), pier(27, 46, 15.5), white)
      block(7, 8, 46, 225, white, { x: i * 27, z: j * 15.5 })
    }
  block(60.7, 37, 216.9, 219, blue)
  block(62, 39, 219, 229, white)
  block(62.5, 39.5, 228, 229.2, ivory)
  block(52, 31, 229.2, 230, steel)
  block(28, 23, 230, 235, ivory, { x: 4 })
  block(2.3, 2.3, 235, 266, stone, { x: 8 })
  block(2, 2, 235, 249, steel, { z: -8 })
  for (const side of both) {
    block(88, 0.82, 1, 7.7, blue, { z: side * 39 })
    for (let x = -42; x <= 42; x += 7) block(1.6, 1.8, 0, 8, ivory, { x, z: side * 39.2 })
    for (const x of [-35, -18, 18, 35]) palm(x, side * 43, 0, 13)
  }

  // Riverplace Tower. The exposed frame at the corners wraps an inset lobby.
  site(30.31934, -81.65673, 43, 0.085)
  block(69, 68, 0, 6, ivory)
  block(37, 37, 6, 21, blue, { pane: true })
  // Riverplace's deep prestressed edge beams project past the columns.
  // https://riverplacetower.com/property-history/
  facade(49, 49, 21, 179, 26, 0x154d6c, white, { mullions: false, ledge: 3.45 })
  for (let i = -4; i <= 4; i++) {
    block(0.65, 49.7, 21, 179, steel, { x: i * 4.1 })
    block(49.7, 0.65, 21, 179, steel, { z: i * 4.1 })
  }
  for (const edge of both) {
    block(37, 1.2, 18, 20, ivory, { z: edge * 23 })
    for (let x = -26; x <= 26; x += 13) {
      block(2, 2, 6, 19, white, { x, z: edge * 21 })
      palm(x, edge * 30, 6, 7.8)
    }
    sign('RIVERPLACE TOWER', 0, 10.8, edge * 18.61, 25, 2.5, edge > 0 ? 0 : Math.PI, white, blue)
  }
  for (const i of both)
    for (const j of both) {
      block(5, 5, 6, 185, ivory, { x: i * 20, z: j * 25 })
      block(5, 5, 6, 185, ivory, { x: i * 25, z: j * 20 })
    }
  block(54, 54, 179, 186, ivory)
  block(36, 35, 186, 188, stone)
  for (const edge of both) {
    block(51, 0.8, 186, 187.25, white, { z: edge * 25.5 })
    block(0.8, 51, 186, 187.25, white, { x: edge * 25.5 })
    block(12, 25, 188, 189.8, steel, { x: edge * 8 })
    for (const z of [-6, 6]) disk(edge * 8, z, 4.4, 189.8, 190, blue, 12)
  }
  // The two long signs sit between the outer piers on the river and street faces.
  // https://www.jaxdailyrecord.com/news/2019/nov/03/helicopter-lifts-new-signage-as-ameris-bank-rebrands-at-riverplace-tower/
  for (const edge of both) {
    block(34.5, 0.5, 179.55, 185.45, blue, { z: edge * 27.1 })
    sign('Ameris Bank', 0, 182.5, edge * 27.45, 34, 6, edge > 0 ? 0 : Math.PI, white, blue)
  }

  // The Peninsula and The Strand, with waterfront balconies and pool terraces.
  for (const [lat, lon, height, tint] of [
    [30.31913, -81.654694, 181, 0x60adb3],
    [30.319178, -81.65539, 132, 0x7da6b1],
  ]) {
    site(lat, lon, 39, 0)
    facade(56, 73, 0, 26, 3, clay, ivory, { z: 5 })
    block(23, 9, 26, 26.6, 0x3cc9e6, { z: 32, bevel: 3 })
    facade(43, 48, 26, height, 15, tint, white, { bevel: 10 })
    block(13, 51, 26, height + 6, ivory)
    block(21, 27, height, height + 9, stone, { bevel: 4 })
    block(23, 29, height + 9, height + 11, white, { bevel: 5 })
  }

  // The older Prudential tower has broad limestone end walls.
  site(30.31744, -81.66352, 64, -0.89)
  facade(86, 40, 0, 119, 21, 0x658ea1, ivory, { mullions: false, band: 0.33 })
  for (let i = -8; i <= 8; i++) block(0.88, 41.25, 0, 119, white, { x: i * 4.4 })
  for (const sign of both) {
    block(6.4, 45, 0, 120, ivory, { x: 41 * sign })
    block(7, 45, 120, 124, ivory, { x: 41 * sign })
    for (let i = -5; i <= 5; i++) {
      block(0.22, 3.74, 1, 120, i % 3 ? 0xf3dfc4 : 0xead6bb, { x: 44.29 * sign, z: i * 3.86 })
    }
    for (let i = 1; i <= 21; i++) {
      const y = 119 * i / 21
      block(0.22, 42.4, y - 0.19, y, 0xcab298, { x: 44.38 * sign })
    }
  }
  block(59, 32, 119, 127, ivory)
  block(29, 23, 127, 134, stone)

  // Two Prudential Plaza's paired wings face Mary Street.
  site(30.31823, -81.66037, 68, 0)
  block(184, 46, 0, 13, ivory, { bevel: 9 })
  facade(132, 32, 13, 33, 2, steel, ivory)
  for (const sign of both) {
    const x = 58 * sign
    facade(69, 45, 13, 126, 11, glass, ivory, { x, bevel: 13 })
    block(37, 31, 126, 134, stone, { x, bevel: 7 })
  }

  // Other skyline anchors. Each row specifies the footprint, height and palette.
  for (const [lat, lon, angle, w, d, h, windows, trim, curved] of [
    [30.32582, -81.66149, -0.51, 45, 49, 124, 0x8a817f, ivory], // One Enterprise
    [30.327351, -81.660913, downtown, 53, 47, 111, blue, steel], // 200 W Forsyth, inside the Johnson Park bend
    [30.324652, -81.652367, downtown, 72, 37, 106, steel, ivory], // Berkman Plaza
    [30.324104, -81.655563, downtown, 129, 42, 89, steel, ivory], // Hyatt Regency
    [30.31984, -81.67584, -1.19, 75, 42, 117, glass, white], // Florida Blue
    [30.32043, -81.67244, 0.83, 96, 44, 85, 0x3185a2, 0xc6dbd8, true], // FIS
  ]) {
    site(lat, lon, Math.hypot(w, d) / 2 + 4, angle)
    block(w + 9, d + 9, 0, 10, trim)
    if (curved) {
      // FIS has one sweeping blue curtain wall facing the river.
      // https://www.gensler.com/projects/fis-headquarters
      const bow = Array.from({ length: 21 }, (_, i) => {
        const u = i / 10 - 1
        return [u * 47, -16.5 - 8 * (1 - u * u)]
      })
      bow.push([47, 14], [39, 21], [-39, 21], [-47, 14])
      tower(bow, 10, h, 11, windows, trim, 0.67, 1.5, 20)
      mechanicalDeck(0, 5, h + 1.5, 54, 19)
      sign('FIS', 34, h - 4, -20.95, 13, 6.5, Math.PI - .24, 0xffffff)
      continue
    }
    facade(w, d, 10, h, Math.round(h / 10), windows, trim)
    block(w * 0.58, d * 0.5, h, h + 6, stone)
    for (const sign of both) block(4, d + 3, 10, h, trim, { x: w * 0.42 * sign })
  }

  // Duval County Courthouse. A stepped portico between two projecting wings.
  site(30.33007, -81.66334, 101)
  facade(166, 90, 0, 43, 4, steel, ivory)
  for (const sign of both) {
    block(42, 118, 0, 48, ivory, { x: 69 * sign, z: 3 })
    block(44, 120, 48, 51, white, { x: 69 * sign, z: 3 })
    block(36, 110, 51, 53, stone, { x: 69 * sign, z: 3 })
  }
  block(87, 31, 0, 6, ivory, { z: 57, scale: 0.8 })
  for (let x = -33; x <= 33; x += 6) block(3, 3, 6, 43, white, { x, z: 62 })
  block(78, 26, 43, 48, ivory, { z: 53 })
  block(80, 100, 48, 65, 0x89b8bc, { z: 12, scale: 0.38 })

  // EverBank Stadium in its open-air configuration. A rounded bowl surrounds
  // the field, with taller upper decks along the sidelines and end-zone screens.
  site(stadium.lat, stadium.lon, 157, stadium.angle)
  const teal = 0x006778,
    graphite = 0x142f39,
    gold = 0xd7a22a
  function bowl(offset, height) {
    return seatRing(offset).map(([x, z]) => point(x, height, z))
  }
  cap(bowl(2, 0.9), 0x5e9756)
  block(52, 114, 0.9, 1.28, 0x70aa51)
  addScoreboards(scene)
  wall(bowl(51, 0), bowl(54, 17.5), stone)
  wall(bowl(54, 17.5), bowl(55, 23), 0x588296)
  wall(bowl(55, 23), bowl(55, 26), ivory)
  wall(bowl(55, 26), bowl(53, 26), white)
  wall(bowl(53, 26), bowl(53, 21), graphite)
  wall(bowl(53, 21), bowl(43, 21), ivory)
  // Fixed-width aisle strips track the changing radius of the lower bowl.
  function aisles(outer, inner, tint) {
    paint.setHex(tint)
    for (let i = 0; i < outer.length; i++) {
      const j = (i + 1) % outer.length
      for (const u of aislesAt(i)) {
        const edge = (ring, delta) => {
          const a = ring[i],
            b = ring[j]
          const t = u + delta / Math.hypot(b[0] - a[0], b[2] - a[2])
          return a.map((v, k) => v + (b[k] - v) * t)
        }
        const l = edge(outer, -0.74),
          r = edge(outer, 0.74)
        const a = edge(inner, -0.74),
          b = edge(inner, 0.74)
        triangle(l, a, b)
        triangle(l, b, r)
      }
    }
  }
  for (let row = 0; row < 20; row++) {
    const radius = 43 - row * 2.15,
      y = 21 - row * 0.97
    const seats = row % 5 === 0 ? 0x428597 : 0x32788a
    wall(bowl(radius, y), bowl(radius - 2.15, y), seats)
    wall(bowl(radius - 2.15, y), bowl(radius - 2.15, y - 0.97), teal)
    aisles(bowl(radius, y + 0.04), bowl(radius - 2.15, y + 0.04), stone)
  }
  wall(bowl(0, 1.6), bowl(0, 0.9), graphite)

  for (const sign of both) {
    // Goalposts and sideline benches.
    const post = 0xffc928,
      end = sign * 55.2
    block(0.45, 0.45, 1.3, 4.52, post, { z: end + sign * 1.3 })
    block(0.38, 1.45, 4.25, 4.58, post, { z: end + sign * 0.65 })
    block(5.99, 0.36, 4.33, 4.68, post, { z: end })
    for (const side of both) {
      block(0.33, 0.33, 4.55, 14.1, post, { x: 2.82 * side, z: end })
      block(0.21, 0.21, 1.26, 1.93, 0xea681b, { x: 24.6 * side, z: 46 * sign })
      block(2.3, 9, 0.92, 1.96, white, { x: sign * 29, z: side * 10 })
      block(1.2, 9.1, 1.96, 2.35, teal, { x: sign * 29.6, z: side * 10 })
    }

    // Upper sideline decks, aisles, suite windows and exterior concrete ribs.
    block(37, 150, 0, 25, ivory, { x: sign * 99, bevel: 13 })
    for (let i = 0; i < 16; i++) {
      const x = sign * (81.3 + i * 1.6),
        y = 29.2 + i * 1.48
      block(1.6, 130 - i, 24.9, y, i % 4 ? 0x337992 : 0x3e859c, { x })
      for (let z = -48; z <= 48; z += 16) {
        block(1.66, 1.47, y - 1.48, y + 0.05, stone, { x, z })
      }
    }
    block(8, 129, 18, 26.1, 0x295a68, { x: sign * 80.8 })
    block(8.8, 130, 22.1, 23.1, steel, { x: sign * 80.8 })
    block(9, 131, 26, 28.4, teal, { x: sign * 80.8 })
    block(9.1, 131.2, 28.4, 28.8, white, { x: sign * 80.8 })
    for (let z = -54; z <= 54; z += 12) {
      block(3.9, 2.2, 0, 25, stone, { x: sign * 116.6, z })
      block(0.8, 0.82, 18, 26.1, ivory, { x: sign * 76.8, z })
    }

    // Both faces of the five-metre housing have a flush video screen.
    const z = sign * 112
    for (let x = -48; x <= 48; x += 16) {
      block(2.35, 3.8, 0, 27.9, graphite, { x, z })
      block(3.25, 4.8, 24, 27.9, steel, { x, z })
    }
    block(110, 5, 27.6, 50.4, graphite, { z })
    block(110.4, 5.65, 27.5, 28.2, teal, { z })
    block(110.4, 5.65, 49.65, 50.3, gold, { z })
    block(111, 6.5, 50.3, 51.1, stone, { z })
    for (const x of [-54.6, 54.6]) block(1.42, 6.4, 27.7, 50.3, steel, { x, z })
  }

  addStadiumStructure({ block, beam, both })
  // The stadium name sits above the glazed club entrances. Keep these
  // static panels independent of the two double-sided video boards.
  // https://static.www.nfl.com/league/apps/league-site/media-guides/2025/JAX.pdf#page=7
  for (const side of both) {
    const x = side * 119
    block(3, 67, 0, 25.8, graphite, { x: side * 118.4 })
    block(.6, 66.4, .6, 25.8, 0x173c5d, { x: x + side })
    for (let i = -7; i <= 7; i++) {
      const z = i * 4.38
      for (let floor = 0; floor < 4; floor++) {
        const y = .4 + 6.1 * floor
        const tint = [0x346681, 0x285671, 0x2a6179, 0x76a2a4][(i + 9 + 3 * floor) % 4]
        block(.28, 4.16, y, y + 5.9, tint, { x: x + side * 1.28, z })
      }
    }
    for (let i = -15; i <= 15; i++)
      block(.45, .2, 0, 25.7, steel, { x: x + side * 1.51, z: i * 2.19 })
    for (const y of [6.4, 12.5, 18.6, 24.7, 32.65])
      block(2.55, 67, y, y + .35, white, { x: x + side * .88 })
    block(4.6, 66.75, 25, 32.65, 0x465465, { x: side * 118.75 })
    sign('EverBank Stadium', side * 121.14, 28.82, 0, 63, 6.6, side * Math.PI / 2, white)
  }

  function terrace(x, z, w, d, radius, angle, bottom, height, color) {
    const outline = (y) =>
      Array.from({ length: 20 }, (_, i) => {
        const quarter = Math.floor(i / 5)
        const a = ((quarter + (i % 5) / 4) * Math.PI) / 2
        const dx = (quarter === 1 || quarter === 2 ? -1 : 1) * (w / 2 - radius) + radius * Math.cos(a)
        const dz = (quarter > 1 ? -1 : 1) * (d / 2 - radius) + radius * Math.sin(a)
        return point(
          x + dx * Math.cos(angle) - dz * Math.sin(angle),
          y,
          z + dx * Math.sin(angle) + dz * Math.cos(angle),
        )
      })
    const top = outline(bottom + height)
    if (windowTints.has(color)) {
      for (let i = 0; i < 20; i++) if (i % 5) smoothJoins.push(glazing.length + i * 6)
    }
    wall(outline(bottom), top, color)
    cap(top, color)
  }

  function disk(x, z, radius, base, roof, color, sides = 20) {
    const ring = (y) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i * 2 * Math.PI) / sides
        return point(x + radius * Math.cos(a), y, z + radius * Math.sin(a))
      })
    const top = ring(roof)
    wall(ring(base), top, color)
    cap(top, color)
  }

  // Sweep a rectangular section perpendicular to the girder, with a level
  // cross-axis even where a truss climbs a roof or an aisle climbs the stands.
  function beam(a, b, width, height, color) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const span = Math.hypot(dx, dz),
      length = Math.hypot(span, dy)
    if (!length) return
    const ux = span ? dx / span : 0,
      uz = span ? dz / span : 1
    const section = ([x, y, z]) => {
      const corner = (w, h) =>
        point(
          x + uz * w - ((ux * dy) / length) * h,
          y + (span / length) * h,
          z - ux * w - ((uz * dy) / length) * h,
        )
      return [
        corner(-width / 2, -height / 2),
        corner(-width / 2, height / 2),
        corner(width / 2, height / 2),
        corner(width / 2, -height / 2),
      ]
    }
    const from = section(a),
      to = section(b)
    wall(from, to, color)
    cap(to, color)
    cap(from.reverse(), color)
  }

  function palm(x, z, base, h) {
    const first = glazing.length
    const y = base + h
    const r = h * 0.57
    disk(x, z, Math.min(0.36, h * 0.047), base, y, 0x98603e, 6)
    const local = ([u, v, w]) => point(x + u * r, y + v * r, z + w * r)
    palmCrown(x, (a, b, c, tint) => {
      paint.setHex(tint)
      triangle(local(a), local(b), local(c))
    })
    const [px, , pz] = point(x, base, z)
    palms.push({ first, end: glazing.length, x: px, y: base, z: pz, h })
  }

  function lettering(text, width, height, color, background) {
    const marquee = theatreArt(text, width / height)
    if (marquee) return marquee
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(1024, Math.ceil((96 * width) / height))
    canvas.height = 96
    const ctx = canvas.getContext('2d')
    if (background !== undefined) {
      ctx.fillStyle = '#' + paint.setHex(background).getHexString()
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.fillStyle = '#' + paint.setHex(color).getHexString()
    ctx.font = '900 80px "Arial Black", Arial, sans-serif'
    ctx.textAlign = 'center'
    const metrics = ctx.measureText(text)
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.scale(
      (0.91 * canvas.width) / metrics.width,
      (0.69 * canvas.height) / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent),
    )
    ctx.fillText(text, 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2)
    return canvas
  }

  // Both sides of each building share the same illuminated sign face.
  function sign(text, x, y, z, width, height, angle, color, background) {
    if (typeof document === 'undefined') return
    const key = [text, width, height, color, background].join('/')
    let map = logos.get(key)
    if (!map) {
      const art = signArtwork(text, width / height, '#' + paint.setHex(color).getHexString(),
        background === undefined ? null : '#' + paint.setHex(background).getHexString())
      map = new CanvasTexture(art || lettering(text, width, height, color, background))
      map.colorSpace = SRGBColorSpace
      map.anisotropy = 4
      if (art) {
        map.name = text
        logos.set(key, map)
      }
    }
    const panel = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({
        map,
        alphaTest: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    )
    panel.name = text
    panel.position.set(...point(x, y, z))
    panel.rotation.y = angle - Math.atan2(sin, cos)
    ;(scene.userData.signPanels ??= []).push(panel)
    scene.add(panel)
    return panel
  }

  function lamp(x, y, z, tint) {
    const lights = (scene.userData.lamps ??= [])
    lights.push([...point(x, y, z), tint])
  }

  // Keep the stadium district and the riverfront independently cullable.
  const material = new MeshLambertMaterial({ vertexColors: true })
  function finish(name) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.setAttribute('glazing', new Uint8BufferAttribute(glazing, 1, true))
    geometry.setAttribute('glazingU', new Float32BufferAttribute(glazingU, 1))
    geometry.computeVertexNormals()
    // wall() emits two unindexed triangles per segment. Average just the
    // three copies on each side of a curved seam, leaving the ends sharp.
    const normal = geometry.attributes.normal
    for (const i of smoothJoins) {
      const x = normal.getX(i - 4) + normal.getX(i), z = normal.getZ(i - 4) + normal.getZ(i)
      const length = Math.hypot(x, z)
      if (length) for (const j of [-4, -3, -2, 0, 1, 5]) normal.setXYZ(i + j, x / length, 0, z / length)
    }
    smoothJoins.length = 0
    for (const { first, left, right } of curvedPanes) {
      for (const j of [0, 1, 3]) normal.setXYZ(first + j, left[0], 0, left[1])
      for (const j of [2, 4, 5]) normal.setXYZ(first + j, right[0], 0, right[1])
    }
    curvedPanes.length = 0
    const mesh = new Mesh(geometry, material)
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    partition?.(mesh, sites)
    // Store the palms last in each district so the close view can omit
    // them with one draw range. Keep the survey and its normals intact.
    if (palms.length) {
      let offset = 0, next = 0
      for (const part of [mesh, ...mesh.children]) {
        const { attributes } = part.geometry
        const count = attributes.position.count, first = next
        while (next < palms.length && palms[next].first < offset + count) next++
        if (next > first) {
          const beds = palms.slice(first, next)
          const size = beds.reduce((sum, p) => sum + p.end - p.first, 0)
          for (const { array, itemSize } of Object.values(attributes)) {
            const tail = new array.constructor(size * itemSize)
            let moved = 0, from = 0
            for (const p of beds) {
              const a = (p.first - offset) * itemSize, b = (p.end - offset) * itemSize
              if (moved) array.copyWithin(from - moved, from, a)
              tail.set(array.subarray(a, b), moved)
              moved += b - a
              from = b
            }
            array.copyWithin(from - moved, from)
            array.set(tail, array.length - moved)
          }
          part.userData.palmBeds = { beds, start: count - size }
        }
        offset += count
      }
      palms.length = 0
    }
    sites.length = 0
    scene.add(mesh)
    positions.length = colors.length = glazing.length = glazingU.length = 0
    return mesh
  }
  const kit = {
    finish,
    scene,
    site,
    point,
    block,
    wall,
    cap,
    facade,
    both,
    triangle,
    windowPanel,
    paint,
    terrace,
    beam,
    sign,
    disk,
    palm,
    lamp,
  }
  finish('Jacksonville landmarks')
  // Keep the lower-resolution buildings in one batch for the map. The
  // near view changes this batch and its signs together, even at night.
  const firstBay = scene.children.length
  bayMap(kit, buildings)
  finish('Central to Ocean Street')
  scene.userData.bayMap = scene.children.slice(firstBay)
  addDowntown(kit)
  addBayElbow(kit)
  finish('East Bay, Forsyth and CSX')
  addNeighborhoods(kit)
  finish('Neighborhood landmarks')
  addBrooklyn(kit)
  finish('Brooklyn and the Northbank Riverwalk')
  addWestRiverfront(kit)
  addWestHouses(kit)
  addAvondale(kit)
  finish('St. Johns Avenue · Shoppes of Avondale')
  addCampuses(kit)
  finish('University and college campuses')
  addAirports(kit)
  finish('FSCJ Cecil Center')
  addBeaches(kit)
  finish('Beaches Town Center')
  addRegency(kit)
  finish('Regency Square Mall and bus plaza')
  addDailysPlace(kit)
  finish('Daily’s Place')
  site(stadium.lat, stadium.lon, 0, stadium.angle)
  stadiumTowers(kit)
  finish('Open-air light towers')
  const towers = scene.children.at(-1)
  futureTerrace(kit)
  finish('EverBank concourse')
  const concourse = scene.children.at(-1)
  const startRoof = scene.children.length
  futureRoof(kit)
  finish('EverBank canopy frame')
  const roof = scene.children.slice(startRoof)
  scene.userData.stadiumDesign = (future, cutaway) => {
    towers.visible = !future
    concourse.visible = future
    for(const part of roof) part.visible = future && !cutaway
  }
  scene.userData.stadiumDesign(true, false)
  addArenaDistrict(kit)
  finish('VyStar Veterans Memorial Arena and VyStar Ballpark')
  addRiverParks(kit)
  finish('Riverfront Plaza and Friendship Fountain')
  addShipyards(kit)
  finish('The Shipyards')
  addArrivalSites(kit)
  const panes = new BufferGeometry()
  panes.setAttribute('position', new Float32BufferAttribute(windowsAtNight, 3))
  panes.setAttribute('color', new Float32BufferAttribute(windowColors, 3))
  const lights = new Mesh(
    panes,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  lights.name = 'Illuminated windows and venues'
  partition?.(lights, lightingSites)
  lights.visible = false
  scene.userData.officeLights = lights
  scene.add(lights)
  return exclusions
}
