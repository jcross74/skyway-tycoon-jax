import { addRoadMesh } from './road-mesh.js'
import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { bayMarkings, eastBay } from './east-bay.js'
import { gatePlaza, hasGatePlaza } from './gate-plaza.js'

export function groundRoads(roads, wet) {
  // The modeled decks replace the survey's water-level lines. Keep the
  // approaches and ramps on both banks, including partial highway links.
  const visible = []
  for (const line of roads) {
    const [road, bridge, path] = line
    if (!bridge || road !== 'motorway') {
      visible.push(line)
      continue
    }
    const a = path[0],
      b = path.at(-1)
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2
    if (Math.hypot(x + 385, z - 394) <= 245 && wet(x, z)) continue
    // The Fuller Warren deck continues inland over Riverside Arts Market.
    // Stop its survey lines at the western abutment, not the waterline.
    if (path.every(([,z]) => z >= 835 && z <= 1260) &&
        Math.max(a[0],b[0]) > -1430 && Math.min(a[0],b[0]) < -445 &&
        path.some(([x,z]) => x > -1430 && x < -445 && wet(x,z))) {
      // The separate northern ramp diverges from the first span
      // (−1640,895) → (−1415,990) and stays outside the market.
      const [u,v] = a[0] < b[0] ? a : b
      const northRamp = v < 895 + (u+1640)*95/225 - 30
      const west = northRamp ? -1430 : -1640
      for (const [bank,side] of [[west,-1],[-445,1]]) {
        const part = []
        for (let i=0; i<path.length; i++) {
          const [u,v] = path[i]
          if (i) {
            const [p,q] = path[i-1]
            if ((u-bank)*(p-bank) < 0) part.push([bank,q+(v-q)*(bank-p)/(u-p)])
          }
          if ((u-bank)*side >= 0) part.push(path[i])
        }
        if (part.length >= 2) visible.push([road,bridge,part])
      }
    } else visible.push(line)
  }
  return visible
}

// Only the custom arrows, landscaped median and station plaza need paint.
// Each is drawn once in world coordinates, independent of the camera.
function decal(scene, name, x, z, y, width, depth, density, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width*density
  canvas.height = depth*density
  const ctx = canvas.getContext('2d')
  ctx.setTransform(density,0,0,density,canvas.width/2-density*x,canvas.height/2-density*z)
  paint(ctx)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const mesh = new Mesh(new PlaneGeometry(width,depth),
    new MeshLambertMaterial({map,transparent:true,depthWrite:false}))
  mesh.name = name
  mesh.receiveShadow = true
  mesh.rotation.x = -Math.PI/2
  mesh.position.set(x,y,z)
  scene.add(mesh)
  return mesh
}

export function streetDetail(scene, roads, widths) {
  const bay = eastBay(roads)
  const streets = addRoadMesh(scene, roads, widths, bay)
  if (bay) decal(scene, 'East Bay arrows and median', 1880, 345, .106, 840, 240, 3,
    ctx => paintMarkings(ctx,bayMarkings(bay)))
  let plaza
  return function update(w) {
    // At a metro-wide zoom even a whole street fits inside one pixel.
    // Use the filtered survey there to keep the distant grid from sparkling.
    streets.visible = w.scale * w.renderer.getPixelRatio() >= .11 || w.follow === 'river' || !!w.fanShot
    const open = hasGatePlaza(w.trackState)
    if (open && !plaza) plaza = decal(scene,'Gate 1 plaza',2040,273,.024,110,224,8,gatePlaza)
    if (plaza) plaza.visible = open
  }
}

export function paintMarkings(ctx, {divider, arrows, median}) {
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
