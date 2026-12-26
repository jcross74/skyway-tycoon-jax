import { terrainBounds, waterAt } from './mapExtent.js'
import * as T from 'three'
import { streetDetail, groundRoads as filterRoads } from './streets.js'
import { roadWidths as roads } from './road-widths.js'
import { appendRoof, hipRoof, wallElevation } from './city-roofs.js'
import { cityMaterials, splitDistricts } from './city-facades.js'
import { addLandmarks, palmCrown } from './landmarks.js'
import { addBridges } from './bridges.js'
import { connections, pathFor } from './game.js'
import { bayParcel, memorial } from './bay-parcels.js'

const { minX, minZ, maxX, maxZ } = terrainBounds
const width = maxX - minX,
  depth = maxZ - minZ,
  // The tree exclusion mask can be coarser than the shared water survey.
  cell = 12,
  cols = width / cell,
  rows = depth / cell
const paint = new T.Color()
const vector = new T.Object3D()
const lambert = new T.MeshLambertMaterial({ flatShading: true })
const rnd =
  (seed = 7) =>
  () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const pick = (array, random) => array[Math.floor(random() * array.length)]
function mapCanvas(res, height = Math.round((res * depth) / width)) {
  const canvas = document.createElement('canvas')
  canvas.width = res
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.scale(res / width, height / depth)
  ctx.translate(-minX, -minZ)
  ctx.lineCap = ctx.lineJoin = 'round'
  return ctx
}
function line(ctx, points, closed = false) {
  ctx.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i])
  if (closed) ctx.closePath()
}

