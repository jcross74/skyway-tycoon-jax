import { Color } from 'three'
import { miniature } from './models.js'

// The riverfront traffic mixes modern commuters with a few two-tone roadsters.
export const fleet = [
  ['sedan', 0xffefce],
  ['sedan', 0x368cb6],
  ['suv', 0x9cb9af],
  ['convertible', 0xee5442],
  ['van', 0xfff1d4],
  ['suv', 0x214766],
  ['sedan', 0xf7ad32],
  ['pickup', 0x158b86],
  ['sedan', 0xd14b36],
  ['convertible', 0x40c4b9],
  ['pickup', 0xead09c],
]

// Half length and width, belt and roof heights, tire radius, axle center,
// then the cabin's lower and upper corners along the direction of travel (+X).
const profiles = {
  sedan: [3.59, 1.53, 1.49, 2.52, 0.54, 2.32, -2.49, 1.94, -1.39, 0.88],
  suv: [3.84, 1.67, 1.73, 2.96, 0.64, 2.52, -3.35, 2.25, -2.86, 1.2],
  van: [4.17, 1.74, 1.79, 3.42, 0.62, 2.83, -3.82, 3.04, -3.63, 2.2],
  convertible: [3.85, 1.54, 1.42, 2.31, 0.53, 2.51, -2.05, 1.43, -1.85, 0.72],
  pickup: [4.14, 1.71, 1.78, 2.97, 0.67, 2.76, -0.61, 2.34, -0.46, 1.4],
}
const rubber = 0x132b38,
  ink = 0x233e49,
  glass = 0x20465c,
  sky = 0x397389
const chrome = 0xe6e4cd,
  steel = 0x859fa3,
  amber = 0xff9929,
  red = 0xfb3b25,
  lamp = 0xfff8c1

