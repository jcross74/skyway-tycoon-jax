import { pitch, rotation } from './mapTiles.js'
import { roadWidths } from './road-widths.js'
import { eastBay, bayMarkings } from './east-bay.js'
import { groundRoads, paintMarkings } from './streets.js'

const co = Math.cos(rotation), si = Math.sin(rotation), st = Math.sin(pitch)

// Index projected metres once. A drive across the city should only visit
// nearby streets, without rebuilding the survey each time the map moves.
function indexStreets(roads) {
  const grid = new Map()
  const cell = 320
  function cells(left, top, right, bottom, visit) {
    for (let y = Math.floor(top / cell); y <= bottom / cell; y++)
      for (let x = Math.floor(left / cell); x <= right / cell; x++) visit(y * 1024 + x)
  }
  for (const line of roads) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
    for (const [x, z] of line[2]) {
      const u = co*x - si*z, v = (si*x + co*z)*st
      left = Math.min(left, u)
      right = Math.max(right, u)
      top = Math.min(top, v)
      bottom = Math.max(bottom, v)
    }
    cells(left, top, right, bottom, key => {
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(line)
    })
  }
  return (left, top, right, bottom) => {
    const visible = new Set()
    cells(left - 28, top - 28, right + 28, bottom + 28, key => {
      for (const line of grid.get(key) || []) visible.add(line)
    })
    return visible
  }
}

// Offset both lane separators along the bend, joining consecutive segment
// normals at the same vertex so the dashes stay continuous around ramps.
function separators(path, points, offsets) {
  for (const distance of offsets) {
    let dx, dz
    for (let i = 0; i < points.length; i++) {
      const [x, z] = points[i], next = points[i+1]
      const length = next && Math.hypot(next[0] - x, next[1] - z)
      const u = length ? (next[0] - x) / length : dx
      const v = length ? (next[1] - z) / length : dz
      if (u === undefined) continue
      if (dx === undefined) path.moveTo(x - v*distance, z + u*distance)
      else {
        const d = distance / Math.max(.5, 1 + dx*u + dz*v)
        path.lineTo(x - (dz+v)*d, z + (dx+u)*d)
      }
      dx = u
      dz = v
    }
  }
}

function streets(ctx, lines, density, bay) {
  const paths = {}, lanes = new Path2D(), shoulder = new Path2D(), crossings = new Path2D()
  const corners = new Map()
  function approach([x,z], [u,v], width) {
    const key = x + ',' + z
    if (!corners.has(key)) corners.set(key, [])
    corners.get(key).push({ x, z, dx:u-x, dz:v-z, width })
  }
  let boulevard
  for (const [type, bridge, points] of lines) {
    if (points.length < 2) continue
    const onBay = bay?.lines.has(points)
    const road = onBay ? (boulevard ??= new Path2D()) : (paths[type] ??= new Path2D())
    road.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) road.lineTo(...points[i])
    const width = roadWidths[type]
    if (type === 'motorway' || type === 'trunk') {
      if (density >= .35) {
        const offset = (width - 2) / (type === 'motorway' ? 6 : 4)
        separators(lanes, points, [-offset, offset])
        if (type === 'motorway') separators(shoulder, points, [.62 - width/2])
      }
    } else if (density >= .85 && !bridge && !onBay && type !== 'rail') {
      for (let i = 1; i < points.length; i++) {
        approach(points[i-1], points[i], width)
        approach(points[i], points[i-1], width)
      }
    }
  }
  const visible = Object.keys(roadWidths).filter(key => paths[key]).map(key => [key, paths[key]])
  if (boulevard) visible.push(['primary', boulevard])
  function stroke(path, color, width, dash = []) {
    ctx.setLineDash(dash)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  ctx.lineJoin = ctx.lineCap = 'round'
  const pavedWidth = key => roadWidths[key] + (key === 'trunk' || key === 'motorway' ? 3.6 : 9)
  for (const [key, path] of visible) stroke(path, '#efd7b1', pavedWidth(key))
  if (density > 6) {
    ctx.lineCap = 'butt'
    for (const [key, path] of visible) stroke(path, '#d3b799', pavedWidth(key), [.18, 3.3])
    ctx.lineCap = 'round'
  }
  if (density >= .35)
    for (const [key, path] of visible) stroke(path, '#fff3d6', roadWidths[key] + 1.45)
  for (const [key, path] of visible) {
    const major = key === 'trunk' || key === 'motorway'
    const width = roadWidths[key]
    if (key === 'rail') {
      stroke(path, '#727d82', width)
      if (density >= .35) stroke(path, '#bbb7a8', width + 2, [1.3, 2.5])
      continue
    }
    stroke(path, major ? '#6f8993' : '#8fa4a7', width)
    if (key === 'trunk') stroke(path, '#ffcf68', .8)
    if (density >= .5 && !major && path !== boulevard) stroke(path, '#fff4d6', .48, [4,4])
  }
  ctx.lineCap = 'butt'
  if (density >= .35) {
    stroke(lanes, '#fff4d6', .55, [6.5,11.5])
    stroke(shoulder, '#ffc95c', .34)
  }
  for (const junction of corners.values()) {
    if (junction.length < 3) continue
    const offset = Math.max(...junction.map(road => road.width))/2 + 2.5
    for (const { x, z, dx, dz, width } of junction) {
      const span = Math.hypot(dx, dz)
      if (span < 2*offset + 8) continue
      const half = width/2 - .6
      crossings.moveTo(x + (offset*dx + half*dz)/span, z + (offset*dz - half*dx)/span)
      crossings.lineTo(x + (offset*dx - half*dz)/span, z + (offset*dz + half*dx)/span)
    }
  }
  if (corners.size) stroke(crossings, '#fff4d6', 2.65, [.86,.79])
  if (boulevard) paintMarkings(ctx, bayMarkings(bay))
}

