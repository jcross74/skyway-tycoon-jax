import { Color } from 'three'
import { laneCenter, railScale } from './guideways.js'
import { crossheadLimits } from './viaduct.js'
import { crossPoint } from './viaduct-supports.js'
import { onBayStreet } from './traffic.js'
import { fixedPassengers } from './commuter-sprites.js'
import { fanOutfits, fanRows } from './riders.js'

// A station or train changes its projected shape only when its heading changes.
// Rasterize each orientation once, then reuse the result for every animation frame.
const largeSprites = new Map(),
  smallSprites = new Map()

export function sprite(model, w, supporters) {
  const yaw = model.rotation.y
  const g = model.children[0].geometry
  const sx = model.scale?.x ?? 1, sy = model.scale?.y ?? 1, sz = model.scale?.z ?? 1
  const resolution = w.scale < 2 ? 3 : w.scale < 6 ? 8 : 19
  const small = g.boundingSphere.radius < 6
  const station = model.name.endsWith('station')
  const sprites = small ? smallSprites : largeSprites
  const step = small ? (w.scale < 1.5 ? 0.15 : 0.04) : w.scale < 2 ? 0.05 : 0.01
  const cabin = supporters?.geometry
  const passenger = cabin && fixedPassengers(w)
  const cheer = passenger ? Math.round(2 * (supporters.userData.cheer ?? 0)) / 2 : -1
  const foundation = station && model.children[1]?.geometry
  const id = [g.id, sx.toFixed(3), sy, cabin?.id, cheer, foundation?.id, Math.round(yaw / step), w.rotation.toFixed(2), w.pitch.toFixed(2), resolution].join(':')
  if (sprites.has(id)) {
    const item = sprites.get(id)
    sprites.delete(id)
    sprites.set(id, item)
    return item
  }
  const c = Math.cos(w.rotation - yaw),
    s = Math.sin(w.rotation - yaw)
  const sky = Math.cos(yaw),
    skz = Math.sin(yaw)
  const width = Math.ceil(
    Math.max(foundation ? 66 : 0, (g.boundingSphere.radius + Math.hypot(g.boundingSphere.center.x, g.boundingSphere.center.z)) * Math.max(sx, sy, sz) + 1) *
      2 *
      resolution,
  )
  const half = width / 2
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = width
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(width, width)
  const depth = new Float32Array(width * width).fill(-Infinity)
  let left = width,
    top = width,
    right = 0,
    bottom = 0
  const paint = new Color()
  const cy = g.boundingSphere.center.y * sy
  function project(position, i) {
    const x = position.getX(i) * sx,
      z = position.getZ(i) * sz,
      y = position.getY(i) * sy - cy
    const along = x * s + z * c
    return {
      x: half + (x * c - z * s) * resolution,
      y: half + (w.st * along - w.ct * y) * resolution,
      depth: w.ct * along + w.st * y,
    }
  }
  // The lightweight models use flat-colored triangles. A depth
  // buffer prevents pillars or stairs showing through the vaulted roofs.
  function rasterize(geometry) {
    const { position, normal, color } = geometry.attributes
    const index = geometry.index
    const count = Math.min(index?.count ?? position.count, geometry.drawRange.count)
    for (let j = 0; j < count; j += 3) {
      const i = index ? index.getX(j) : j
      const a = project(position, i),
        b = project(position, index ? index.getX(j+1) : i + 1),
        d = project(position, index ? index.getX(j+2) : i + 2)
      const ux = b.x - a.x,
        uy = b.y - a.y,
        vx = d.x - a.x,
        vy = d.y - a.y
      const area = ux * vy - uy * vx
      if (area >= -0.001) continue
      const nx = normal.getX(i),
        nz = normal.getZ(i),
        ny = normal.getY(i)
      const sunlight = -0.5 * (sky * nx + skz * nz) + 0.81 * ny + 0.32 * (sky * nz - skz * nx)
      const key = Math.max(0, sunlight)
      paint.fromBufferAttribute(color, i)
      // Match the skylight on shaded faces and the warm sun on the metalwork.
      paint.r *= 0.42 + 0.91 * key
      paint.g *= 0.55 + 0.65 * key
      paint.b *= 0.63 + 0.37 * key
      const rgb = paint.getHex()
      const minX = Math.floor(Math.min(a.x, b.x, d.x)),
        maxX = Math.ceil(Math.max(a.x, b.x, d.x))
      const minY = Math.floor(Math.min(a.y, b.y, d.y)),
        maxY = Math.ceil(Math.max(a.y, b.y, d.y))
      left = Math.min(left, minX)
      right = Math.max(right, maxX)
      top = Math.min(top, minY)
      bottom = Math.max(bottom, maxY)
      for (let y = minY; y < maxY; y++) {
        for (let x = minX; x < maxX; x++) {
          const dx = x + 0.5 - a.x,
            dy = y + 0.5 - a.y
          const u = (dx * vy - dy * vx) / area,
            v = (dy * ux - dx * uy) / area
          if (u < 0 || v < 0 || u + v > 1) continue
          const z = a.depth + u * (b.depth - a.depth) + v * (d.depth - a.depth)
          const p = y * width + x
          if (depth[p] > z) continue
          depth[p] = z
          image.data[4 * p] = rgb >> 16
          image.data[4 * p + 1] = (rgb >> 8) & 255
          image.data[4 * p + 2] = rgb & 255
          image.data[4 * p + 3] = 255
        }
      }
    }
  }
  rasterize(g)
  if (cabin) rasterize(cabin)
  // Composite the fans behind the mullions and roof, in front of the
  // benches. Each coach heading and chant pose shares one cached raster.
  if (passenger) {
    const pixels = new Uint32Array(image.data.buffer)
    for (const [row, outfits] of fanRows.entries()) {
      const z = (row ? -2.48 : 2.48) * sz
      const y = 2.35 * sy - cy
      for (const [i, outfit] of outfits.entries()) {
        const x = (i - 1.5) * 3.19 * sx
        const along = x * s + z * c
        const fan = passenger(fanOutfits[outfit], yaw - w.rotation + row * Math.PI, -1, cheer, resolution)
        if (!fan) continue
        const dx = Math.round(half + (x * c - z * s) * resolution + fan.x)
        const dy = Math.round(half + (w.st * along - w.ct * y) * resolution + fan.y)
        const offset = w.ct * along + w.st * y
        for (let j = 0; j < fan.height; j++) {
          for (let k = 0; k < fan.width; k++) {
            const from = j * fan.width + k, to = (j + dy) * width + dx + k
            const value = fan.z[from] + offset
            if (value <= depth[to]) continue
            depth[to] = value
            pixels[to] = fan.rgba[from]
          }
        }
      }
    }
  }
  if (foundation) rasterize(foundation)
  ctx.putImageData(image, 0, 0)
  // Keep only the occupied rectangle of the depth buffer at platform zoom.
  let mask = null
  if (w.scale >= 2 && (station || model.name === 'Skyway train') && right > left) {
    const stride = right - left,
      height = bottom - top
    const z = new Float32Array(stride * height)
    for (let y = 0; y < height; y++) {
      const start = (top + y) * width + left
      z.set(depth.subarray(start, start + stride), y * stride)
    }
    mask = { z, width: stride, height, x: left - half, y: top - half }
  }
  // Split out the near platform using each pixel's 3D position. The train
  // passes behind its roof, signs and passengers, even as it leaves the stop.
  let front = null
  if (station) {
    front = document.createElement('canvas')
    front.width = front.height = width
    for (let y = 0; y < width; y++) {
      const v = (y + 0.5 - half) / resolution
      for (let x = 0; x < width; x++) {
        const i = y * width + x
        if (depth[i] === -Infinity) continue
        const u = (x + 0.5 - half) / resolution
        const z = c * (w.ct * depth[i] + w.st * v) - s * u
        if (z * Math.sign(c) < laneCenter + 3.87 * railScale) image.data[4 * i + 3] = 0
      }
    }
    front.getContext('2d').putImageData(image, 0, 0)
  }
  const pixels = width * width * (front ? 2 : 1) + (mask?.z.length || 0)
  const result = { canvas, cy, resolution, front, mask, pixels }
  // Cap cache memory as well as count when touring multiple stops at full zoom.
  sprites.pixels = (sprites.pixels || 0) + result.pixels
  const budget = small ? 5e6 : 24e6
  while (sprites.size >= (small ? 560 : 80) || (sprites.pixels > budget && sprites.size)) {
    const key = sprites.keys().next().value
    sprites.pixels -= sprites.get(key).pixels
    sprites.delete(key)
  }
  sprites.set(id, result)
  return result
}

