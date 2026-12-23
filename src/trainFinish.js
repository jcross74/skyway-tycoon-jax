import { Color, Float32BufferAttribute, Uint16BufferAttribute } from 'three'

const cobalt = 0x0368b7, azure = 0x168cda, electric = 0x38bcff
const glass = 0x081b2c, rubber = 0x091721, lamp = 0xfffcd2, led = 0xffffff

// Match the original glTF swatches before combining the coloured meshes.
// The four window colours double as the night-light mask in vehicleLights.
const enamel = new Map([
  [0xf9fbfd, 0xf5fcff], [0xcedbe4, 0xc6d7e5], [0x90a5b7, 0x7297ae],
  [0x677c8d, 0x345363], [0x32455b, 0x132d45], [0x112030, rubber],
  [0x102c4d, 0x13384e], [0x1f4263, 0x285b74], [0x2e5475, 0x377888],
  [0x335979, 0x65a7ac], [0x354c61, 0x547478], [0x52697e, 0x779899],
  [0x1c354b, 0x194659], [0xffae27, 0xffbc42],
])

// Each row of the loft has its own paint. A sky reflection rolls over
// the shoulder and wraps around the cab below the windscreen.
function shell(y, x) {
  if (y > 8.46) return 0xe8f3ff
  if (y > 8.3) return 0x00569e
  if (y > 8) return 0x0977ce
  if (y > 7.46) return electric
  if (y > 4) return x > 12 ? 0x0673c0 : 0x07599c
  if (y > 2.57) return x > 14.45 ? electric : azure
  if (y > 1.57) return cobalt
  if (y > 1.37) return 0x23a8ee
  if (y > 1) return 0x005498
  return 0x023266
}

// Rake the cab and roof as one surface, keeping the sliding doors, bogies
// and lower coupling at the original positions of the Blender model.
function rake(x, y) {
  return x - 0.21 * Math.max(0, y - 3.29) * Math.min(1, Math.max(0, (x - 10.4) / 2.2))
}

export function finishCar(name, geometry) {
  const { color, position } = geometry.attributes
  const rgb = new Float32BufferAttribute(new Float32Array(color.count * 3), 3)
  const paint = new Color()
  const door = name === 'DoorL' || name === 'DoorR'
  for (let i = 0; i < color.count; i += 3) {
    const original = paint.fromBufferAttribute(color, i).getHex()
    let tint = enamel.get(original) ?? original
    if (door) {
      if (original === 0xcedbe4) tint = cobalt
      if (original === 0x0960bd) tint = 0x0764ad
      if (original === 0x19dbc7) tint = cobalt
      if (original === 0xf9fbfd) tint = azure
    }
    if (name === 'Windows' && original === 0xcedbe4) tint = azure
    if (name === 'Roof' && Math.abs(position.getZ(i)) > 2.55) tint = 0x1974b7
    for (let j = i; j < i + 3; j++) {
      const x = position.getX(j), y = position.getY(j)
      if (name === 'Shell' && original !== 0x112030) tint = shell(y, x)
      position.setX(j, rake(x, y))
      paint.setHex(tint)
      rgb.setXYZ(j, paint.r, paint.g, paint.b)
    }
  }
  if (name === 'Shell' || name === 'Roof') geometry.computeVertexNormals()
  geometry.setAttribute('color', rgb)
}

// Emissive lenses and the run number should read even when the cab is
// in the shade. Keep the lamp rims on a separate, warmer night circuit.
export function cabLights(geometry) {
  const { color } = geometry.attributes
  for (let i = 0; i < color.count; i++) {
    if (color.getX(i) === 1 && color.getY(i) === 1 && color.getZ(i) === 1)
      color.setXYZ(i, 2.7, 2.2, 2.1)
  }
  return geometry
}