function raster(ctx, {left, top, density}, lines, bay) {
  ctx.save()
  ctx.setTransform(co*density, si*st*density, -si*density, co*st*density, -left*density, -top*density)
  streets(ctx, lines, density, bay)
  ctx.restore()
}

// The wide view can contain thousands of round joins. Finish the raster on
// the worker, and transfer its bitmap without copying the city's cover tiles.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const canvas = new OffscreenCanvas(1, 1)
  const ctx = canvas.getContext('2d', { willReadFrequently:true })
  self.onmessage = ({data}) => {
    const {frame, lines, bay} = data
    if (canvas.width !== frame.width) canvas.width = frame.width
    if (canvas.height !== frame.height) canvas.height = frame.height
    raster(ctx, frame, lines, bay)
    const image = canvas.transferToImageBitmap()
    self.postMessage(image, [image])
  }
}

export function fixedStreets(roads, wet, createWorker) {
  const lines = groundRoads(roads, wet)
  const nearby = indexStreets(lines)
  const bay = eastBay(lines)
  const canvas = document.createElement('canvas')
  // Keep cover masks on the CPU to avoid uploading multi-megapixel PNGs
  // as textures every time the renderer moves to a different district.
  const ctx = canvas.getContext('2d', { willReadFrequently:true })
  let worker, pending, cache, lastZoom, settle
  try {
    if (createWorker) worker = createWorker()
  } catch {
    // Some embedded browsers support canvas but block module workers.
  }
  if (worker) {
    worker.onmessage = ({data}) => {
      if (pending.world.occluders.length) finish(pending.frame, data)
      else data.close()
      pending.world.dirty = true
      pending = null
    }
    worker.onerror = () => {
      worker.terminate()
      worker = null
      if (pending) pending.world.dirty = true
      pending = null
    }
  }

  function finish(frame, image, visible) {
    const {left, top, scale, density, covers, width, height} = frame
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    } else ctx.clearRect(0, 0, width, height)
    ctx.save()
    // Never paint across an unloaded tile. Cover images and moving traffic
    // share the same CSS pixel coordinates, rounded at physical pixel edges.
    ctx.setTransform(density/scale, 0, 0, density/scale, (frame.x-left)*density, (frame.y-top)*density)
    ctx.beginPath()
    for (const [,u,v,a,b] of covers) ctx.rect(u,v,a,b)
    ctx.clip()
    if (image) {
      ctx.save()
      ctx.resetTransform()
      ctx.drawImage(image, 0, 0)
      ctx.restore()
      image.close()
    } else raster(ctx, frame, visible, bay)
    ctx.globalCompositeOperation = 'destination-out'
    for (const args of covers) ctx.drawImage(...args)
    ctx.restore()
    cache = frame
  }

  return function paint(w, origin) {
    const {occluders, dpr, scale, low} = w
    if (!occluders.length) {
      // Release references to decoded neighbourhood masks at metro zoom.
      cache = null
      return
    }
    const k = scale*dpr
    // Reuse the current image through small wheel/pinch steps. At rest,
    // request a final draw at the exact physical pixel scale.
    if (lastZoom && lastZoom !== k) {
      clearTimeout(settle)
      settle = setTimeout(() => {
        settle = null
        w.dirty = true
      }, 90)
    }
    lastZoom = k
    const x = -origin.x/scale, y = -origin.y/scale
    const width = w.ctx.canvas.width, height = w.ctx.canvas.height
    const right = x + width/k, bottom = y + height/k
    // Start the next render before a pan consumes all of the margin. Only
    // one job can be in flight: always use the latest camera on completion.
    const margin = low ? .08 : .14
    const dx = worker ? .45*margin*width/k : 0, dy = worker ? .45*margin*height/k : 0
    if (!pending && (!cache || cache.left > x-dx || cache.top > y-dy || cache.right < right+dx ||
        cache.bottom < bottom+dy || Math.abs(k / cache.k - 1) > (settle ? .13 : .001) ||
        cache.low !== low || cache.covers.length !== occluders.length ||
        occluders.some(([img], i) => img !== cache.covers[i][0]))) {
      const span = 1 + 2*margin
      const limit = low ? 1600000 : 5500000
      const density = k * Math.min(1, Math.sqrt(limit / (width * height)) / span)
      const left = x - margin * width/k, top = y - margin * height/k
      const cw = Math.ceil(width * span * density/k), ch = Math.ceil(height * span * density/k)
      const frame = {left, top, right:left+cw/density, bottom:top+ch/density, width:cw, height:ch, density}
      const visible = nearby(left, top, frame.right, frame.bottom)
      const next = {...frame, x, y, k, scale, low, covers:occluders.map(tile => tile.slice())}
      if (worker) {
        pending = {world:w, frame:next}
        worker.postMessage({frame, lines:visible, bay})
      } else finish(next, null, visible)
    }
    if (!cache || cache.left > x || cache.top > y || cache.right < right || cache.bottom < bottom) return
    const zoom = k / cache.density
    w.ctx.drawImage(canvas, Math.round((cache.left-x)*k), Math.round((cache.top-y)*k), canvas.width*zoom, canvas.height*zoom)
  }
}