export function paintRail(ctx, w) {
  const k = w.scale
  if (w.railPlan?.deck !== w.deck) {
    const guide = new Path2D(), beams = new Path2D(), strips = new Path2D()
    const walkway = new Path2D(), tables = new Path2D(), joints = new Path2D()
    const buffers = new Path2D(), caps = new Path2D()
    function span(path, a, b, lateral = 0) {
      path.moveTo(a.x + lateral * a.nx, a.z + lateral * a.nz)
      path.lineTo(b.x + lateral * b.nx, b.z + lateral * b.nz)
    }
    function running(a, b, center) {
      span(beams, a, b, center)
      for (const side of [-1, 1]) span(strips, a, b, center + side * 2.1 * railScale)
    }
    const { alignment, berths = [] } = w.deck.userData
    for (const { start, end, terminal } of alignment.concat(berths)) {
      span(walkway, start, end)
      for (const center of [-laneCenter, laneCenter]) {
        span(guide, start, end, center)
        running(start, end, center)
        if (terminal) {
          const p = { ...end, x: end.x - 3 * railScale * end.nz, z: end.z + 3 * railScale * end.nx }
          const a = crossPoint(p, center - 3.1 * railScale), b = crossPoint(p, center + 3.1 * railScale)
          buffers.moveTo(a.x, a.z)
          buffers.lineTo(b.x, b.z)
        }
      }
    }
    for (const {path, table} of w.deck.userData.switches) {
      for (let i = 1; i < path.length; i++) {
        span(tables, table[i-1], table[i])
        running(path[i-1], path[i], 0)
      }
    }
    const joint = w.deck.instanceMatrix.array
    for (let i = 0; i < joint.length; i += 16) {
      const x = joint[i+12], z = joint[i+14]
      const dx = 1.52 * railScale * joint[i+8], dz = 1.52 * railScale * joint[i+10]
      joints.moveTo(x - dx, z - dz)
      joints.lineTo(x + dx, z + dz)
    }
    const piers = w.deck.getObjectByName('Skyway piers')
    piers.geometry.computeBoundingSphere()
    for (const p of w.deck.userData.supports) {
      const [lo, hi] = crossheadLimits(p)
      const a = crossPoint(p, lo)
      const b = crossPoint(p, hi)
      caps.moveTo(a.x, a.z)
      caps.lineTo(b.x, b.z)
    }
    w.railPlan = {deck: w.deck, guide, beams, strips, walkway, joints, tables, buffers, caps, piers}
  }
  const {guide, beams, strips, walkway, joints, tables, buffers, caps, piers} = w.railPlan
  const origin = w.screen({ x: 0, z: 0 })
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  function stroke(path, color, width, level, x = 0, y = 0) {
    ctx.save()
    ctx.translate(origin.x + x * k, origin.y + (y - w.ct * level) * k)
    ctx.transform(w.co * k, w.si * w.st * k, -w.si * k, w.co * w.st * k, 0, 0)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke(path)
    ctx.restore()
  }
  stroke(walkway, '#2941544d', 10.8, 0, 7.5, -8)
  const m = piers.instanceMatrix.array
  ctx.save()
  for (let i = 0; i < m.length; i += 16) {
    const { x, y } = w.screen({ x: m[i + 12], z: m[i + 14] })
    if (x < -6 * k || x > w.w + 6 * k || y < 0 || y > w.h + 24 * k) continue
    const size = Math.hypot(m[i+8],m[i+10])
    if (k > 1.3) {
      drawModel(ctx, w, {
        name: 'Skyway pier', rotation: {y: Math.atan2(m[i+8],m[i+10])},
        scale: {x:size,y:1,z:size}, children:[piers],
      }, {x,y}, k, false)
    } else {
      ctx.fillStyle = '#d1c7a9'
      ctx.fillRect(x - 2 * k * size, y - 18 * k * w.ct, 4 * k * size, 18 * k * w.ct)
    }
  }
  ctx.restore()
  ctx.lineCap = 'butt'
  stroke(caps, '#6a8081', 4.65, 15.57)
  stroke(caps, '#ad956e', 4.65, 16.82)
  stroke(caps, '#e7d6b9', 4.65, 18.2)
  ctx.lineCap = 'round'
  stroke(guide, '#596c76', 5.32 * railScale, 18.9)
  stroke(guide, '#b7b5a9', 7.5 * railScale, 19.9)
  stroke(guide, '#cfc7b3', 7.96 * railScale, 20.88)
  stroke(guide, '#637988', 7.96 * railScale, 21.9)
  stroke(guide, '#fff2d8', 7.96 * railScale, 22.53)
  stroke(guide, '#89959a', 6.74 * railScale, 22.55)
  stroke(walkway, '#e8e0cd', 3.04 * railScale, 22.46)
  if (k > 1.15) stroke(joints, '#939a91', 0.12 * railScale, 22.49)
  stroke(tables, '#768898', 18.2 * railScale, 22.56)
  stroke(strips, '#263848', 1.08 * railScale, 22.95)
  stroke(beams, '#203749', 1.06 * railScale, 22.83)
  stroke(beams, '#ebf6f2', 0.82 * railScale, 23.08)
  stroke(buffers, '#334d63', 1.4 * railScale, 23.8)
  stroke(buffers, '#e44d32', 0.92 * railScale, 25.64)
  w.foregrounds = []
  for (const station of w.stations.values()) {
    const pt = w.screen(station.position)
    drawModel(ctx, w, station, pt, k, true)
  }
  ctx.restore()
}