// The opaque glazing gives way to a lit cabin on game days. The skyline
// goes on afterwards, so it remains continuous below the open windows.
export function splitCabin(geometry) {
  const { position } = geometry.attributes
  const body = [], glass = []
  const inBand = i =>
    Math.abs(position.getX(i)) < 6.51 && Math.abs(position.getZ(i)) > 3.59 &&
    position.getY(i) > 3.28 && position.getY(i) < 7.33
  for (let i = 0; i < position.count; i += 3) {
    const target = inBand(i) && inBand(i + 1) && inBand(i + 2) ? glass : body
    target.push(i, i + 1, i + 2)
  }
  return [body, glass].map(indices => geometry.setIndex(indices).toNonIndexed())
}

function surface(quad, project) {
  function patch(color, offset, ...corners) {
    quad(...corners.map(([u, y]) => project(u, y, offset)), color)
  }
  function strip(color, offset, x, y, x2, y2, w) {
    const k = w / (2 * Math.hypot(x2 - x, y2 - y))
    const u = (y2 - y) * k, v = (x - x2) * k
    patch(color, offset, [x + u, y + v], [x2 + u, y2 + v], [x2 - u, y2 - v], [x - u, y - v])
  }
  return { patch, strip }
}

function windscreen(u, y, offset) {
  return [rake(15.24 - (y - 3.29) * 0.98 / 4.03, y) + offset, y, -u]
}

// A common set of LED strokes on each cab. The extra diagonal and upright
// let 102 keep the slanted type of the reference car at small scales.
const strokes = [
  [-0.2, 7.04, 0.2, 7.04], [0.16, 7.04, 0.16, 6.8],
  [0.16, 6.8, 0.16, 6.56], [-0.2, 6.56, 0.2, 6.56],
  [-0.16, 6.56, -0.16, 6.8], [-0.16, 6.8, -0.16, 7.04],
  [-0.2, 6.8, 0.2, 6.8], [-0.15, 6.88, 0.03, 7.05],
  [0.03, 7.09, 0.03, 6.51], [0.16, 6.83, -0.16, 6.56],
]
const numerals = ['012345', '78', '0193', '01236', '1256', '02356', '023456', '012', '0123456', '012356']

export function numberBoard({ quad }) {
  const { strip } = surface(quad, windscreen)
  for (const x of [-0.59, 0, 0.59]) {
    for (const [u, y, v, h] of strokes) {
      strip(led, 0.126, x + u + (y - 6.8) * 0.18, y, x + v + (h - 6.8) * 0.18, h, 0.11)
    }
  }
}

// This board is the first part of every car frame. Each stroke is one
// quad (six vertices). All other triangles retain their original order.
export function cabIndex(number, count) {
  const indices = []
  const digits = String(number).padStart(3, '0')
  for (let i = 0; i < 3; i++) {
    for (const stroke of numerals[digits[i]]) {
      const start = (i * strokes.length + Number(stroke)) * 6
      for (let j = 0; j < 6; j++) indices.push(start + j)
    }
  }
  const first = 3 * strokes.length * 6
  const data = new Uint16Array(indices.length + count - first)
  data.set(indices)
  for (let i = first; i < count; i++) data[indices.length + i - first] = i
  return new Uint16BufferAttribute(data, 1)
}