function terrain(scene, geo, res) {
  const random = rnd(),
    ctx = mapCanvas(res),
    mask = mapCanvas(cols, rows)
  ctx.fillStyle = '#a3ce96'
  ctx.fillRect(minX, minZ, width, depth)
  // A second, low-resolution index supports fast terrain queries while drawing a route.
  // Store one bit per cell, and read strips rather than keeping
  // three full RGBA copies of the expanded metro area in memory.
  function pixels() {
    const bits = new Uint8Array(Math.ceil((cols * rows) / 8))
    for (let z = 0; z < rows; z += 192) {
      const data = mask.getImageData(0, z, cols, Math.min(192, rows - z)).data
      for (let i = 3, cellIndex = z * cols; i < data.length; i += 4, cellIndex++) {
        if (data[i] > 128) bits[cellIndex >> 3] |= 1 << (cellIndex & 7)
      }
    }
    return (x, z) => {
      if (x < minX || x >= maxX || z < minZ || z >= maxZ) return false
      const index = Math.floor((z - minZ) / cell) * cols + Math.floor((x - minX) / cell)
      return !!(bits[index >> 3] & (1 << (index & 7)))
    }
  }
  const poly = (c, polygon) => {
    c.beginPath()
    for (const r of polygon) line(c, r, true)
  }
  for (const polygon of geo.parks) {
    poly(ctx, polygon)
    ctx.fillStyle = pick(['#78bd77', '#96cc7b', '#a8d67b', '#82c587'], random)
    ctx.fill('evenodd')
    poly(mask, polygon)
    mask.fill('evenodd')
  }
  const park = pixels()
  mask.clearRect(minX, minZ, width, depth)
  for (const polygon of geo.sand) {
    poly(ctx, polygon)
    ctx.fillStyle = '#ffe3a4'
    ctx.fill('evenodd')
    poly(mask, polygon)
    mask.fill('evenodd')
  }
  for (const polygon of geo.water) {
    poly(ctx, polygon)
    ctx.save()
    ctx.fillStyle = '#35abd6'
    ctx.fill('evenodd')
    ctx.clip('evenodd')
    for (const [width, color] of [
      [185, '#3eb9dc'],
      [105, '#50c9dd'],
      [54, '#70d9e0'],
      [25, '#9fe6e1'],
      [10, '#fff3d2'],
    ]) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    }
    ctx.restore()
  }
  const wet = waterAt(geo.water)
  for (const polygon of geo.airfield) {
    poly(ctx, polygon)
    ctx.fillStyle = '#bfc2be'
    ctx.fill('evenodd')
    poly(mask, polygon)
    mask.fill('evenodd')
  }
  for (const type of ['taxiway', 'runway']) {
    ctx.beginPath()
    mask.beginPath()
    for (const [kind, points] of geo.runways) {
      if (kind !== type) continue
      line(ctx, points)
      line(mask, points)
    }
    const runway = type === 'runway'
    ctx.lineCap = runway ? 'butt' : 'round'
    ctx.lineWidth = runway ? 46 : 21
    mask.lineWidth = ctx.lineWidth + (runway ? 160 : 48)
    mask.stroke()
    ctx.strokeStyle = runway ? '#657282' : '#939da1'
    ctx.stroke()
    if (runway) ctx.setLineDash([32, 24])
    ctx.strokeStyle = runway ? '#faf9eb' : '#efd893'
    ctx.lineWidth = runway ? 4 : 2
    ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.lineCap = 'round'
  const groundRoads = filterRoads(geo.roads, wet)
  const ordered = Object.keys(roads).map((c) => [c, groundRoads.filter(([r]) => c === r)])
  for (const [key, lines] of ordered) {
    ctx.beginPath()
    mask.beginPath()
    for (const [, , l] of lines) {
      line(ctx, l)
      line(mask, l)
    }
    mask.lineWidth = roads[key] + 12
    mask.stroke()
    // Only a distant hint of the grid belongs in the low-resolution terrain.
    // Inset this stroke so its filtered edges never bleed past the curbs.
    const major = ['motorway', 'trunk'].includes(key)
    ctx.lineWidth = roads[key] - (major ? 2 : 0)
    ctx.strokeStyle = key === 'rail' ? '#727d82' : major ? '#6f8993' : '#8fa4a7'
    ctx.stroke()
  }
  for (const [, points] of geo.buildings) {
    // The survey includes both moored hulls at Navy Pier as buildings.
    // Painting their foundations would turn the berth into dry land.
    const [x,z] = points[0]
    if (x > 865 && x < 930 && z > 155 && z < 302 && wet(x,z)) continue
    mask.beginPath()
    line(mask, points, true)
    mask.lineWidth = 8
    mask.fill()
    mask.stroke()
    ctx.beginPath()
    line(ctx, points, true)
    ctx.fillStyle = ctx.strokeStyle = '#ebd9b6'
    ctx.lineWidth = 9
    ctx.stroke()
    ctx.fill()
  }
  const busy = pixels()
  mask.canvas.width = 1
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const plane = new T.Mesh(new T.PlaneGeometry(width, depth), new T.MeshLambertMaterial({ map: tex }))
  plane.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2)
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  scene.add(plane)
  return { wet, park, busy, plane, groundRoads }
}

// Partitions keep the renderer from processing the entire metro area at street level.
function instances(scene, geometry, records, material = lambert, treeKind) {
  const grid = new Map()
  for (const rec of records) {
    const [x, , z] = rec
    const k = Math.floor(x / 1400) + ':' + Math.floor(z / 1400)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(rec)
  }
  for (const block of grid.values()) {
    const obj = new T.InstancedMesh(geometry, material, block.length)
    block.forEach(([x, y, z, sx, sy, sz, color, yaw = 0, building], i) => {
      vector.position.set(x, y, z)
      vector.scale.set(sx, sy, sz)
      vector.rotation.y = yaw
      vector.updateMatrix()
      obj.setMatrixAt(i, vector.matrix)
      obj.setColorAt(i, paint.setHex(color))
      if (building) (building.roofs ??= []).push({ obj, i, y })
    })
    obj.castShadow = obj.receiveShadow = true
    if (treeKind) {
      obj.userData.treeKind = treeKind
      ;(scene.userData.treeBatches ??= []).push(obj)
    }
    scene.add(obj)
  }
}