function drawModel(ctx, w, model, pt, scale, station, supporters) {
  const pad = (station ? 66 : 22) * scale
  if (pt.x < -pad || pt.x > w.w + pad || pt.y < -pad || pt.y > w.h + pad) return
  const item = sprite(model, w, supporters)
  const { canvas, cy, resolution, front } = item
  const size = (canvas.width / resolution) * scale
  ctx.shadowColor = station ? '#14335242' : '#0b213a9c'
  ctx.shadowOffsetY = (station ? 2.2 : 0.72) * scale
  ctx.shadowOffsetX = (station ? 2 : 0.27) * scale
  ctx.shadowBlur = Math.min(6, scale * 0.45)
  const x = pt.x - size / 2,
    y = pt.y - size / 2 - cy * w.ct * scale
  ctx.drawImage(canvas, x, y, size, size)
  const layer = item.mask && projectLayer(w, model.position, pt, item)
  if (station) w.foregrounds.push({ front, x, y, size, layer })
  return layer
}

// Work in sprite pixels, shared across all models at this zoom. Each raster's
// local depth is relative to its own center, so compare in camera coordinates.
function projectLayer(w, p, pt, { cy, resolution, mask }) {
  const along = w.si * (p.x - w.x) + w.co * (p.z - w.z)
  return {
    x: (pt.x * resolution) / w.scale + mask.x,
    y: (pt.y * resolution) / w.scale - cy * w.ct * resolution + mask.y,
    depth: along * w.ct + (p.y + cy) * w.st,
    mask,
  }
}

