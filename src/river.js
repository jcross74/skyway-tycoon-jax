import { Vector3 } from 'three'

// Short bands of reflected light stay anchored to the river as the view moves.
// Tile the field at three wavelengths so that an individual wavelet can resolve
// into smaller ripples when the player follows a boat.
const clamp = (v) => Math.max(0, Math.min(1, v))
const hash = (x, z) => {
  let n = Math.imul(x, 1597334677) ^ Math.imul(z, 3812015801)
  n = Math.imul(n ^ (n >>> 16), 2246822507)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}

function exposed(w, x, z, pad) {
  if (!w.isWater({ x, z })) return false
  // Leave the pier deck and its shadow clear of the screen-space ripples.
  if (x > 25980 - pad && x < 26388 + pad && Math.abs(z - 3519 + (x - 25988) * 0.174) < 13 + pad) return false
  for (const { a, b, width, length } of w.bridges) {
    const u = (b[0] - a[0]) / length,
      v = (b[1] - a[1]) / length
    const dx = x - a[0],
      dz = z - a[1]
    const d = dx * u + dz * v
    if (d >= -pad && d < length + pad && Math.abs(dz * u - dx * v) < width / 2 + pad) return false
  }
  return true
}
function layer(ctx, w, time, step, alpha) {
  if (alpha < 0.02) return
  const a = w.w / (2 * w.scale),
    b = w.h / (2 * w.scale * w.st)
  const dx = Math.abs(a * w.co) + Math.abs(b * w.si)
  const dz = Math.abs(a * w.si) + Math.abs(b * w.co)
  const path = Array.from({ length: 5 }, () => new Path2D())
  const minX = Math.floor((w.x - dx) / step) - 1,
    maxX = Math.ceil((w.x + dx) / step) + 1
  const minZ = Math.floor((w.z - dz) / step) - 1,
    maxZ = Math.ceil((w.z + dz) / step) + 1
  const cache = (w.rippleCache ??= new Map())
  if (cache.size > 48000) cache.clear()
  const bands = (time * 1.45) / Math.sqrt(step * 0.15)
  for (let i = minX; i <= maxX; i++) {
    for (let j = minZ; j <= maxZ; j++) {
      const key = step * 1e9 + (i + 13000) * 26000 + j
      let r = cache.get(key)
      if (r === undefined) {
        const x = step * (i + hash(i, j)),
          z = step * (j + hash(j, -i))
        const size = step * (0.09 + 0.29 * hash(i - 19, j + 53))
        if (exposed(w, x, z, step * 0.4) && w.isWater({ x: x - size, z }) && w.isWater({ x: x + size, z })) {
          r = { x, z, size, phase: hash(i + 91, j - 61) * 6.28, dark: hash(i + 21, j + 810) > 0.68 }
        } else r = false
        cache.set(key, r)
      }
      if (!r) continue
      const t = bands + r.phase,
        s = Math.sin(t)
      const f = clamp(0.54 + 0.36 * s + 0.23 * Math.cos(0.73 * t + r.z / step))
      if (f < 0.12) continue
      const x = r.x + Math.cos(0.6 * t) * r.size * 0.25,
        z = r.z + s * 0.17 * step
      const d = r.size * (0.21 + 0.79 * f)
      const p = path[r.dark ? 0 : 1 + Math.min(3, Math.floor(f * 4))]
      p.moveTo(x - d, z + 0.13 * d)
      p.quadraticCurveTo(x - 0.2 * d, z - 0.21 * d, x + d, z - 0.11 * d)
      if (f > 0.74) {
        p.moveTo(x - 0.3 * d, z + 0.21 * d)
        p.lineTo(x + 0.46 * d, z + 0.14 * d)
      }
    }
  }
  ctx.globalAlpha = alpha
  const inks = ['#066b9363', '#93e7f430', '#b7f5fb50', '#d1fbfc77', '#e9ffffbc']
  for (let i = 0; i < path.length; i++) {
    ctx.strokeStyle = inks[i]
    ctx.lineWidth = Math.max(0.9 / w.scale, step * 0.044)
    ctx.stroke(path[i])
  }
}