function plantCanopies(scene, leafy, palms) {
  // A cool underside and yellow-green tips give the oaks depth without extra faces.
  const oak = new T.IcosahedronGeometry(1, 0)
  const color = []
  for (let i = 0; i < oak.attributes.position.count; i++) {
    const t = 0.5 + oak.attributes.position.getY(i) * 0.5
    color.push(0.18 + t * 0.99, 0.53 + t * 0.56, 1 - t * 0.4)
  }
  oak.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  const leaves = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  instances(scene, oak, leafy, leaves, 'oak')

  const crown = new T.BufferGeometry()
  const pos = []
  color.length = 0
  palmCrown(0, (a, b, c, tint) => {
    pos.push(...a, ...b, ...c)
    paint.setHex(tint)
    for (let i = 0; i < 3; i++) color.push(paint.r, paint.g, paint.b)
  })
  crown.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  crown.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  crown.computeVertexNormals()
  const fronds = leaves.clone()
  fronds.side = T.DoubleSide
  instances(scene, crown, palms, fronds, 'palm')
}

// Test a footprint against a rectangle oriented along a track or platform.
// Each indexed wall contributes four vertices, the first of which is a footprint corner.
// Reuse that buffer instead of retaining a second copy of the city polygons.
function intersects(building, cx, cz, ux, uz, halfLength, halfWidth) {
  if (building.radius) {
    const dx = building.x - cx,
      dz = building.z - cz
    const along = Math.max(0, Math.abs(dx * ux + dz * uz) - halfLength)
    const across = Math.max(0, Math.abs(dz * ux - dx * uz) - halfWidth)
    return along ** 2 + across ** 2 <= building.radius ** 2
  }
  const { geometry, first, corners } = building
  const vertices = geometry.attributes.position.array
  let px,
    pz,
    inside = false
  for (let i = 0; i <= corners; i++) {
    const j = (first + (i % corners) * 4) * 3
    const dx = vertices[j] - cx,
      dz = vertices[j + 2] - cz
    const x = dx * ux + dz * uz,
      z = dz * ux - dx * uz
    if (i) {
      // Edge and rectangle overlap on the two box axes and the edge normal.
      if (
        Math.min(x, px) <= halfLength &&
        Math.max(x, px) >= -halfLength &&
        Math.min(z, pz) <= halfWidth &&
        Math.max(z, pz) >= -halfWidth &&
        Math.abs(x * pz - z * px) <= halfLength * Math.abs(z - pz) + halfWidth * Math.abs(x - px)
      )
        return true
      // Also catch the entire platform lying inside one large building.
      if (z > 0 !== pz > 0 && x - (z * (px - x)) / (pz - z) > 0) inside = !inside
    }
    px = x
    pz = z
  }
  return inside
}

function setCleared(building, hidden) {
  const { geometry, first, last, eaves, roofs } = building
  if (geometry) {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    const { position, uv } = geometry.attributes
    // Negative V preserves each individual roof slope during a cutaway.
    for (let i = first; i < last; i++) position.setY(i, hidden ? -1 : wallElevation(uv.getY(i), eaves))
    position.addUpdateRange(first * 3, (last - first) * 3)
    position.needsUpdate = true
  }
  if (roofs)
    for (const { obj, i, y } of roofs) {
      if (!obj.boundingSphere) obj.computeBoundingSphere()
      const offset = i * 16 + 13 // Instance matrix Y translation.
      obj.instanceMatrix.array[offset] = hidden ? -35 : y
      obj.instanceMatrix.addUpdateRange(offset, 1)
      obj.instanceMatrix.needsUpdate = true
    }
}

