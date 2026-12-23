import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { bayMarkings, eastBay } from './east-bay.js'
import { gatePlaza, hasGatePlaza } from './gate-plaza.js'

// Redraw just the roads around the station at sidewalk scale. Sampling a citywide
// texture up close would otherwise blur all the lane markings and curbs.
export function streetDetail(scene, roads, widths) {
  let extent, hadPlaza
  let ctx, surface
  const bay = eastBay(roads)
  const markings = bay && bayMarkings(bay)
  const groups = Object.keys(widths).map((key) => [
    key,
    roads
      .filter(([type]) => type === key)
      .map(([, bridge, points]) => {
        let x0 = Infinity,
          z0 = Infinity,
          x1 = -Infinity,
          z1 = -Infinity
        for (const [x, z] of points) {
          x0 = Math.min(x0, x)
          z0 = Math.min(z0, z)
          x1 = Math.max(x1, x)
          z1 = Math.max(z1, z)
        }
        return { points, bridge, x0, z0, x1, z1 }
      }),
  ])
  function create(res) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = res
    ctx = canvas.getContext('2d')
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = res === 1024 ? 1 : 4
    surface = new Mesh(
      new PlaneGeometry(),
      new MeshLambertMaterial({ map, transparent: true, depthWrite: false }),
    )
    surface.receiveShadow = true
    surface.rotation.x = -Math.PI / 2
    surface.position.set(Infinity, 0.08, Infinity)
    scene.add(surface)
  }
  return function update({ x, z, scale, low, streetPlan, trackState }) {
    // The city texture alone loses the road beneath cars at close range.
    // Keep a quarter-size tile for close-ups in low graphics mode.
    const planning = streetPlan && scale >= 0.16 && scale < 1.38
    if (!planning && scale < (low ? 3 : 1.38)) {
      if (surface) surface.visible = false
      return
    }
    const res = low ? 1024 : 2048
    if (surface && ctx.canvas.width !== res) {
      scene.remove(surface)
      surface.material.map.dispose()
      surface.material.dispose()
      surface.geometry.dispose()
      surface = null
      extent = undefined
    }
    if (!surface) create(res)
    surface.visible = true
    let next = scale > 24 ? 159 : scale > 6 ? 422 : 1120
    if (planning) {
      // Keep the road markings crisp under the entire proposal. The map
      // center can be under the briefing card, far from the route itself.
      const xs = streetPlan.map(p => p.x), zs = streetPlan.map(p => p.z)
      x = (Math.min(...xs) + Math.max(...xs)) / 2
      z = (Math.min(...zs) + Math.max(...zs)) / 2
      const radius = Math.max(...streetPlan.map(p => Math.hypot(p.x - x, p.z - z)))
      next = Math.max(1800, Math.ceil(radius / 100) * 320)
    }
    const plaza = hasGatePlaza(trackState)
    if (extent === next && hadPlaza === plaza && Math.hypot(surface.position.x - x, surface.position.z - z) < extent * 0.13) return
    hadPlaza = plaza
    extent = next
    surface.scale.set(extent, extent, 1)
    surface.position.set(x, 0.08, z)
    const f = res / extent
    ctx.setTransform(f, 0, 0, f, res / 2 - f * x, res / 2 - f * z)
    const r = extent * 0.5
    ctx.clearRect(x - r - 1, z - r - 1, extent + 2, extent + 2)
    if (plaza && Math.abs(x - 2040) < r + 50 && Math.abs(z - 273) < r + 115) gatePlaza(ctx)
    ctx.lineCap = ctx.lineJoin = 'round'
    // Restrict crossings to junctions of three or more local street ends.
    // Reuse the visible tile's survey points instead of indexing the whole metro.
    const corners = new Map()
    function approach([x, z], [u, v], width) {
      const key = x + ',' + z
      if (!corners.has(key)) corners.set(key, [])
      corners.get(key).push({ x, z, dx: u - x, dz: v - z, width })
    }
    let bayPavement
    const visible = groups.map(([key, lines]) => {
      const path = new Path2D()
      const local = ['minor', 'tertiary', 'secondary', 'primary'].includes(key)
      for (const line of lines) {
        if (line.x1 < x - r - 25 || line.x0 > x + r + 25 || line.z1 < z - r - 25 || line.z0 > z + r + 25)
          continue
        const { points } = line
        const road = bay?.lines.has(points) ? (bayPavement ??= new Path2D()) : path
        road.moveTo(...points[0])
        for (let i = 1; i < points.length; i++) road.lineTo(...points[i])
        if (local && road !== bayPavement && !line.bridge && points.length > 1) {
          approach(points[0], points[1], widths[key])
          approach(points.at(-1), points.at(-2), widths[key])
        }
      }
      return [key, path]
    })
    function stroke(path, color, width, dash = []) {
      ctx.setLineDash(dash)
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke(path)
    }
    if (bayPavement) visible.push(['primary', bayPavement])
    for (const [key, path] of visible) stroke(path, '#efd7b1', widths[key] + 9)
    if (scale > 6) {
      ctx.lineCap = 'butt'
      for (const [key, path] of visible) stroke(path, '#d3b799', widths[key] + 8.9, [0.18, 3.3])
      ctx.lineCap = 'round'
    }
    for (const [key, path] of visible) stroke(path, '#fff3d6', widths[key] + 1.45)
    for (const [key, path] of visible) {
      const major = key === 'trunk' || key === 'motorway'
      const width = widths[key]
      if (key === 'rail') {
        stroke(path, '#727d82', width)
        stroke(path, '#bbb7a8', width + 2, [1.3, 2.5])
        continue
      }
      stroke(path, major ? '#6f8993' : '#8fa4a7', width)
      if (path === bayPavement) continue
      stroke(path, major ? '#ffcf68' : '#fff4d6', major ? 0.85 : 0.54, major ? [8, 5] : [4, 4])
    }
    const crossings = new Path2D()
    for (const junction of corners.values()) {
      if (junction.length < 3) continue
      const offset = Math.max(...junction.map((road) => road.width)) / 2 + 2.5
      for (const { x, z, dx, dz, width } of junction) {
        const span = Math.hypot(dx, dz)
        if (span < 2 * offset + 8) continue
        const half = width / 2 - 0.6
        crossings.moveTo(x + (offset * dx + half * dz) / span, z + (offset * dz - half * dx) / span)
        crossings.lineTo(x + (offset * dx - half * dz) / span, z + (offset * dz + half * dx) / span)
      }
    }
    ctx.lineCap = 'butt'
    stroke(crossings, '#fff4d6', 2.65, [0.86, 0.79])
    if (bayPavement) paintMarkings(ctx, markings)
    const fade = ctx.createRadialGradient(x, z, r * 0.69, x, z, r)
    fade.addColorStop(0, '#fff')
    fade.addColorStop(1, '#fff0')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(x - r, z - r, extent, extent)
    ctx.globalCompositeOperation = 'source-over'
    surface.material.map.needsUpdate = true
  }
}