let scratch
function paintPassengers(ctx, w, layers) {
  const k = w.scale
  const passenger = fixedPassengers(w)
  if (!passenger) return
  const resolution = k < 6 ? 8 : 19
  for (const model of w.walkers) {
    if (!model.visible) continue
    const p = model.position,
      pt = w.screen(p, p.y)
    if (pt.x < -4 * k || pt.y < -4 * k || pt.x > w.w + 4 * k || pt.y > w.h + 6 * k) continue
    const { outfit, phase, motion } = model.userData
    const pose = passenger(outfit, model.rotation.y - w.rotation, phase, motion.cheer, resolution)
    if (!pose) continue
    const layer = projectLayer(w, p, pt, { cy: 0, resolution, mask: pose })
    const { width, height, z, rgba } = pose
    if (!scratch || width >= scratch.size || height >= scratch.size) {
      const size = Math.max(64, width + 1, height + 1)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      // This tiny surface is rewritten and immediately read for each
      // passenger. Keep it in CPU memory to avoid GPU synchronization.
      const context = canvas.getContext('2d', { willReadFrequently: true })
      const image = context.createImageData(size, size)
      scratch = { size, canvas, context, image, pixels: new Uint32Array(image.data.buffer) }
    }
    const { size, pixels, image, canvas, context } = scratch
    // Leave a clear edge for bilinear filtering when the next pose is smaller.
    for (let y = 0; y < height; y++) {
      pixels.set(rgba.subarray(y * width, (y + 1) * width), y * size)
      pixels[y * size + width] = 0
    }
    pixels.fill(0, height * size, height * size + width + 1)

    // Clip just the overlapping pixels, preserving openings under handrails
    // and between canopy supports. Other passengers also write depth.
    for (const other of layers) {
      const dx = Math.round(layer.x - other.x),
        dy = Math.round(layer.y - other.y)
      const mask = other.mask
      const left = Math.max(0, -dx),
        right = Math.min(width, mask.width - dx)
      const top = Math.max(0, -dy),
        bottom = Math.min(height, mask.height - dy)
      if (left >= right || top >= bottom) continue
      const offset = layer.depth - other.depth + 0.02
      for (let y = top; y < bottom; y++) {
        const row = (y + dy) * mask.width + dx
        for (let x = left; x < right; x++) {
          if (mask.z[row + x] > z[y * width + x] + offset) pixels[y * size + x] = 0
        }
      }
    }
    layers.push(layer)
    context.putImageData(image, 0, 0, 0, 0, width + 1, height + 1)
    const unit = k / resolution
    ctx.drawImage(canvas, 0, 0, width, height, layer.x * unit, layer.y * unit, width * unit, height * unit)
  }
}

