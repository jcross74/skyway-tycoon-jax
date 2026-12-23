// The car wrap is a little riverfront elevation. Render the artwork with
// the enamel in a single draw, even when only one set of doors is open.
const white = 0xf3fbff, silver = 0xb5e4ff, blue = 0x276b9c

export function skyline({ quad }, leaf = 0) {
  function panel(tint, a, b, c, d) {
    const depth = (leaf ? 3.832 : 3.681) + (tint === blue ? 0.018 : 0)
    const corners = [a, b, c, d]
    for (const side of [-1, 1]) {
      const points = corners.map(([x, y]) => [x, y, side * depth])
      quad(...(side < 0 ? points.reverse() : points), tint)
    }
  }
  function block(x, y, width, height, tint) {
    const l = x - width / 2, r = x + width / 2
    panel(tint, [l, y], [r, y], [r, y + height], [l, y + height])
  }
  function line(points, tint = white, width = 0.055) {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1], [u, v] = points[i]
      const k = width / (2 * Math.hypot(u - x, v - y)), a = k * (v - y), b = k * (x - u)
      panel(tint, [x + a, y + b], [u + a, v + b], [u - a, v - b], [x - a, y - b])
    }
  }
  const base = 1.81
  function tower(x, width, height, tint = white, vertical = false) {
    block(x, base, width, height, tint)
    if (vertical) {
      for (const side of [-1, 1]) block(x + side * width * 0.21, base + 0.09, 0.078, height - 0.19, blue)
    } else {
      for (let y = base + 0.18; y < base + height - 0.05; y += 0.218)
        block(x, y, width - 0.16, 0.065, blue)
    }
  }
  if (leaf) {
    for (const door of [-8.4, 8.4]) {
      const x = door + leaf * 0.97
      block(x, 1.69, 1.76, 0.077, white)
      tower(x - 0.44, 0.72, door * leaf > 0 ? 1.45 : 0.65, silver, leaf < 0)
      tower(x + 0.37, 0.77, door * leaf > 0 ? 0.83 : 1.21, white, leaf > 0)
    }
    return
  }
  for (const [x, width] of [[-12.24, 3.61], [0, 12.83], [12.27, 3.65]])
    block(x, 1.69, width, 0.077, white)
  // The stepped crown and three vertical banks of the downtown tower.
  tower(-2.1, 1.09, 1.58, silver)
  tower(-1.14, 0.62, 0.93)
  tower(0, 1.31, 1.58, white, true)
  block(0, 3.39, 0.99, 0.43, white)
  block(0, 3.82, 0.71, 0.29, silver)
  block(0, 4.11, 0.37, 0.19, white)
  block(0, 4.3, 0.086, 0.29, white)
  for (const y of [3.49, 3.69]) block(0, y, 0.79, 0.077, blue)
  tower(1.12, 0.62, 0.66, silver)
  tower(2.16, 1.12, 1.28)
  panel(white, [1.6, 3.09], [2.72, 3.09], [2.72, 3.53], [1.6, 3.14])
  tower(3.28, 0.75, 0.92, silver, true)
  tower(4.16, 0.68, 1.47)
  tower(5.01, 0.72, 1.28, silver)
  tower(5.87, 0.77, 0.65)
  // Main Street Bridge with the lift deck between its towers.
  for (const x of [-5.73, -3.48]) {
    block(x, base, 0.38, 1.28, white)
    block(x, 2.19, 0.14, 0.79, blue)
    block(x, 3.09, 0.51, 0.12, silver)
    block(x, 3.21, 0.28, 0.12, white)
  }
  block(-4.6, 2.01, 3.6, 0.11, white)
  block(-4.6, 2.38, 1.99, 0.09, white)
  line(Array.from({ length: 9 }, (_, i) => [-5.54 + i * 0.234, i % 2 ? 2.4 : 2.07]), silver, 0.081)
  tower(-13.53, 0.91, 0.59)
  tower(-12.52, 0.85, 1.19, silver)
  tower(-11.63, 0.66, 1.54, white, true)
  tower(-10.86, 0.56, 0.85)
  // The route line traces the river as it curls around the cab.
  line([[10.49, 2.96], [11.2, 2.96], [11.48, 2.64], [12.38, 3.02],
    [13.02, 2.52], [13.69, 2.71], [14.07, 2.62]])
  line([[10.52, 2.32], [11.24, 2.17], [11.48, 2.64], [11.84, 2.12],
    [12.21, 2.2], [12.45, 1.75], [13.02, 2.52], [13.68, 1.79]])
  line([[-14, 7.2], [-13.59, 7.6], [-13, 7.64], [-12.88, 7.18],
    [-11.97, 7.65], [-11.64, 7.29], [-11, 7.64], [-10.35, 7.67]])
}