function clearanceIndex() {
  const grid = new Map()
  let cleared = new Set()
  const cell = (n) => Math.floor(n / 128)
  const stride = Math.ceil(width / 128) + 1
  function cells(left, top, right, bottom, visit) {
    for (let z = cell(top); z <= cell(bottom); z++)
      for (let x = cell(left); x <= cell(right); x++) visit(z * stride + x)
  }
  function register(record, ring) {
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity
    for (const [x, z] of ring) {
      left = Math.min(left, x)
      top = Math.min(top, z)
      right = Math.max(right, x)
      bottom = Math.max(bottom, z)
    }
    cells(left, top, right, bottom, (key) => {
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(record)
    })
  }
  function clearTracks(s, view) {
    const next = new Set()
    function check(a, b, station, surveyed) {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz)
      if (!length) return
      const ux = dx / length,
        uz = dz / length
      const cx = station ? a.x : (a.x + b.x) / 2,
        cz = station ? a.z : (a.z + b.z) / 2
      const half = station ? 50 : length / 2 + 3,
        width = station ? 23 : 5.5
      const rx = Math.abs(ux) * half + Math.abs(uz) * width,
        rz = Math.abs(uz) * half + Math.abs(ux) * width
      cells(cx - rx, cz - rz, cx + rx, cz + rz, (key) => {
        const records = grid.get(key)
        if (!records) return
        for (const record of records) {
          // Only the starting network and old saves cleared real estate.
          // New construction may prune trees, never erase buildings.
          if (surveyed && record.geometry) continue
          if (!next.has(record) && intersects(record, cx, cz, ux, uz, half, width)) next.add(record)
        }
      })
    }
    // Match the orientation of the 98 m station model, including tunnel stops.
    for (const stop of s.stops) {
      const first = connections(s, stop.id)[0]
      if (!first) continue
      const path = pathFor(s, first)
      check(stop, first.a === stop.id ? path[1] : path.at(-2), true, first.alignment)
    }
    for (const edge of s.edges) {
      if (edge.type === 'tunnel') continue
      const path = pathFor(s, edge)
      for (let i = 1; i < path.length; i++) check(path[i - 1], path[i], false, edge.alignment)
    }
    // Remove foreground obstructions only for the current sightline.
    // Restore the scenery when the player moves away.
    function clearView(x, z, height, width) {
      const { si, co, ct, st } = view
      cells(x - 350, z - 350, x + 350, z + 350, (key) => {
        for (const item of grid.get(key) ?? []) {
          if (next.has(item)) continue
          const top = item.height ?? 3 * item.radius
          const half = ((top - height) * ct) / (2 * st)
          if (half > 0 && intersects(item, x + si * half, z + co * half, si, co, half, width)) next.add(item)
        }
      })
    }
    if (view?.vehicle) {
      const { x, z, y } = view.vehicle
      clearView(x, z, y, view.width)
    }
    const station = view?.station
    if (station) {
      const c = Math.cos(station.rotation.y),
        r = Math.sin(station.rotation.y)
      const side = view.co * c + view.si * r > 0 ? 1 : -1
      function sightline(localX, localZ, height, width) {
        const x = station.position.x + side * (localX * c + localZ * r)
        const z = station.position.z + side * (localZ * c - localX * r)
        clearView(x, z, height, width)
      }
      for (const x of [-21, -10, 0, 10, 21]) sightline(x, 7, 24, 8)
      for (const [x, y] of [
        [-15, 19],
        [-7, 12],
        [1, 1],
      ])
        sightline(x, 14, y, 6)
    }
    const changed = cleared.size !== next.size || [...cleared].some((record) => !next.has(record))
    for (const record of cleared) if (!next.has(record)) setCleared(record, false)
    for (const record of next) if (!cleared.has(record)) setCleared(record, true)
    cleared = next
    return changed
  }
  return { register, clearTracks }
}