// Keep the same footprint and silhouette in either level of detail. All the
// trim, glass and wheels share the body's material and its instance matrix.
export function vehicle([type, enamel], detail = true) {
  return miniature(type + enamel + (detail ? '-near' : '-far'), ({ walls, cap, quad, box, beam }) => {
    const [l, w, belt, top, r, axle, back, front, rearPost, frontPost] = profiles[type]
    const roadster = type === 'convertible',
      pickup = type === 'pickup',
      van = type === 'van',
      suv = type === 'suv'
    const shade = new Color(enamel).multiplyScalar(0.57).getHex()
    const glint = new Color(enamel).lerp(new Color(0xffffda), 0.16).getHex()
    const faces = [-1, 1]

    // A horizontal section of the pressing. The four corners follow quarter
    // circles, leaving flat sections for the glass, lights and door shuts.
    function ring(lo, hi, y, z, radius, steps = detail ? 3 : 1) {
      const points = []
      for (let k = 0; k < 4; k++) {
        const x0 = k === 0 || k === 3 ? lo + radius : hi - radius
        const z0 = k < 2 ? radius - z : z - radius
        for (let i = 0; i <= steps; i++) {
          const angle = ((2 + k + i / steps) * Math.PI) / 2
          points.push([x0 + radius * Math.cos(angle), y, z0 + radius * Math.sin(angle)])
        }
      }
      return points
    }
    function face(sign, a, b, c, d, color) {
      if (sign > 0) quad(a, b, c, d, color)
      else quad(d, c, b, a, color)
    }
    function flank(s, z, a, b, c, d, tint) {
      const p = ([x, y]) => [x, y, s * z]
      face(s, p(a), p(b), p(c), p(d), tint)
    }
    function end(s, x, z, y, width, height, tint) {
      const p = (u, v) => [s * x, y + (height * v) / 2, z + (width * u) / 2]
      face(-s, p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), tint)
    }

    const corner = roadster ? 0.53 : 0.39
    const base = ring(-l + 0.16, l - 0.16, 0.39, w - 0.16, corner)
    const belly = ring(-l, l, 0.68, w, corner)
    const shoulder = ring(-l + 0.03, l - 0.055, belt - 0.23, w, corner)
    const deck = ring(-l + 0.24, l - 0.31, belt, w - 0.19, corner)
    walls(base, belly, suv || pickup ? rubber : shade)
    walls(belly, shoulder, enamel)
    if (detail) {
      const roll = ring(-l + 0.09, l - 0.14, belt - 0.084, w - 0.053, corner)
      walls(shoulder, roll, enamel)
      walls(roll, deck, glint)
      cap([...base].reverse(), rubber)
    } else walls(shoulder, deck, enamel)
    cap(deck, enamel)

    const lowW = w - 0.22,
      highW = w - (van ? 0.31 : 0.44)
    const eaves = top - 0.17
    // Slant each end of the greenhouse independently. Reflected strips of
    // sky and sunlight lie on the same rake as the windscreen.
    function cabin() {
      const section = (t) =>
        ring(
          back + (rearPost - back) * t,
          front + (frontPost - front) * t,
          belt + (eaves - belt) * t,
          lowW + (highW - lowW) * t,
          0.23,
        )
      const foot = section(0),
        header = section(1)
      const roof = ring(rearPost + 0.19, frontPost - 0.19, top, highW - 0.18, 0.27)
      if (detail) {
        const reflection = section(0.61)
        walls(foot, reflection, glass)
        walls(reflection, header, sky)
        const rail = ring(rearPost + 0.049, frontPost - 0.048, top - 0.053, highW - 0.054, 0.22)
        walls(header, rail, enamel)
        walls(rail, roof, glint)
      } else {
        walls(foot, header, glass)
        walls(header, roof, enamel)
      }
      cap(roof, enamel)
      for (const s of faces) {
        function pillar(x, u, width, color) {
          const z0 = s * (lowW + 0.017),
            z1 = s * (highW + 0.017)
          face(s, [x, belt, z0], [x + width, belt, z0], [u + width, eaves, z1], [u, eaves, z1], color)
        }
        // The delivery van has a solid cargo box with a citrus stripe.
        if (van) {
          const side = (u, v, dz = 0) => [
            u,
            belt + (eaves - belt) * v,
            s * (lowW + (highW - lowW) * v + 0.025 + dz),
          ]
          face(s, side(back + 0.23, 0), side(0.49, 0), side(0.49, 1), side(rearPost + 0.23, 1), enamel)
          if (detail) {
            for (const [v, c] of [
              [0.12, 0x0ca698],
              [0.29, amber],
            ]) {
              face(
                s,
                side(back + 0.32, v, 0.014),
                side(0.39, v, 0.014),
                side(0.39, v + 0.11, 0.014),
                side(back + 0.36, v + 0.11, 0.014),
                c,
              )
            }
          }
        } else {
          pillar(back + 0.23, rearPost + 0.23, pickup ? 0.16 : 0.32, enamel)
          if (!pickup) pillar(-0.42, -0.49, 0.15, rubber)
          if (suv) pillar(-2.05, -1.98, 0.14, rubber)
        }
        pillar(front - 0.365, frontPost - 0.365, 0.135, enamel)
        if (!detail) continue
        const a = [back + 0.23, belt + 0.01, s * (lowW + 0.032)],
          b = [front - 0.23, belt + 0.01, s * (lowW + 0.032)]
        face(s, a, b, [b[0] - 0.05, belt + 0.074, b[2]], [a[0] + 0.05, belt + 0.074, a[2]], chrome)
        const shine = (x, v) => [x, belt + (eaves - belt) * v, s * (lowW + (highW - lowW) * v + 0.013)]
        const x0 = van ? 1.05 : pickup ? 0.52 : 0.16
        face(
          s,
          shine(x0, 0.11),
          shine(x0 + 0.24, 0.11),
          shine(x0 + 0.044, 0.96),
          shine(x0 - 0.16, 0.96),
          0x44798b,
        )
        // A short diagonal highlight on each end pane.
        const screen = (v, z) => [
          (s > 0 ? front + (frontPost - front) * v : back + (rearPost - back) * v) + s * 0.015,
          belt + (eaves - belt) * v,
          z,
        ]
        for (const [z, width] of [
          [-0.91, 0.26],
          [-0.54, 0.08],
        ]) {
          face(
            -s,
            screen(0.05, z),
            screen(0.05, z + width),
            screen(0.94, z + 0.39 + width),
            screen(0.94, z + 0.39),
            0x709ca6,
          )
        }
        if (suv) {
          box(-0.89, top + 0.09, s * (highW - 0.27), 3.13, 0.09, 0.11, ink)
          for (const x of [-2.28, 0.49]) box(x, top + 0.03, s * (highW - 0.27), 0.2, 0.1, 0.14, steel)
        }
      }
    }

    function driver() {
      // The driver's left side is -Z when facing forward along +X.
      const seat = -0.61
      const section = (y, x, r) =>
        ring(x - r, x + r, belt + y, r, r * 0.81, 1).map(([x, y, z]) => [x, y, z + seat])
      const skin = 0xca8152,
        shirt = 0xf7dc93,
        hair = 0x482f2b
      const shoulder = section(0.49, -0.04, 0.248)
      const chin = section(0.47, 0.016, 0.15)
      const brow = section(0.77, 0.032, 0.19)
      const crown = section(0.904, -0.004, 0.135)
      walls(section(0.025, 0, 0.32), shoulder, shirt)
      cap(shoulder, shirt)
      walls(chin, brow, skin)
      walls(brow, crown, hair)
      cap(crown, hair)
      box(0.49, belt + 0.34, seat, 0.072, 0.089, 0.61, rubber)
      for (const s of faces) {
        const z = seat + s * 0.253
        beam(0, belt + 0.4, 0.24, belt + 0.29, z, 0.155, 0.137, shirt)
        beam(0.19, belt + 0.3, 0.5, belt + 0.35, z, 0.096, 0.107, skin)
      }
    }

    // The roadster's windshield is a narrow hoop visible from either side.
    function cockpit() {
      cap(ring(back, front, belt + 0.018, lowW, 0.35), rubber)
      const point = (s, t, dy = 0) => [
        front + (frontPost - front) * t,
        belt + (top - belt) * t + dy,
        s * (lowW - 0.17 * t),
      ]
      for (const s of faces) {
        const pane = (z, t) => point(z, t, s * 0.012)
        face(s, pane(-1, 0), pane(-1, 1), pane(1, 1), pane(1, 0), sky)
        const edge = (v, dz) => [
          front + (frontPost - front) * v,
          belt + (top - belt) * v + 0.035,
          s * (lowW - 0.17 * v - dz),
        ]
        face(-s, edge(0, 0), edge(1, 0), edge(1, 0.078), edge(0, 0.078), chrome)
        if (detail) {
          const seat = ring(-0.69, -0.28, belt + 0.51, 0.49, 0.15, 2)
          const cushion = seat.map(([x, y, z]) => [x, y, z + s * 0.61])
          walls(
            cushion.map(([x, y, z]) => [x + 0.16, belt + 0.024, z]),
            cushion,
            0xbf7444,
          )
          cap(cushion, 0xffdf9f)
        }
      }
      if (detail) {
        quad(
          point(0.45, 0.05, 0.03),
          point(0.18, 0.95, 0.03),
          point(0.46, 0.95, 0.03),
          point(0.69, 0.05, 0.03),
          0x86b4b6,
        )
        box(0.95, belt + 0.11, 0, 0.38, 0.2, 2.25, 0x734b35)
        driver()
      }
      box(frontPost, top, 0, 0.09, 0.075, (lowW - 0.17) * 2, chrome)
      box(-1.47, belt + 0.13, 0, 0.37, 0.21, 2.17, 0xf9c783)
    }
    if (roadster) cockpit()
    else cabin()
    if (pickup) {
      cap(ring(-l + 0.46, back - 0.11, belt + 0.017, w - 0.36, 0.12, 1), ink)
      if (detail) {
        for (let i = -3; i <= 3; i++) box(-2.17, belt + 0.044, i * 0.32, 2.56, 0.042, 0.094, 0x3f5660)
        for (const s of faces) box(-2.17, belt + 0.062, s * (w - 0.28), 3.14, 0.106, 0.136, shade)
      }
    }

    function wheel(s, x) {
      const n = detail ? 12 : 8
      const rim = (radius, z) =>
        Array.from({ length: n }, (_, i) => {
          const a = (-s * i * 2 * Math.PI) / n
          return [x + radius * Math.cos(a), r + radius * Math.sin(a), s * (w + z)]
        })
      const tire = rim(r, 0.061),
        hub = rim(r * 0.57, 0.104)
      walls(rim(r, -0.26), tire, rubber)
      if (detail) {
        // Half round lips cover the cutout over each tire.
        for (let i = 0; i < 8; i++) {
          const arch = (u, dr, dz) => [
            x + (r + dr) * Math.cos((Math.PI * u) / 8),
            r + (r + dr) * Math.sin((Math.PI * u) / 8),
            s * (w + dz),
          ]
          face(
            s,
            arch(i, 0.115, 0.016),
            arch(i + 1, 0.115, 0.016),
            arch(i + 1, 0.02, 0.088),
            arch(i, 0.02, 0.088),
            suv || pickup ? ink : shade,
          )
        }
        const sidewall = rim(r * 0.86, 0.097)
        walls(tire, sidewall, rubber)
        walls(sidewall, hub, roadster ? chrome : ink)
        const recess = rim(r * 0.46, 0.119)
        walls(hub, recess, chrome)
        cap(recess, rubber)
        const center = rim(r * 0.18, 0.15)
        const spoke = rim(r * 0.475, 0.135)
        for (let i = 0; i < n; i += 2) quad(center[i], center[i + 1], spoke[i + 1], spoke[i], steel)
        cap(center, chrome)
      } else {
        walls(tire, hub, rubber)
        cap(hub, chrome)
      }
    }

    function classicLight(s) {
      const bezel = (x, radius) =>
        Array.from({ length: 10 }, (_, i) => {
          const angle = (i * Math.PI) / 5
          return [l + x, 1 + radius * Math.sin(angle), s * (w - 0.67) + radius * Math.cos(angle)]
        })
      const reflector = bezel(0.067, 0.158)
      walls(bezel(-0.07, 0.227), bezel(0.04, 0.213), chrome)
      walls(bezel(0.04, 0.213), reflector, ink)
      cap(reflector, lamp)
    }

    // Sweep the lenses around the quarter panels. Each successive strip
    // takes a steeper angle as it turns the corner.
    function lamps(s, dir) {
      const head = dir > 0
      const y = belt - (head ? 0.425 : 0.455)
      const lens = (dz, dx, half) => [-1, 1].map((v) => [dir * (l + dx), y + v * half, s * (w - dz)])
      const strip = ([a, b], [c, d], color) => face(-s * dir, a, c, d, b, color)
      const outer = lens(0.39, 0.018, 0.103)
      const indicator = lens(0.2, -0.024, 0.094)
      strip(lens(0.89, 0.018, head ? 0.115 : 0.15), outer, head ? lamp : red)
      strip(outer, indicator, head ? amber : red)
      strip(indicator, lens(0.076, -0.131, 0.068), head ? amber : red)
    }

    for (const s of faces) {
      wheel(s, -axle)
      wheel(s, axle)
      end(s, l + 0.014, 0, 0.93, 1.12, 0.39, rubber)
      if (!detail) {
        end(1, l + 0.018, s * (w - 0.63), belt - 0.425, 0.53, 0.233, lamp)
        end(-1, l + 0.018, s * (w - 0.62), belt - 0.455, 0.48, 0.31, red)
        continue
      }
      if (roadster) classicLight(s)
      else lamps(s, 1)
      lamps(s, -1)
      end(-1, l + 0.033, s * (w - 0.62), belt - 0.475, 0.36, 0.063, chrome)
      end(1, l + 0.034, 0, 0.97 + s * 0.078, 1.02, 0.049, steel)
      end(s, l + 0.05, 0, s > 0 ? 0.827 : 1.01, 0.53, 0.218, chrome)
      end(s, l + 0.064, 0, s > 0 ? 0.83 : 1.015, 0.337, 0.058, 0x188072)
      const bumper = roadster ? chrome : suv || pickup ? ink : steel
      const bumperRim = (y, d) => ring(s * l - 0.204 + d, s * l + 0.204 - d, y, w - 0.13 - d, 0.142, 2)
      const edge = bumperRim(0.664, 0),
        ridge = bumperRim(0.708, 0.053)
      walls(bumperRim(0.527, 0.037), edge, bumper)
      walls(edge, ridge, bumper)
      cap(ridge, bumper)
      // The hood creases run inward toward the grille.
      const crease = (x, z) => [x, belt + 0.014, s * z]
      face(
        -s,
        crease(front + 0.05, 0.85),
        crease(l - 0.54, 0.54),
        crease(l - 0.54, 0.596),
        crease(front + 0.05, 1.02),
        glint,
      )
      const seam = (a, b) =>
        flank(s, w + 0.015, [a, 0.72], [a + 0.028, 0.72], [b + 0.028, belt - 0.25], [b, belt - 0.25], shade)
      const handle = (x) => box(x, belt - 0.38, s * (w + 0.034), 0.31, 0.069, 0.07, chrome)
      const door = van ? 0.47 : pickup ? -0.54 : roadster ? -1.25 : -0.38
      seam(door, door - 0.04)
      seam(Math.min(front - 0.27, axle - r - 0.14), front - 0.44)
      handle(door + 0.29)
      if (!van && !pickup && !roadster) {
        const rear = -axle + r + 0.22
        seam(rear, rear - 0.14)
        handle(rear + 0.15)
      }
      if (roadster)
        flank(
          s,
          w + 0.024,
          [-l + 0.52, 1.126],
          [l - 0.64, 0.93],
          [l - 0.64, 0.996],
          [-l + 0.52, 1.23],
          chrome,
        )
      // Short stems carry rounded enamel mirror caps and silvered glass.
      const mx = front - 0.45
      box(mx, belt + 0.124, s * (w - 0.093), 0.105, 0.072, 0.46, ink)
      const mirror = ring(mx - 0.109, mx + 0.12, belt + 0.115, 0.169, 0.084, 1).map(([x, y, z]) => [
        x,
        y,
        z + s * (w + 0.113),
      ])
      const lid = mirror.map(([x, y, z]) => [x, y + 0.159, z])
      walls(mirror, lid, enamel)
      cap(lid, glint)
      end(-1, -mx + 0.118, s * (w + 0.113), belt + 0.192, 0.155, 0.11, chrome)
    }
  })
}
