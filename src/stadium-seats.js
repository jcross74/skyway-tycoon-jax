import { BufferGeometry, Color, Float32BufferAttribute, Points, ShaderMaterial } from 'three'
import { kickoff, finalWhistle } from './game.js'

// These coordinates and aisle centres are also used by the stadium model.
export function seatRing(offset) {
  return Array.from({ length: 40 }, (_, i) => {
    const angle = (i + 0.5) * Math.PI / 20
    const x = Math.cos(angle), z = Math.sin(angle)
    return [15 * Math.sign(x) + (22 + offset) * x, 45 * Math.sign(z) + (22 + offset) * z]
  })
}

export const aislesAt = i => i % 10 === 9 ? [0.16, 0.5, 0.84] : i % 2 ? [0.5] : []

// A visual attendance curve, independent of how many fans arrived by rail.
// The gates open 2½ hours before kickoff. Most supporters stay to the whistle.
export function occupancy(gameDay, minutes) {
  if (!gameDay || !Number.isFinite(minutes)) return 0
  const entry = (minutes - kickoff + 150) / 150
  const exit = Math.max(0, minutes - finalWhistle) / 60
  return 0.94 * Math.max(0, Math.min(1, entry, 1 - exit)) ** 1.2
}

const shirts = [0x07535c, 0x0a898a, 0x009b91, 0x143146, 0x102a34, 0xfce6bf, 0xfff8e1, 0x42c1b8, 0xecac38]
const heads = [0x6a3b2a, 0xbb734a, 0xf4bb80, 0xffd8a2, 0x183646]

// Seatmates arrive in small groups. Sort only once so the draw range can
// grow with the service clock without reseating anyone already in the bowl.
export function spectatorLayout() {
  let seed = 827
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pick = colors => colors[Math.floor(random() * colors.length)]
  const seats = []
  function row(x, y, z, dx, dz, aisles) {
    const length = Math.hypot(dx, dz)
    const count = Math.floor(length / 0.88)
    let group
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count
      if (aisles.some(a => Math.abs(a - u) * length < 1.14)) continue
      // The upper deck's concrete apron overlaps the last two lower rows.
      if (y < 28 && Math.abs(x + u * dx) > 75.9) continue
      if (!group || i % 3 === 0) group = random()
      seats.push({
        x: x + u * dx, y: y + 0.78 + random() * 0.15, z: z + u * dz,
        shirt: pick(shirts), head: pick(heads), arrival: group + random() * 0.035,
      })
    }
  }
  for (let r = 0; r < 20; r++) {
    const ring = seatRing(43 - (r + 0.5) * 2.15)
    ring.forEach(([x, z], i) => {
      const [a, b] = ring[(i + 1) % ring.length]
      row(x, 21 - r * 0.97, z, a - x, b - z, aislesAt(i))
    })
  }
  // The suite walls cut through the outermost row of the upper deck.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const length = 130 - i
      const aisles = [-48, -32, -16, 0, 16, 32, 48].map(z => 0.5 + z / length)
      row(sign * (81.3 + i * 1.6), 29.2 + i * 1.48, -length / 2, 0, length, aisles)
    }
  }
  return seats.sort((a, b) => a.arrival - b.arrival)
}

