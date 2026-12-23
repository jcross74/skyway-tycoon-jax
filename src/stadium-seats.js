import {
  BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector4,
} from 'three'
import { kickoff, finalWhistle } from './game.js'
import { fanJerseys } from './riders.js'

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

const portraits = '/commuters/stands.webp'

// Seatmates arrive in small groups. Sort only once so the draw range can
// grow with the service clock without reseating anyone already in the bowl.
export function spectatorLayout() {
  let seed = 827
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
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
        column: Math.floor(random() * fanJerseys.length), arrival: group + random() * 0.035,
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

// All views use the same cutouts of the rigged fans. The atlas has one
// column per jersey and three rows from resting to cheering.
function stands(w, center, angle) {
  const geometry = new BufferGeometry()
  const seats = spectatorLayout()
  geometry.setAttribute('position', new Float32BufferAttribute(seats.length * 3, 3))
  geometry.setAttribute('column', new Float32BufferAttribute(seats.length, 1))
  const { position, column } = geometry.attributes
  seats.forEach((seat, i) => {
    position.setXYZ(i, seat.x, seat.y, seat.z)
    column.setX(i, seat.column)
  })
  const atlas = new TextureLoader().load(portraits, () => { w.dirty = true })
  atlas.colorSpace = SRGBColorSpace
  atlas.flipY = false
  atlas.premultiplyAlpha = true
  const material = new ShaderMaterial({
    uniforms: { diameter: { value: 1 }, cheer: { value: 0 }, atlas: { value: atlas } },
    vertexShader: `
      attribute float column;
      uniform float diameter, cheer;
      varying vec2 cell;
      varying float mip;
      void main() {
        float hands = smoothstep(0.0, 1.0, cheer * 1.4 + 0.2 * sin(position.x * 3.0 + position.z) - 0.2);
        cell = vec2(column, floor(2.0 * hands + 0.5));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = diameter / gl_Position.w;
        // Stop at 8 x 10 texels per fan. Smaller mip levels blend
        // neighbouring jerseys and erase the cutout at map scale.
        mip = clamp(log2(160.0 / gl_PointSize), 0.0, 4.0);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 cell;
      varying float mip;
      void main() {
        // Fit 128 x 160 portraits inside the square point.
        vec2 uv = vec2(1.25 * gl_PointCoord.x - 0.125, gl_PointCoord.y);
        vec4 fan = textureLod(atlas, (cell + uv) / vec2(${fanJerseys.length}.0, 3.0), mip);
        if (uv.x < 0.0 || uv.x > 1.0 || fan.a < 0.35) discard;
        gl_FragColor = vec4(fan.rgb / fan.a, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  const crowd = new Points(geometry, material)
  // The scoreboard cutaway has its own zoom, and HD may downsample
  // the viewport. Keep the point 2.1 m tall in the active camera.
  const viewport = new Vector4()
  crowd.onBeforeRender = (renderer, scene, camera) => {
    const height = renderer.getCurrentViewport(viewport).w
    material.uniforms.diameter.value = 2.1 * camera.projectionMatrix.elements[5] * height / 2
  }
  crowd.name = 'EverBank supporters'
  crowd.position.set(center.x, 0, center.z)
  crowd.rotation.y = -angle
  return crowd
}

export function updateSeats(w, gameDay, cue, center, angle) {
  const fill = occupancy(gameDay, w.minutes)
  const cheer = fill && !w.reduce && cue
    ? Math.max(0, Math.min(1, cue.elapsed / 0.5, (cue.duration - cue.elapsed) / 0.65))
    : 0
  if (w.fallback) {
    const row = Math.round(cheer * 2)
    if ((w.seatFill || 0) !== fill || (w.seatRow || 0) !== row) w.dirty = true
    w.seatFill = fill
    w.seatRow = row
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
    display.crowd = stands(w, center, angle)
    w.scene.add(display.crowd)
  }
  const { crowd } = display
  const { geometry, material } = crowd
  const count = Math.round(geometry.attributes.position.count * fill)
  // An unloaded or missing sheet leaves the seating visible and avoids
  // submitting points with an incomplete texture on every paused frame.
  const ready = !!material.uniforms.atlas.value.image
  if (crowd.visible !== ready || count !== geometry.drawRange.count || cheer !== material.uniforms.cheer.value) w.dirty = true
  crowd.visible = ready
  geometry.setDrawRange(0, count)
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
  }).map(({ x, y, z, column }) => ({
    x: Math.round(5 * (cos * x - sin * z)) + 750 - 4,
    y: Math.round(5 * ((sin * x + cos * z) * w.st - y * w.ct)) + 525 - 5,
    column,
  }))
  const tile = document.createElement('canvas')
  tile.width = 1500
  tile.height = 850
  const paint = tile.getContext('2d')
  // Resample once for the 5 px/m city tile. Between arrivals only the
  // new seats need painting, even when the camera pans or zooms.
  const sheet = document.createElement('canvas')
  sheet.width = fanJerseys.length * 8
  sheet.height = 30
  const image = new Image()
  let ready = false, count = 0, row = 0
  image.onload = () => {
    const ctx = sheet.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, sheet.width, sheet.height)
    ready = w.dirty = true
  }
  image.src = portraits
  return (fill, pose) => {
    if (!ready) return null
    const next = Math.round(seats.length * fill)
    if (next < count || row !== pose) {
      paint.clearRect(0, 0, tile.width, tile.height)
      count = 0
      row = pose
    }
    for (; count < next; count++) {
      const s = seats[count]
      paint.drawImage(sheet, s.column * 8, row * 10, 8, 10, s.x, s.y, 8, 10)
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
  const tile = draw(w.seatFill, w.seatRow)
  if (tile) ctx.drawImage(tile, x - 150 * k, y - 105 * k, 300 * k, 170 * k)
}