// The blue car has a single swept screen with a pair of narrow light
// clusters below it. Draw the markings directly onto that inclined plane.
export function coachwork({ quad, box }) {
  const { patch, strip } = surface(quad, windscreen)
  function pane(tint, depth, spans) {
    for (let i = 1; i < spans.length; i++) {
      const [a, h] = spans[i - 1], [b, j] = spans[i]
      patch(tint, depth, [-a, h], [a, h], [b, j], [-b, j])
    }
  }
  pane(rubber, 0.03, [[2.14, 3.3], [2.51, 3.5], [2.52, 6.93], [2.32, 7.55], [1.93, 7.79]])
  pane(glass, 0.06, [[2.12, 3.43], [2.4, 3.57], [2.39, 6.85], [2.19, 7.45], [1.86, 7.65]])
  patch(0x173c5d, 0.08, [-2.39, 4.49], [2.39, 5.63], [2.39, 6.51], [-2.39, 6.51])
  patch(0x265478, 0.09, [-2.34, 3.82], [-2.14, 3.82], [-1.07, 6.5], [-1.58, 6.5])
  strip(0x265478, 0.1, -2.06, 3.76, -0.88, 6.47, 0.059)
  strip(0x224967, 0.11, 1.44, 4.81, 1.87, 6.42, 0.15)
  strip(0x224967, 0.1, -2.16, 7.21, 2.16, 7.21, 0.087)
  strip(rubber, 0.12, 0, 3.33, 1.34, 5.44, 0.11)
  strip(0x48677e, 0.13, 0.65, 4.37, 1.74, 5.77, 0.065)
  strip(rubber, 0.14, 0.29, 4.31, 1.91, 5.89, 0.081)
  const nose = surface(quad, (u, y, offset) => [15.24 + offset, y, -u])
  nose.patch(0xe62b47, 0.044, [-0.49, 2.42], [0.49, 2.42], [0.49, 3.24], [-0.49, 3.24])
  for (const d of [-1, 1]) {
    // The crest on the nose borrows the twin span of the Main Street Bridge.
    nose.strip(0xfffaff, 0.069, 0.31 * d, 2.74, 0, 3.09, 0.084)
    nose.strip(0xfffaff, 0.069, 0.21 * d, 2.96, 0, 2.57, 0.084)
    const cheek = surface(quad, (u, y, offset) => [15.19 + offset - Math.max(0, Math.abs(u) - 2.6) * 0.25, y, -u])
    const lampPanel = (color, depth, a, b, c, e) => {
      const corners = [a, b, c, e].map(([u, y]) => [u * d, y])
      cheek.patch(color, depth, ...(d < 0 ? corners.reverse() : corners))
    }
    lampPanel(0x002e57, 0.065, [1.03, 1.94], [3.17, 2.03], [3.21, 2.53], [1.39, 2.51])
    lampPanel(lamp, 0.093, [1.28, 2.05], [3.08, 2.14], [3.11, 2.41], [1.5, 2.39])
    lampPanel(led, 0.112, [1.39, 2.12], [3.04, 2.18], [3.06, 2.36], [1.53, 2.35])
    for (const z of [2.11, 2.66]) cheek.strip(0x7abacb, 0.126, z * d, 2.09, z * d, 2.44, 0.06)

    // Swept quarter glass, and a glint along the two edges of the nose.
    const side = surface(quad, (u, y, offset) => [rake(u * d, y), y, d * (3.61 + offset)])
    const window = (tint, depth, ...corners) =>
      side.patch(tint, depth, ...(d < 0 ? corners.reverse() : corners).map(([u, y]) => [u * d, y]))
    window(rubber, 0.02, [10.57, 3.46], [14.02, 3.46], [12.98, 7.12], [10.57, 7.12])
    window(0x0c253b, 0.04, [10.72, 3.61], [13.81, 3.61], [12.85, 6.95], [10.72, 6.95])
    window(0x225270, 0.053, [10.72, 5.84], [13.09, 6.07], [12.85, 6.95], [10.72, 6.95])
    side.strip(0x92e1ff, 0.064, d * 14.09, 3.48, d * 13.08, 7.11, 0.075)
    side.strip(electric, 0.04, d * 10.5, 3.26, d * 13.97, 3.26, 0.074)
    box(15.23, 1.06, d * 1.13, 0.24, 0.11, 0.9, 0x071926)
  }
  box(15.05, 1.16, 0, 0.41, 0.9, 2.36, rubber)
  box(15.24, 0.99, 0, 0.38, 0.58, 1.32, 0x4b6978)
  box(15.46, 0.99, 0, 0.06, 0.31, 0.88, rubber)
}