// One depth-tested point per supporter. The shirt, cap and raised hands
// share a single draw call, including when both end-zone boards are lit.
function stands(center, angle) {
  const geometry = new BufferGeometry()
  const seats = spectatorLayout()
  const tint = new Color()
  for (const part of ['position', 'shirt', 'head'])
    geometry.setAttribute(part, new Float32BufferAttribute(seats.length * 3, 3))
  const { position, shirt, head } = geometry.attributes
  seats.forEach((seat, i) => {
    position.setXYZ(i, seat.x, seat.y, seat.z)
    tint.setHex(seat.shirt).toArray(shirt.array, 3 * i)
    tint.setHex(seat.head).toArray(head.array, 3 * i)
  })
  const material = new ShaderMaterial({
    uniforms: { diameter: { value: 1 }, cheer: { value: 0 } },
    vertexShader: `
      attribute vec3 shirt, head;
      uniform float diameter, cheer;
      varying vec3 jersey, skin;
      varying float hands;
      void main() {
        jersey = shirt;
        skin = head;
        hands = smoothstep(0.0, 1.0, cheer * 1.4 + 0.2 * sin(position.x * 3.0 + position.z) - 0.2);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = diameter;
      }`,
    fragmentShader: `
      varying vec3 jersey, skin;
      varying float hands;
      void main() {
        vec2 p = vec2(abs(gl_PointCoord.x - 0.5), 1.0 - gl_PointCoord.y);
        float shoulder = 0.54 + 0.16 * hands;
        vec3 ink;
        if (length(p - vec2(0.0, shoulder + 0.084)) < 0.10) {
          ink = p.y > shoulder + 0.13 ? jersey * 0.65 : skin;
        } else if (p.x < 0.17 && p.y < shoulder && p.y > 0.14) {
          ink = jersey * (0.55 + p.y);
        } else if (abs(p.x - 0.18 - (p.y - shoulder) * 0.34) < 0.042 &&
                   p.y > shoulder - 0.08 && p.y < shoulder + 0.28 * hands) {
          ink = skin;
        } else discard;
        gl_FragColor = vec4(ink, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const crowd = new Points(geometry, material)
  crowd.name = 'EverBank supporters'
  crowd.position.set(center.x, 0, center.z)
  crowd.rotation.y = -angle
  return crowd
}

export function updateSeats(w, gameDay, cue, center, angle) {
  const fill = occupancy(gameDay, w.minutes)
  if (w.fallback) {
    if ((w.seatFill || 0) !== fill) w.dirty = true
    w.seatFill = fill
    return
  }
  const display = w.scene?.userData.scoreboards
  if (!display) return
  if (!fill || w.scale < 0.6) {
    if (display.crowd?.visible) {
      display.crowd.visible = false
      w.dirty = true
    }
    return
  }
  if (!display.crowd) {
    display.crowd = stands(center, angle)
    w.scene.add(display.crowd)
  }
  const { crowd } = display
  const { geometry, material } = crowd
  const count = Math.round(geometry.attributes.position.count * fill)
  const cheer = !w.reduce && cue
    ? Math.max(0, Math.min(1, cue.elapsed / 0.5, (cue.duration - cue.elapsed) / 0.65))
    : 0
  if (!crowd.visible || count !== geometry.drawRange.count || cheer !== material.uniforms.cheer.value) w.dirty = true
  crowd.visible = true
  geometry.setDrawRange(0, count)
  material.uniforms.diameter.value = 2.1 * w.scale * w.renderer.getPixelRatio()
  material.uniforms.cheer.value = cheer
}

// In compatibility mode the camera can pan and zoom, but its angle is fixed.
// Project once into the baked city tile's coordinate system. Hide the seats
// behind the near video board, its supports and the west sideline overhang.
function fixedStands(w, angle) {
  const sin = Math.sin(angle), cos = Math.cos(angle)
  const seats = spectatorLayout().filter(({ x, y, z }) => {
    if (y < 28) {
      const west = (-76 - x) / sin
      if (Math.abs(z + cos * west) < 66 && y + west * w.st / w.ct < 29.2) return false
    }
    const south = (112 - z) / cos
    const at = Math.abs(x + sin * south)
    const height = y + south * w.st / w.ct
    return at > 56 || height > 52 || (height < 27 && Math.abs(at - 16 * Math.round(at / 16)) > 1.8)
  }).map(({ x, y, z, shirt, head }) => ({
    x: cos * x - sin * z,
    y: (sin * x + cos * z) * w.st - y * w.ct,
    shirt: '#' + shirt.toString(16).padStart(6, '0'),
    head: '#' + head.toString(16).padStart(6, '0'),
  }))
  const tile = document.createElement('canvas')
  tile.width = 1500
  tile.height = 850
  const paint = tile.getContext('2d')
  paint.setTransform(5, 0, 0, 5, 750, 525)
  let count = 0
  return fill => {
    const next = Math.round(seats.length * fill)
    if (next < count) {
      paint.clearRect(-150, -105, 300, 170)
      count = 0
    }
    for (; count < next; count++) {
      const s = seats[count]
      paint.fillStyle = s.shirt
      paint.fillRect(s.x - 0.36, s.y - 0.11, 0.72, 0.76)
      paint.fillStyle = s.head
      paint.fillRect(s.x - 0.19, s.y - 0.46, 0.38, 0.37)
    }
    return tile
  }
}

export function paintSeats(ctx, w, center, angle) {
  if (!w.seatFill || w.scale < 0.6) return
  const { x, y } = w.screen(center)
  const k = w.scale
  if (x < -150 * k || x > w.w + 150 * k || y < -65 * k || y > w.h + 105 * k) return
  const draw = w.fixedStands ??= fixedStands(w, w.rotation + angle)
  ctx.drawImage(draw(w.seatFill), x - 150 * k, y - 105 * k, 300 * k, 170 * k)
}
