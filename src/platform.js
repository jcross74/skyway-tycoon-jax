import { trackOffset } from './guideways.js'

// The two platforms face inward. All measurements are local to the model,
// with the same gap to the doors on both tracks.
export const apronEdge = trackOffset + 16
export const pierLine = trackOffset + 10
export const liftLine = trackOffset + 13.14
export const stairsLine = trackOffset + 20
export const platformHeight = 24.45
const floor = platformHeight
export const stepsPerFlight = 42
export const flightLength = 28
export const treadDepth = flightLength / stepsPerFlight
export const riserHeight = floor / (2 * stepsPerFlight)
// On street-spanning stations the lower landing replaces the last 27
// risers. Keep the remaining treads at the original height and spacing.
const removedSteps = 27
export const concourseHeight = removedSteps * riserHeight
const navy = 0x103849
const steel = 0x225c66
const sea = 0x138b8b
const stone = 0xf0cd9d
const cream = 0xffedc6
const brass = 0xed9b39
const yellow = 0xffc244
const sides = [-1, 1]

export function buildPlatform({ box, beam, quad, walls, cap }, upgraded = false, raised = false) {
  const base = raised ? concourseHeight : 0
  function column(x, z, from, to, radius, color, topRadius = radius, segments = 8) {
    function ring(y, r) {
      return Array.from({ length: segments }, (_, i) => {
        const a = ((i + 0.5) * Math.PI * 2) / segments
        return [x + r * Math.cos(a), y, z + r * Math.sin(a)]
      })
    }
    const top = ring(to, topRadius)
    walls(ring(from, radius), top, color)
    cap(top, color)
  }

  // Painted lines and shallow relief on the deck and vertical sign faces.
  function stripe(x, y, z, w, d, color) {
    const l = x - w / 2,
      r = x + w / 2,
      a = z - d / 2,
      b = z + d / 2
    quad([l, y, a], [l, y, b], [r, y, b], [r, y, a], color)
  }
  function plaque(x, y, z, w, h, color, side = 1) {
    const l = x - (side * w) / 2,
      r = x + (side * w) / 2,
      a = y - h / 2,
      b = y + h / 2
    quad([l, a, z], [r, a, z], [r, b, z], [l, b, z], color)
  }

  // The apron follows each flight out to street level. Keep the saw cuts
  // aligned through the landing, with storm drains along the outer curb.
  function concourse() {
    const seam = 0xc1977b
    box(0, base + 0.08, 0, 98, 0.24, 2 * apronEdge, 0xe8c9a1)
    for (let z = -20; z <= 20; z += 4) stripe(0, base + 0.215, z, 98, 0.075, seam)
    for (let i = -9; i <= 9; i++) stripe(i * 4.9, base + 0.222, 0, 0.07, 2 * apronEdge, seam)
    for (const s of sides) {
      const width = raised ? 8.5 : 8
      const wing = (apronEdge + width / 2) * s
      box(-13.5 * s, base + 0.08, wing, 51.4, 0.24, width, 0xf3d5a5)
      for (let i = -7; i < 2; i++) stripe(i * 4.9 * s, base + 0.222, wing, 0.07, width, seam)
      for (const z of [apronEdge, apronEdge + 4]) stripe(-13.5 * s, base + 0.215, z * s, 51.4, 0.075, seam)
      if (raised) {
        box(0, base - 0.38, s * apronEdge / 2, 98, 0.8, apronEdge, 0xceab8c)
        box(0, base - 0.92, s * pierLine, 98, 0.62, 1.8, steel)
        box(-13.5 * s, base - 0.38, wing, 51.4, 0.8, width, 0xceab8c)
        // Street lift and end railings are fitted to the site below.
        const outer = apronEdge + width
        for (const [x0, z0, x1, z1] of [
          [-39.2, apronEdge, -39.2, outer],
          [-39.2, outer, 12.2, outer], [12.2, outer, 12.2, apronEdge],
        ]) guard(s * x0, s * z0, s * x1, s * z1, base + 0.2)
        continue
      }
      stripe(48.61 * s, 0.23, 0, 0.78, 2 * apronEdge, cream)
      stripe(29.4 * s, 0.23, (apronEdge - 0.39) * s, 39.2, 0.78, cream)
      stripe(-44.1 * s, 0.23, (apronEdge - 0.39) * s, 9.8, 0.78, cream)
      stripe(-13.5 * s, 0.23, (apronEdge + width - 0.39) * s, 51.4, 0.78, cream)
      const drain = (apronEdge + width - 0.95) * s
      for (const x of [-36.6, 7.45]) {
        stripe(x * s, 0.236, drain, 2.32, 1.06, 0x7d8c94)
        for (let i = -4; i <= 4; i++) stripe((x + i * 0.23) * s, 0.248, drain, 0.12, 0.84, 0x455866)
      }
    }
  }
  concourse()

  // A transverse cap carries both guideways and both outer platforms.
  for (const x of [-37, -12, 12, 37]) {
    box(x, 18, 0, 4.7, 1.8, 26.6 + 2 * trackOffset, 0xb99173)
    for (const s of sides) {
      const z = s * pierLine
      // Leave room for the street entrance at x=-35. The narrower foot
      // stays inside the original 2.5-radius area tested by the road survey.
      const entry = x * s === -37
      const shaft = entry ? x - s * 0.72 : x
      const radius = entry ? 0.72 : 1
      column(shaft, z, base, base + 1.1, 2.4 * radius, steel, 2.1 * radius)
      column(shaft, z, base + 1.1, base + 1.45, 2.1 * radius, brass, 1.86 * radius)
      column(shaft, z, base + 1.45, 14.45, 1.86 * radius, stone, 1.68 * radius)
      column(shaft, z, 14.45, 15.05, 1.68 * radius, sea, 1.94 * radius)
      column(shaft, z, 15.05, 17.3, 1.94 * radius, stone, 2.72 * radius)
      box(x, 19.89, z, 4.8, 2, 8.5, 0xceab8c)
      box(x, 21.57, z, 5.3, 1.36, 11.1, steel)
    }
  }

  function guard(x0, z0, x1, z1, y) {
    const dx = x1 - x0,
      dz = z1 - z0
    const count = Math.ceil(Math.hypot(dx, dz) / 4.25)
    for (let i = 0; i <= count; i++) {
      box(x0 + (dx * i) / count, y + 1, z0 + (dz * i) / count, 0.17, 2, 0.17, navy)
    }
    for (const h of [0.92, 2.03]) {
      const color = h > 2 ? brass : navy
      box((x0 + x1) / 2, y + h, (z0 + z1) / 2, Math.abs(dx) + 0.22, 0.18, Math.abs(dz) + 0.22, color)
    }
  }

  // Stroke the SKYWAY fascia as part of the mesh so both sides read
  // correctly, including in the software renderer.
  function marquee(s) {
    const y = 23.19
    box(0, y, s * (trackOffset + 16.12), 13.5, 2.42, 0.38, brass)
    plaque(0, y, s * (trackOffset + 16.34), 13.1, 2.08, navy, s)
    for (const d of sides) {
      for (let i = 0; i < 3; i++) {
        const length = 4.8 - i * 1.2
        box(d * (6.75 + length / 2), y + 0.56 - i * 0.56, s * (trackOffset + 16.12), length, 0.27, 0.28, yellow)
      }
    }
    function stroke(letter, ...points) {
      const pt = (u, v) => [s * ((letter - 2.5) * 1.98 + u), y + v, s * (trackOffset + 16.37)]
      for (let i = 2; i < points.length; i += 2) {
        const [a, b, c, d] = points.slice(i - 2, i + 2)
        const k = 0.15 / Math.hypot(c - a, d - b)
        const du = (b - d) * k,
          dv = (c - a) * k
        quad(pt(a - du, b - dv), pt(c - du, d - dv), pt(c + du, d + dv), pt(a + du, b + dv), cream)
      }
    }
    stroke(0, 0.57, 0.63, -0.51, 0.63, -0.51, 0, 0.51, 0, 0.51, -0.63, -0.57, -0.63)
    stroke(1, -0.53, -0.78, -0.53, 0.78)
    stroke(1, -0.48, -0.13, 0.55, 0.72)
    stroke(1, -0.16, 0.11, 0.55, -0.72)
    for (const i of [2, 5]) {
      stroke(i, -0.59, 0.71, 0, 0, 0.59, 0.71)
      stroke(i, 0, 0.08, 0, -0.78)
    }
    stroke(3, -0.79, 0.75, -0.43, -0.73, 0, 0.34, 0.43, -0.73, 0.79, 0.75)
    stroke(4, -0.66, -0.73, 0, 0.72, 0.66, -0.73)
    stroke(4, -0.43, -0.26, 0.43, -0.26)
  }

  function deck(s, roofStart) {
    const z = s * (trackOffset + 9.95)
    box(0, 23.55, z, 98, 1.8, 12, cream)
    box(0, 22.39, z, 97.85, 0.52, 11.9, navy)
    for (const dz of [-4.15, 4.15]) box(0, 21.63, z + dz, 97.4, 1.04, 0.94, steel)
    box(0, 23.69, s * (trackOffset + 15.94), 98.06, 0.93, 0.16, stone)
    box(0, 22.96, s * (trackOffset + 15.94), 98.06, 0.53, 0.18, sea)
    plaque(0, 23.32, s * (trackOffset + 16.04), 98, 0.2, brass, s)
    marquee(s)
    stripe((46 + roofStart) / 2, floor + 0.007, z, 46 - roofStart, 11.91, 0xdcbf9d)
    for (let x = -45; x <= 45; x += 4.5) {
      stripe(x, floor + 0.016, (trackOffset + 10.67) * s, 0.055, 10.46, 0xbf9771)
    }
    for (const depth of [9, 12.5]) stripe(0, floor + 0.017, s * (trackOffset + depth), 97.94, 0.052, 0xbf9771)
    // A pale sill, a continuous yellow warning strip and expansion joints.
    stripe(0, floor + 0.02, s * (trackOffset + 4.7), 97.94, 1.44, 0xc06b2e)
    stripe(0, floor + 0.029, s * (trackOffset + 4.75), 97.94, 1.22, yellow)
    stripe(0, floor + 0.035, s * (trackOffset + 4.04), 97.94, 0.16, cream)
    for (let x = -45; x <= 45; x += 2.25) {
      stripe(x, floor + 0.038, s * (trackOffset + 4.75), 0.044, 1.22, 0xd49826)
    }
    guard(-48.64 * s, (trackOffset + 15.68) * s, -37.1 * s, (trackOffset + 15.68) * s, floor)
    guard(-31 * s, (trackOffset + 15.68) * s, 48.64 * s, (trackOffset + 15.68) * s, floor)
    for (const x of [-48.64, 48.64]) guard(x, s * (trackOffset + 4.23), x, (trackOffset + 15.54) * s, floor)
  }

  function stairs(s) {
    const middle = floor / 2
    const turn = -31 + flightLength
    const side = (offset) => s * (stairsLine + offset)
    // A short bridge joins the upper flight to the opening in the deck.
    box(-34.05 * s, floor - 0.7, side(-2.025), 6.1, 1.4, 4.05, stone)
    guard(-37.1 * s, side(-4.32), -37.1 * s, side(0), floor)
    guard(-37.1 * s, side(0), -31 * s, side(0), floor)

    // Both flights meet the same edge of the landing. Keep the return
    // clear all the way across, with the transverse support below the slab.
    const pier = (turn + 2) * s
    box(pier, middle - 0.55, side(0), 4, 1.1, 7.82, stone)
    box(pier, middle - 1.28, side(0), 2.86, 0.4, 7.2, steel)
    column(pier, side(0), base, middle - 1.45, 1.35, stone)
    for (const edge of [-3.8, 3.8]) guard(turn * s, side(edge), (turn + 4) * s, side(edge), middle)
    guard((turn + 4) * s, side(-3.8), (turn + 4) * s, side(3.8), middle)

    for (const [start, high, direction, center] of [
      [-31, floor, 1, -1.9],
      [turn, middle, -1, 1.9],
    ]) {
      const count = stepsPerFlight - (raised && high === middle ? removedSteps : 0)
      const z = side(center),
        a = s * start,
        step = s * direction * treadDepth,
        b = a + count * step,
        low = high - count * riserHeight
      beam(a, high - 0.76, b, low - 0.76, z, 1, 3.66, 0xad896e)
      for (let i = 0; i < count; i++) {
        box(a + (i + 0.5) * step, high - i * riserHeight - 0.39, z, treadDepth, 0.78, 3.6, stone)
      }
      // The paired inner rails meet at the turn and split as the levels
      // diverge. Space their stringers just far enough apart to avoid overlap.
      const posts = Math.ceil(count / 6)
      for (const edge of [side(2 * center), side(-direction * 0.11)]) {
        beam(a, high - 0.03, b, low - 0.03, edge, 1.36, 0.2, cream)
        beam(a, high - 0.58, b, low - 0.58, edge, 0.4, 0.21, steel)
        for (let i = 0; i <= posts; i++) {
          box(a + ((b - a) * i) / posts, high - ((high - low) * i) / posts + 1.22, edge, 0.16, 1.6, 0.16, navy)
        }
        beam(a, high + 2.03, b, low + 2.03, edge, 0.22, 0.2, brass)
      }
    }
  }

  // The patina darkens toward the eaves. Brass standing seams follow
  // the curve of the copper sheets between the two sunburst end panels.
  function canopy(s, start) {
    const center = s * (trackOffset + 10.1)
    const arch = (t) => floor + 9.48 - 2.7 * t * t - 0.44 * t ** 4
    const patina = [0x105267, 0x126977, 0x16828a, 0x199692, 0x30a89e, 0x51b5a5, 0x6bc5ae]
    const steps = patina.length * 2
    for (let i = 0; i < steps; i++) {
      const t0 = (2 * i) / steps - 1,
        t1 = (2 * (i + 1)) / steps - 1
      const z0 = center + t0 * 6.17,
        z1 = center + t1 * 6.17
      const a = (x, dy) => [x, arch(t0) + dy, z0]
      const b = (x, dy) => [x, arch(t1) + dy, z1]
      const band = Math.min(i, steps - 1 - i)
      quad(a(start, 0), b(start, 0), b(46, 0), a(46, 0), patina[band])
      quad(a(46, -0.23), b(46, -0.23), b(start, -0.23), a(start, -0.23), 0x477b77)
      for (let x = start; x <= 46; x += 6) {
        const end = x === start || x === 46
        const l = x - (end ? 0.27 : 0.09),
          r = 2 * x - l
        const bottom = end ? -0.3 : -0.015
        const trim = end ? cream : (x - start) % 12 ? 0x9ad4b8 : 0xffd178
        quad(a(l, 0.15), b(l, 0.15), b(r, 0.15), a(r, 0.15), trim)
        quad(a(l, bottom), b(l, bottom), b(l, 0.15), a(l, 0.15), end ? stone : steel)
        quad(a(r, 0.15), b(r, 0.15), b(r, bottom), a(r, bottom), end ? stone : steel)
      }
    }
    const mid = (start + 46) / 2
    box(mid, arch(0) + 0.13, center, 46.5 - start, 0.27, 0.34, brass)
    box(mid, arch(0) + 0.31, center, 46.5 - start, 0.11, 0.19, 0xffde84)
    for (const d of sides) {
      const edge = center + d * 6.12
      box(mid, arch(1) - 0.19, edge, 46.58 - start, 0.56, 0.36, navy)
      box(mid, arch(1) + 0.05, edge, 46.64 - start, 0.19, 0.43, yellow)

      const x = d < 0 ? start : 46
      const pt = (u, v, relief) => [x + d * relief, arch(1) + v, center - d * u]
      const curve = Array.from({ length: steps + 1 }, (_, i) => {
        const t = (2 * i) / steps - 1
        return pt(t * 6.17, arch(t) - arch(1) - 0.18, 0.24)
      })
      cap(curve, navy)
      for (let i = -4; i <= 4; i++) {
        const u = i * 1.16
        const top = arch(u / 6.17) - arch(1) - 0.45
        quad(
          pt(u * 0.3 - 0.06, top * 0.3, 0.27),
          pt(u * 0.3 + 0.06, top * 0.3, 0.27),
          pt(u + 0.29, top, 0.27),
          pt(u - 0.29, top, 0.27),
          brass,
        )
      }
      cap(
        Array.from({ length: 13 }, (_, i) => {
          const a = (i * Math.PI) / 12
          return pt(-1.74 * Math.cos(a), 1.46 * Math.sin(a), 0.29)
        }),
        yellow,
      )
      box(x, arch(1) - 0.15, center, 0.65, 0.34, 12.48, cream)
    }
    for (let bay = 44; bay >= start; bay -= 12) {
      // Move the end post away from the stair entrance on this platform.
      const x = s < 0 && bay === 32 ? 30 : bay
      const z = s * (trackOffset + 11.45)
      const base = upgraded && s < 0 && x === 44 ? floor + 6.23 : floor
      column(x, z, base, base + 0.44, 0.48, steel)
      column(x, z, base + 0.44, floor + 8.5, 0.235, navy)
      // Two triangular side plates rise to a narrow transverse bearer.
      box(x, floor + 8.52, center, 0.4, 0.36, 6.1, navy)
      for (const sign of sides) {
        const endZ = center + sign * 3
        const ring = (y, at) => [
          [x - 0.16, y, at - 0.2],
          [x + 0.16, y, at - 0.2],
          [x + 0.16, y, at + 0.2],
          [x - 0.16, y, at + 0.2],
        ]
        walls(ring(floor + 6, z), ring(floor + 8.43, endZ), steel)
      }
    }
    box((start + 46) / 2, floor + 8.93, center, 46 - start, 0.66, 0.45, navy)
  }

  function bench(x, s) {
    const z = (trackOffset + 13.19) * s
    stripe(x, floor + 0.024, z, 5.7, 1.65, 0xb08c76)
    for (const dx of [-2.12, 2.12]) {
      box(x + dx, floor + 0.65, z, 0.28, 1.3, 0.73, navy)
      box(x + dx, floor + 1.85, z + 0.57 * s, 0.18, 1.48, 0.19, navy)
      box(x + dx, floor + 1.21, z, 0.27, 0.2, 1.6, navy)
    }
    for (const dz of [-0.53, 0, 0.53]) box(x, floor + 1.39, z + dz, 5.8, 0.17, 0.45, 0xcb6e3d)
    for (const y of [1.89, 2.38]) box(x, floor + y, z + 0.72 * s, 5.8, 0.41, 0.17, 0xf08b4b)
  }

  function bin(x, s) {
    const z = (trackOffset + 12.15) * s
    column(x, z, floor, floor + 1.98, 0.69, steel, 0.74)
    column(x, z, floor + 1.98, floor + 2.22, 0.79, navy, 0.68)
    column(x, z, floor + 2.22, floor + 2.25, 0.47, 0x142632)
  }

  function lamp(x) {
    const z = trackOffset + 11.36
    column(x, z, floor, floor + 0.66, 0.31, steel)
    column(x, z, floor + 0.65, floor + 7.04, 0.155, navy, 0.102)
    column(x, z, floor + 7.04, floor + 7.42, 0.21, brass, 0.44)
    column(x, z, floor + 7.42, floor + 8.47, 0.35, 0xfff3b6, 0.52)
    column(x, z, floor + 8.47, floor + 8.8, 0.66, steel, 0.16)
  }

  function totem(x, z) {
    const y = floor + 10.11
    column(x, z, floor, floor + 0.42, 0.73, brass)
    column(x, z, floor + 0.42, y - 2.43, 0.48, steel, 0.34)
    // Enamel roundel and three swept fins. Reverse the winding for
    // the back of the sign without mirroring its lettering.
    function rim(depth, radius) {
      return Array.from({ length: 28 }, (_, i) => {
        const a = (i * Math.PI) / 14
        return [x + radius * Math.cos(a), y + radius * Math.sin(a), z + depth]
      })
    }
    const front = rim(0.38, 2.93)
    const back = rim(-0.38, 2.93)
    for (let i = 0; i < front.length; i++) {
      const j = (i + 1) % front.length
      quad(back[i], back[j], front[j], front[i], brass)
    }
    for (const s of sides) {
      for (const [depth, r, color] of [
        [0.38, 2.93, navy],
        [0.41, 2.76, yellow],
        [0.44, 2.46, navy],
      ]) {
        const ring = rim(s * depth, r)
        cap(s > 0 ? ring.reverse() : ring, color)
      }
      for (let i = 0; i < 3; i++) {
        const w = 1.86 - i * 0.36
        box(x + s * (2.55 + w / 2), y + 0.55 - i * 0.55, z, w, 0.33, 0.53, yellow)
      }
      // Segmented white S, clipped corners on the outside bends.
      const pt = (u, v) => [x + s * (u + v * 0.14) * 0.92, y + v, z + s * 0.47]
      const band = (a, b, c, d) => quad(pt(...a), pt(...b), pt(...c), pt(...d), cream)
      band([-1.54, 1.04], [1.52, 1.04], [1.52, 1.78], [-1.04, 1.78])
      band([-1.54, 0.33], [-0.72, 0.33], [-0.72, 1.04], [-1.54, 1.04])
      band([-1.05, -0.33], [1.54, -0.33], [1.05, 0.33], [-1.54, 0.33])
      band([0.72, -1.04], [1.54, -1.04], [1.54, -0.33], [0.72, -0.33])
      band([-1.52, -1.78], [1.04, -1.78], [1.54, -1.04], [-1.52, -1.04])
    }
  }

  function timetable(x, s) {
    const z = (trackOffset + 13.37) * s,
      y = floor + 2.95
    for (const dx of [-1.45, 1.45]) box(x + dx, floor + 2.49, z, 0.16, 4.98, 0.32, navy)
    box(x, y, z, 3, 4.14, 0.25, navy)
    for (const d of sides) {
      const line = (u, v, w, h, depth, color) => plaque(x + d * u, y + v, z + d * depth, w, h, color, d)
      line(0, 0, 2.72, 3.83, 0.14, cream)
      line(0, 1.54, 2.72, 0.72, 0.16, sea)
      line(-0.33, 1.57, 1.42, 0.15, 0.18, cream)
      line(-0.9, -0.3, 0.14, 2.55, 0.16, 0x118c95)
      for (let i = 0; i < 5; i++) {
        const v = 0.9 - 0.6 * i
        line(-0.9, v, 0.28, 0.22, 0.18, i === 2 ? 0xd76b3f : navy)
        line(0.27, v, i % 2 ? 1.2 : 1.56, 0.1, 0.16, steel)
      }
    }
  }

  function lift(x, s) {
    const z = liftLine * s
    box(x, (floor + base) / 2, z, 4.56, floor - base, 4.29, steel)
    for (const dx of [-2.12, 2.12]) box(x + dx, (floor + base) / 2, z, 0.41, floor - base, 4.51, stone)
    for (const h of [6, 12, 18]) if (h > base) box(x, h, z, 4.69, 0.33, 4.48, 0x77b4a4)
    box(x, floor + 2.95, z, 4.8, 5.9, 4.72, cream)
    box(x, floor + 5.79, z, 5.35, 0.21, 5.19, brass)
    box(x, floor + 5.98, z, 5.55, 0.23, 5.39, navy)
    box(x, floor + 6.16, z, 5.47, 0.14, 5.31, sea)
    box(x, floor + 6.26, z, 4.35, 0.11, 4.25, 0x76b9a8)
    for (const d of sides) {
      const front = z + d * 2.38
      plaque(x, floor + 2.39, front, 3.85, 4.78, navy, d)
      for (const dx of [-0.88, 0.88]) {
        plaque(x + dx, floor + 2.33, front + d * 0.022, 1.69, 4.48, 0x7bb8a8, d)
        plaque(x + dx, floor + 3.17, front + d * 0.039, 1.12, 1.51, steel, d)
        plaque(x + dx, floor + 3.17, front + d * 0.058, 0.88, 1.24, 0x3b8790, d)
      }
      plaque(x, floor + 5.22, front, 2.46, 0.58, sea, d)
      plaque(x, floor + 5.22, front + d * 0.02, 1.05, 0.1, cream, d)
      plaque(x + 2.13, floor + 2.6, front, 0.24, 0.61, navy, d)
      plaque(x + 2.13, floor + 2.67, front + d * 0.02, 0.16, 0.16, yellow, d)
    }
  }

  for (const s of sides) {
    const start = s < 0 ? -44 : upgraded ? 10 : 16
    deck(s, start)
    stairs(s)
    canopy(s, start)
    lift(-24 * s, s)
    if (upgraded) lift(-43 * s, s)
    timetable(-9.8 * s, s)
    for (const x of [-3.33, 9.8, 34.4]) bench(x * s, s)
    bin(1.17 * s, s)
    bin(39 * s, s)
  }
  totem(-16.12, trackOffset + 11.96)
  for (const x of [-38, -29.6, 4.7]) lamp(x)
}