const point = new Vector3(),
  tangent = new Vector3()
function wake(ctx, vessel, seconds) {
  const { t, channel, length, width, speed, kind } = vessel
  const slow = kind === 'sail'
  const tail = length * (slow ? 2.1 : 3.35)
  const period = tail / speed
  const distance = channel.getLength()
  // Each crest starts at the stern and stays on the course actually sailed.
  // The two diverging bands spread with the age of the wake.
  for (let i = 0; i < 56; i++) {
    const f = (i / 56 + seconds / period) % 1
    const u = (1 + t - (length * 0.91 + f * tail) / distance) % 1
    channel.getPointAt(u, point)
    channel.getTangentAt(u, tangent)
    const noise = hash(i, 2)
    ctx.globalAlpha = (1 - f) ** 1.45 * (slow ? 0.46 : 0.88)
    ctx.strokeStyle = i % 3 === 0 ? '#b7ffff' : '#f6fffc'
    for (const side of [-1, 1]) {
      const spread = side * (width * (0.71 + noise * 0.21) + tail * f * 0.23)
      const x = point.x - tangent.z * spread,
        z = point.z + tangent.x * spread
      const l = ((0.8 + noise) * tail) / 39,
        offset = side * l * 0.27
      ctx.lineWidth = (0.27 + noise) * width * 0.113
      ctx.beginPath()
      ctx.moveTo(x, z)
      ctx.lineTo(x - tangent.x * l - tangent.z * offset, z - tangent.z * l + tangent.x * offset)
      ctx.stroke()
    }
    const r = width * (0.42 + f * 0.98) * noise
    // Broken propeller foam, narrowing into little flecks with distance.
    ctx.fillStyle = '#d5fffb'
    ctx.globalAlpha *= 0.41
    for (let j = 0; j < 5; j++) {
      const offset = (hash(i, j * 31 + 9) * 2 - 1) * (r + width * 0.35)
      const d = hash(i, 73 + j) * 2.9
      ctx.beginPath()
      ctx.ellipse(
        point.x - offset * tangent.z + d * tangent.x,
        point.z + offset * tangent.x + d * tangent.z,
        (0.37 + noise * 1.02) * width * 0.094,
        width * (0.024 + hash(i, j + 73) * 0.047),
        Math.atan2(tangent.z, tangent.x),
        0,
        2 * Math.PI,
      )
      ctx.fill()
    }
  }
}

export function paintRiver(ctx, w) {
  const k = w.scale,
    time = w.reduce ? 0 : w.clock
  // Beyond the neighborhood scale, a single visible crest is under a pixel.
  if (k < 0.09) return
  const origin = w.screen({ x: 0, z: 0 }, 0.13)
  ctx.save()
  ctx.translate(origin.x, origin.y)
  ctx.transform(w.co * k, w.si * w.st * k, -w.si * k, w.co * w.st * k, 0, 0)
  ctx.lineCap = 'round'
  // At the lowest zoom, skip subpixel strokes.
  layer(ctx, w, time, 78, clamp((0.46 - k) * 4) * 0.45)
  layer(ctx, w, time, 32, clamp((k - 0.18) * 7) * clamp((2.9 - k) * 0.67) * 0.58)
  layer(ctx, w, time, 9, clamp((k - 0.85) * 1.5) * clamp((10 - k) * 0.2) * 0.43)
  layer(ctx, w, time, 2.8, clamp((k - 4) * 0.3) * 0.34)
  for (const vessel of w.boats) {
    const p = w.screen(vessel.boat.position)
    if (p.x < -160 * k || p.x > w.w + 160 * k || p.y < -160 * k || p.y > w.h + 160 * k) continue
    wake(ctx, vessel, time)
  }
  ctx.restore()
}