// City view projects the actual coupled models at a minimum readable size.
export function paintCars(ctx, w, showStations) {
  ctx.save()
  const k = Math.max(0.93, w.scale)
  const layers =
    showStations && w.scale >= 2 && w.walkers?.length
      ? w.foregrounds.map((item) => item.layer).filter(Boolean)
      : null
  const depth = ({ model: {position: p} }) => p.x * w.si + p.z * w.co
  const fleet = w.trains.slice().sort((a,b) => depth(a) - depth(b))
  for (const { cars, model, supporters } of fleet) {
    if (!model.visible) continue
    const middle = w.screen(model.position, 23)
    const farFirst = Math.sin(w.rotation - model.rotation.y) > 0
    for (let i = 0; i < 2; i++) {
      const index = farFirst ? i : 1 - i
      const car = cars[index]
      const pt = w.screen(car.position, 23)
      pt.x = middle.x + ((pt.x - middle.x) * k) / w.scale
      pt.y = middle.y + ((pt.y - middle.y) * k) / w.scale
      const layer = drawModel(ctx, w, car, pt, k, false, supporters?.[index])
      if (layer && layers) layers.push(layer)
    }
  }
  ctx.shadowColor = 'transparent'
  if (showStations) {
    for (const { front, x, y, size } of w.foregrounds) ctx.drawImage(front, x, y, size, size)
    if (layers) paintPassengers(ctx, w, layers)
  }
  ctx.restore()
}

// The compatible map omits moving objects from the baked tiles. Reuse the
// same meshes as the GL renderer, including tilt, livery and roof details.
export function paintTraffic(ctx, w) {
  ctx.save()
  const k = w.scale
  function vehicle(model, p, y, margin) {
    const pt = w.screen(p, y)
    if (pt.x < -margin || pt.y < -margin || pt.x > w.w + margin || pt.y > w.h + margin) return
    const { canvas, cy, resolution } = sprite(model, w)
    const size = (canvas.width * k) / resolution
    ctx.drawImage(canvas, pt.x - size / 2, pt.y - size / 2 - cy * w.ct * k, size, size)
  }
  function drawCar(car) {
    car.model.rotation.y = car.yaw
    vehicle(car.model, car, car.y, 6 * k)
  }
  for (const car of w.cars) if (car.visible && car.road !== 'bridge') drawCar(car)
  // Restore the city silhouette above ground traffic. Deck traffic runs on
  // a different plane and must not be clipped by the bridge it drives on.
  ctx.globalCompositeOperation = 'destination-out'
  for (const args of w.occluders) ctx.drawImage(...args)
  ctx.globalCompositeOperation = 'source-over'
  if (w.bayVisible) {
    for (const car of w.cars) if (car.visible && car.x > 1689 && car.x < 2157 && onBayStreet(car)) drawCar(car)
  }
  for (const car of w.cars) if (car.visible && car.road === 'bridge') drawCar(car)
  for (const { boat } of w.boats) vehicle(boat, boat.position, boat.position.y, 55 * k)
  ctx.restore()
}