export function cityBlocks(scene, geo, excluded, boxes, facade) {
  const random = rnd(17)
  const frontages = (scene.userData.blocks = [])
  const blocks = new Map()
  const { register, clearTracks } = clearanceIndex()
  for (const [h, ring] of geo.buildings) {
    let x = 0,
      z = 0,
      winding = 0,
      max = 0,
      angle = 0
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = ring[i],
        [c, d] = ring[(i + 1) % ring.length]
      x += a
      z += b
      winding += a * d - b * c
      const dist = (a - c) ** 2 + (b - d) ** 2
      if (dist > max) {
        max = dist
        angle = -Math.atan2(b - d, a - c)
      }
    }
    x /= ring.length
    z /= ring.length
    if (excluded(x, z)) continue
    const key = Math.floor(x / 1100) + ':' + Math.floor(z / 1100)
    if (!blocks.has(key))
      blocks.set(key, { pos: [], col: [], uv: [], indices: [], geometry: new T.BufferGeometry() })
    const { pos, col, uv, indices, geometry } = blocks.get(key)
    const first = pos.length / 3
    const urban = Math.max(
      0,
      1 -
        Math.min(
          Math.hypot(x, z + 280) / 1160,
          Math.hypot(x - 40, z - 845) / 620,
          Math.hypot(x + 1160, z - 320) / 540,
        ),
    )
    const big = max > 1150
    // Keep the random sequence stable for buildings outside the survey.
    const parcel = bayParcel(x, z, ring)
    const generatedHeight =
      h > 5
        ? h * 1.38
        : Math.round((big ? 16 : 11) + random() * (big ? 22 : 11) + urban * (big ? 62 : 40) * random())
    const height = parcel?.height ?? generatedHeight
    const paintColor = pick(
      [0xe6d8c0, 0xc7b295, 0xd4d3cd, 0xf4f2e9, 0xe8e4d9, 0xb46f56, 0xe4b294, 0xaac1bd],
      random,
    )
    const wall = parcel?.wall ?? paintColor
    const roof = pick(
      big || height > 25
        ? [0xbab7ac, 0xd3d6d4, 0xded5c6, 0x899fa4, 0xf3f0e9, 0xb79e86]
        : [0xad6a47, 0xca734b, 0x706967, 0x8d6758, 0x66878a, 0x526271, 0x7e8487, 0xb6b3ae],
      random,
    )
    const hip = !parcel && !big && urban < 0.45 && h <= 5 && hipRoof(ring, height)
    const eaves = hip ? height - hip.rise : height
    const floors = parcel?.floors ?? Math.max(1, Math.round(eaves / 6.2))
    const ribbon = height > 32 && (roof === 0x899fa4 || roof === 0xf3f0e9 || roof === 0xd3d6d4)
    function add(p, y, u, v) {
      pos.push(p[0], y, p[1])
      col.push(Math.round(paint.r * 255), Math.round(paint.g * 255), Math.round(paint.b * 255))
      uv.push(u, v)
    }
    paint.setHex(wall)
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i],
        b = ring[(i + 1) % ring.length],
        width = Math.hypot(a[0] - b[0], a[1] - b[1]),
        bays = parcel === memorial ? 0 : Math.round(width / 5.5) * (ribbon ? -1 : 1)
      const v = pos.length / 3
      // Reject the insides on the GPU. Keep each footprint's corner
      // sequence intact for the sightline and track clearance queries.
      if (winding > 0) indices.push(v, v + 2, v + 1, v + 2, v + 3, v + 1)
      else indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
      add(a, 0, 0, 0)
      add(b, 0, bays, 0)
      add(a, eaves, 0, floors)
      add(b, eaves, bays, floors)
    }
    paint.setHex(roof)
    appendRoof(ring, hip, eaves, pos.length / 3, indices, add)
    const record = { geometry, first, last: pos.length / 3, corners: ring.length, height, eaves }
    frontages.push({ x, z, ring, eaves, height, floors, ribbon, wall, roof, record })
    register(record, ring)
    if (big && height < 130 && ring.length < 11) {
      const w = Math.min(17, Math.sqrt(max) * 0.37)
      boxes.push([x, height + 1.65, z, w, 3.5, w * 0.7, 0xfff5d3, angle, record])
      if (w > 12) boxes.push([x, height + 3.8, z, w * 0.56, 1, w * 0.4, 0x5f8b92, angle, record])
      if (height > 38 && ring.length <= 6) {
        // Projecting trim on the taller flat-roofed blocks, batched with the rooftop equipment.
        for (let i = 0; i < ring.length; i++) {
          const [x0, z0] = ring[i],
            [x1, z1] = ring[(i + 1) % ring.length]
          const span = Math.hypot(x1 - x0, z1 - z0)
          if (!span) continue
          boxes.push([
            (x0 + x1) / 2,
            height,
            (z0 + z1) / 2,
            span + 1,
            1.55,
            1.65,
            0xffeac1,
            -Math.atan2(z1 - z0, x1 - x0),
            record,
          ])
        }
      }
    }
  }
  for (const { pos, col, uv, indices, geometry: g } of blocks.values()) {
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Uint8BufferAttribute(col, 3, true))
    g.setIndex(indices)
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.computeVertexNormals()
    const obj = new T.Mesh(g, facade)
    obj.receiveShadow = obj.castShadow = true
    scene.add(obj)
  }
  return { register, clearTracks }
}

