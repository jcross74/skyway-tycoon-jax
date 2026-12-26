import { BufferGeometry, Color, Float32BufferAttribute } from 'three'

import { profiles } from './fleet-data.js'
export { profiles }

export const families = {
  sedan: 'Sedan',
  suv: 'Utility',
  van: 'Utility',
  convertible: 'Sport',
  pickup: 'Pickup',
  fastback: 'GT',
  crossover: 'Cross',
  threeRow: 'Summit',
  electric: 'Volt',
  offroad: 'Trail',
}
export const pickupBody = (family) => ['Pickup', 'Volt', 'Trail'].includes(family)
export const trafficScale = (family) => (pickupBody(family) ? 1.4 : 1.5)

// At map scale a moving car is about three pixels long. Fold the lenses
// into the four angled corners so they stay visible from above at dusk.
export function mapCar(type, paint, medium = false) {
  const family = families[type]
  const [length, width, height, front, belt, back, rearPost, frontPost, screen, axle, radius] =
    profiles[family]
  const half = width / 2,
    tail = front - length,
    scale = trafficScale(family)
  const rubber = 0x17202b,
    glass = 0x253c50
  const positions = [],
    colors = [],
    indices = [],
    tint = new Color()
  function face(points, color) {
    const start = positions.length / 3
    tint.setHex(color)
    for (const [x, y, z] of points) {
      positions.push(x * scale, y * scale, z * scale)
      colors.push(tint.r, tint.g, tint.b)
    }
    for (let i = 2; i < points.length; i++) indices.push(start, start + i - 1, start + i)
  }
  function band(lower, upper, color, lamps = false) {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8
      const lamp = i < 4 ? 0xfff8c1 : 0xfb3b25
      face([lower[i], upper[i], upper[j], lower[j]], lamps && i % 2 ? lamp : color)
    }
  }
  const ring = (a, b, y, w, c) => [
    [a + c, y, -w],
    [b - c, y, -w],
    [b, y, -w + c],
    [b, y, w - c],
    [b - c, y, w],
    [a + c, y, w],
    [a, y, w - c],
    [a, y, -w + c],
  ]
  const foot = ring(tail + 0.07, front - 0.07, 0.1, half - 0.09, 0.24)
  const shoulder = ring(tail, front, belt - 0.2, half, 0.29)
  const deck = ring(tail + 0.065, front - 0.09, belt, half - 0.065, 0.25)
  if (medium) {
    const sill = ring(tail + 0.01, front - 0.01, 0.31, half - 0.01, 0.27)
    band(foot, sill, rubber)
    band(sill, shoulder, paint)
  } else band(foot, shoulder, paint)
  band(shoulder, deck, paint, true)
  face(deck.reverse(), paint)
  const roof = ring(rearPost, frontPost, height, half - 0.235, 0.1)
  band(ring(back, screen, belt, half - 0.11, 0.11), roof, glass)
  face(roof.reverse(), family === 'Utility' || family === 'Cross' ? rubber : paint)
  if (pickupBody(family)) {
    const a = tail + 0.16,
      b = back - 0.095,
      y = belt + 0.012,
      w = half - 0.19
    face(
      [
        [a, y, -w],
        [a, y, w],
        [b, y, w],
        [b, y, -w],
      ],
      rubber,
    )
  }
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const at = (x, y) => [end * axle + side * x * radius, radius * (1 + y), side * (half + 0.005)]
      if (!medium) {
        face([at(-0.78, -1), at(0.78, -1), at(1, 0.8), at(-1, 0.8)], rubber)
      } else {
        const circle = (r) =>
          Array.from({ length: 8 }, (_, i) =>
            at(r * Math.cos((i * Math.PI) / 4), r * Math.sin((i * Math.PI) / 4)),
          )
        const rim = circle(0.59)
        band(rim, circle(1), rubber)
        face(rim, 0x95a5ad)
      }
    }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