function paintMarkings(ctx, {divider, arrows, median}) {
  ctx.save()
  ctx.lineCap = 'butt'
  ctx.setLineDash([5, 5])
  ctx.lineWidth = 0.48
  ctx.fillStyle = ctx.strokeStyle = '#fff4d6'
  ctx.stroke(divider)
  ctx.fill(arrows)
  ctx.setLineDash([])
  ctx.fillStyle = '#87ab73'
  ctx.fill(median)
  ctx.strokeStyle = '#ffc864'
  ctx.lineWidth = 1.35
  ctx.stroke(median)
  ctx.strokeStyle = '#fae0b6'
  ctx.lineWidth = 0.65
  ctx.stroke(median)
  ctx.restore()
}

// The fixed-angle map bakes the Shipyards roof into its tiles. Cut away
// just the foreground over the boulevard while riding, keeping the same
// road coordinates, lane markings and projection as moving traffic.
export function bayCutaway(roads, width) {
  const bay = eastBay(roads)
  if (!bay) return
  const markings = bayMarkings(bay)
  const pavement = new Path2D()
  for (const line of [bay.east, bay.west]) {
    pavement.moveTo(...line[0])
    for (const p of line.slice(1)) pavement.lineTo(...p)
  }
  return (ctx, w) => {
    if (w.follow !== 'train' || w.scale < 2 || w.x < 1540 || w.x > 2310 || w.z < 185 || w.z > 518) return
    const k = w.scale, origin = w.screen({x: 0,z: 0})
    ctx.save()
    ctx.translate(origin.x, origin.y)
    ctx.transform(w.co * k, w.si * w.st * k, -w.si * k, w.co * w.st * k, 0, 0)
    ctx.beginPath()
    ctx.rect(1689, 230, 468, 292)
    ctx.clip()
    ctx.lineJoin = 'round'
    for (const [size, color] of [[width+27,'#b2d496'],[width+9,'#efd7b1'],[width+1.5,'#fff3d6'],[width,'#8fa4a7']]) {
      ctx.lineWidth = size
      ctx.strokeStyle = color
      ctx.stroke(pavement)
    }
    paintMarkings(ctx, markings)
    ctx.restore()
    return true
  }
}