export function makeCity(scene, geo, low) {
  const { wet, park, busy, plane, groundRoads } = terrain(scene, geo, low ? 4800 : 8000)
  // Handbuilt landmarks share district meshes. Clip the foreground in
  // Follow car so an entire hotel or campus can't hide the street.
  const materials = cityMaterials(scene, () => scene.userData.refreshCity?.())
  const firstSite = scene.children.length
  const exclusions = addLandmarks(scene, splitDistricts, geo.buildings)
  const sightline = new T.Plane()
  const glazed = new Set()
  for (const site of scene.children.slice(firstSite)) {
    if (site.geometry?.hasAttribute('glazing') && !glazed.has(site.material)) {
      materials.landmark(site.material)
      glazed.add(site.material)
    }
    if (site.material) site.material.clippingPlanes = [sightline]
  }
  const excluded = (x, z) => exclusions.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r)
  const boxes = [],
    leafy = [],
    palms = [],
    trunks = [],
    random = rnd(72)
  const { register, clearTracks } = cityBlocks(scene, geo, excluded, boxes, materials.facade)
  const colors = [0x318c61, 0x71b451, 0x9cbd3d, 0x299566, 0xaccc4f, 0x54a257, 0x79b344]
  function tree(x, z, street = false) {
    if (wet(x, z) || busy(x, z) || excluded(x, z)) return
    // Leave the museum apron and accessible gangway open.
    if (x > 865 && x < 956 && z > 46 && z < 166) {
      const dx = x - 898, dz = z - 226
      const u = .969 * dx + .247 * dz, v = .969 * dz - .247 * dx
      if (u > -45 && u < 4 && v > -168 && v < -74) return
    }
    const r = 7.5 + random() * 8.7
    // Keep trunk and crown together when a player builds or removes a line.
    const tree = { x, z, radius: r }
    register(tree, [
      [x - r, z - r],
      [x + r, z + r],
    ])
    const shape = random(),
      tint = pick(colors, random),
      yaw = random() * Math.PI
    if (street && shape < 0.46 && (Math.hypot(x, z) < 1900 || x > 23800)) {
      const h = 7.5 + r * 0.9
      const span = h * 0.55
      palms.push([x, h, z, span, span, span, 0xffffff, yaw, tree])
      trunks.push([x, h / 2, z, 1.1, h, 1.1, 0x9e6741, yaw, tree])
    } else {
      leafy.push([x, r * 1.24, z, r, r * (0.85 + shape * 0.45), r, tint, yaw, tree])
      trunks.push([x, 5, z, 2.3, 10, 2.3, 0x83533d, 0, tree])
    }
  }
  for (let i = 0; i < (low ? 106000 : 172000); i++) {
    const central = i % 3 !== 0
    const x = central ? random() * 14400 - 7200 : random() * width + minX,
      z = central ? random() * 14400 - 7200 : random() * depth + minZ
    if (park(x, z) || random() < 0.29) tree(x, z)
  }
  for (const [key, bridge, l] of geo.roads) {
    if (bridge || key === 'rail') continue
    for (let i = 1; i < l.length; i++) {
      const [x, z] = l[i - 1],
        a = l[i][0] - x,
        b = l[i][1] - z,
        len = Math.hypot(a, b)
      const interval = Math.hypot(x, z) > 7000 ? 72 : key === 'minor' ? 24 : 34
      for (let k = random() * interval; k < len; k += interval) {
        const px = x + (a * k) / len,
          pz = z + (b * k) / len
        const side = random() > 0.5 ? 1 : -1
        if (random() < (low ? 0.38 : 0.81)) {
          const u = side * (roads[key] / 2 + 11 + random() * 6)
          tree(px + (u * b) / len, pz - (u * a) / len, true)
        }
      }
    }
  }
  const box = new T.BoxGeometry()
  instances(scene, box, boxes)
  instances(scene, box, trunks, lambert, 'trunk')
  plantCanopies(scene, leafy, palms)
  const bridges = addBridges(scene, geo)
  return {
    surface: plane,
    sightline,
    isWater: ({ x, z }) => wet(x, z),
    bridges,
    clearTracks,
    streets: streetDetail(scene, groundRoads, roads),
  }
}
