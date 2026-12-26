import {
  Box3,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Frustum,
  Group,
  Matrix4,
  Mesh,
  Uint8BufferAttribute,
  Vector3,
} from 'three'
import { roadSurvey } from './road-cost.js'
import { updateGlass } from './hd-glazing.js'
import { plaza } from './hd-plaza.js'
import { churchwell, memorial, edgeMatches, onBayStreet, bayParcel } from './bay-parcels.js'
import {
  shops,
  tenants,
  cinco,
  lofts,
  civic,
  shopMaterial,
  brick,
  stone,
  metal,
  lamp,
  sign,
  pane,
  canvas,
  valance,
} from './hd-shopfronts.js'

const cream = 0xeee3c9,
  bronze = 0xaf8955,
  iron = 0x242d30,
  shadow = 0x483c35
const sides = [-1, 1]
const paints = new Map()
function rgb(tint) {
  if (!paints.has(tint))
    paints.set(
      tint,
      new Color(tint).toArray().map((x) => Math.round(x * 255)),
    )
  return paints.get(tint)
}

// Meter-space facade coordinates. Walking left to right along a storefront,
// u follows its surveyed wall and d points out toward the sidewalk.
function batch(compact = false) {
  const windows = [],
    pos = [],
    color = [],
    shop = [],
    index = []
  let x, z, dx, dz
  function orient(a, b, length) {
    x = a[0]
    z = a[1]
    dx = (b[0] - x) / length
    dz = (b[1] - z) / length
  }
  function quad(a, b, c, d, tint, kind = 0, id = 0, width = 1, height = 1) {
    const base = pos.length / 3
    const [r, g, blue] = rgb(tint)
    for (const [u, y, depth] of [a, b, c, d]) {
      pos.push(x + u * dx - depth * dz, y, z + u * dz + depth * dx)
      color.push(r, g, blue)
    }
    shop.push(0, 0, kind, id, width, 0, kind, id, width, height, kind, id, 0, height, kind, id)
    index.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  function panel(a, b, lo, hi, d, tint, kind = 0, id = 0) {
    if (!compact && kind === pane && id !== 8) {
      const u = (a + b) / 2
      windows.push({
        x: x + u * dx - 0.92 * dz,
        y: hi - 0.27,
        z: z + u * dz + 0.92 * dx,
        offset: index.length,
      })
    }
    const tile = kind === brick || kind === stone
    quad([a, lo, d], [b, lo, d], [b, hi, d], [a, hi, d], tint, kind, id, tile ? b - a : 1, tile ? hi - lo : 1)
  }
  // Only the exposed faces of the reveal need geometry. Bands omit both
  // ends when they run all the way between two adjoining pilasters.
  function trim(a, b, lo, hi, back, d, tint, kind = 0, band = false) {
    panel(a, b, lo, hi, d, tint, kind)
    // Keep the cap on projecting ledges. From the elevated map camera
    // the underside and tiny end faces are hidden or less than a pixel.
    if (compact && (d - back < 0.2 || b - a < 0.18)) return
    quad([a, hi, d], [b, hi, d], [b, hi, back], [a, hi, back], tint)
    if (compact) return
    quad([a, lo, back], [b, lo, back], [b, lo, d], [a, lo, d], tint)
    if (band) return
    quad([a, lo, back], [a, lo, d], [a, hi, d], [a, hi, back], tint)
    quad([b, lo, d], [b, lo, back], [b, hi, back], [b, hi, d], tint)
  }
  function finish() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(pos, 3))
    g.setAttribute('shop', new Float32BufferAttribute(shop, 4))
    g.setAttribute('color', new Uint8BufferAttribute(color, 3, true))
    g.setIndex(index)
    g.computeVertexNormals()
    g.userData.windows = windows
    return g
  }
  return { orient, quad, panel, trim, finish, compact, count: () => index.length }
}

// Signed distance to the edge of the pavement in front of a bay. A shop
// needs an actual parallel street. Keep the corners clear of side streets.
function setback(survey, x, z, dx, dz) {
  let clearance = Infinity,
    front = false
  for (const { a, b, rail, width } of survey(x, z)?.roads ?? []) {
    const ux = b[0] - a[0],
      uz = b[1] - a[1],
      len2 = ux * ux + uz * uz
    if (!len2) continue
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / len2))
    const vx = a[0] + t * ux - x,
      vz = a[1] + t * uz - z
    const d = Math.hypot(vx, vz)
    clearance = Math.min(clearance, d - width / 2)
    if (
      !rail &&
      width <= 18 &&
      d < 29 &&
      vz * dx - vx * dz > d * 0.76 &&
      (ux * dx + uz * dz) ** 2 > len2 * 0.64
    )
      front = true
  }
  return front ? clearance : -1
}

function canopy({ quad }, a, b, high, reach, color, striped) {
  const low = high - 0.56,
    w = Math.round((b - a) / 0.58)
  quad([a, low, reach], [b, low, reach], [b, high, 0.28], [a, high, 0.28], color, canvas, striped, w)
  quad([a, high, 0.28], [b, high, 0.28], [b, low, reach], [a, low, reach], color, canvas, striped, w)
  quad(
    [a, low - 0.24, reach],
    [b, low - 0.24, reach],
    [b, low, reach],
    [a, low, reach],
    color,
    valance,
    striped,
    w,
  )
  quad([a, low - 0.24, 0.26], [a, low - 0.24, reach], [a, low, reach], [a, high, 0.26], color)
  quad([b, low - 0.24, reach], [b, low - 0.24, 0.26], [b, high, 0.26], [b, low, reach], color)
  // Brass piping and a dark underside to the valance. The two strips
  // keep the front edge visible against a deep shop window at street level.
  quad(
    [a, low - 0.237, reach - 0.064],
    [b, low - 0.237, reach - 0.064],
    [b, low - 0.237, reach],
    [a, low - 0.237, reach],
    shadow,
  )
  quad(
    [a, low - 0.236, reach + 0.01],
    [b, low - 0.236, reach + 0.01],
    [b, low - 0.212, reach + 0.01],
    [a, low - 0.212, reach + 0.01],
    bronze,
    metal,
  )
}

function retail(draw, width, count, h, seed, clearance, leases) {
  const { trim, panel } = draw
  const bay = width / count
  const face = leases ? churchwell.wall : seed % 3 ? 0xb78168 : 0xd9c9ae
  const lip = Math.min(5.25, h - 0.18),
    high = lip - 1.09
  // Join recessed shops to the back of the existing sidewalk. These
  // pavers stay clear of the public walking lane and its street furniture.
  if (clearance > 4.45) {
    const depth = clearance - 4.1
    draw.quad(
      [0, 0.049, depth],
      [width, 0.049, depth],
      [width, 0.049, 0],
      [0, 0.049, 0],
      0xb5aa98,
      stone,
      0,
      width,
      depth,
    )
  }
  panel(0, width, 0.02, h, 0.04, face, leases || seed % 3 ? brick : stone)
  trim(0, width, lip, lip + 0.17, 0.02, 0.5, cream, 0, true)
  trim(0, width, lip - 0.13, lip, 0.05, 0.41, shadow, 0, true)
  trim(0, width, 0.02, 0.35, 0.03, 0.33, 0x5d5143, 0, true)
  const units = Math.max(1, Math.round(count / 3))
  for (let n = 0; n < units; n++) {
    const first = Math.round((n * count) / units),
      end = Math.round(((n + 1) * count) / units)
    const sequence = (seed + n * 5) % 16
    const id = leases ? leases[n] : sequence < shops.length ? sequence : sequence - 8
    const [, paint, cloth, interior] = tenants[id]
    const left = first * bay + 0.16,
      right = end * bay - 0.16,
      center = (left + right) / 2
    const size = Math.min((right - left) / 2 - 0.12, 3.73)
    trim(left, right, high, lip - 0.13, 0.06, 0.37, paint, 0, true)
    panel(left, right, high, high + 0.056, 0.38, bronze, metal)
    panel(center - size, center + size, high + 0.06, lip - 0.18, 0.403, 0xffffff, sign, id)
    for (let j = first; j < end; j++) {
      const x = (j + 0.5) * bay,
        a = j * bay + 0.36,
        b = (j + 1) * bay - 0.36
      const door = j === first + 1
      const sill = door ? 0.19 : 0.61,
        transom = Math.min(2.89, high - 0.48)
      // Recess the entrance behind the display glazing and inset a brass
      // threshold. The first frame is dark to keep the lit interior deep.
      const depth = door ? 0.102 : 0.204
      trim(a, b, 0.08, high, 0.045, 0.082, iron, 0, true)
      panel(a + 0.11, b - 0.11, sill, high - 0.08, depth, 0xffffff, pane, interior)
      trim(a, b, sill - 0.16, sill, depth - 0.02, 0.31, bronze, metal, true)
      trim(a, b, transom, transom + 0.105, depth - 0.02, 0.297, iron, 0, true)
      trim(x - 0.053, x + 0.053, sill, transom, depth - 0.02, 0.273, iron)
      if (door) {
        const half = Math.min(1.13, (b - a) * 0.38)
        for (const s of sides) {
          const rail = x + s * half,
            handle = x + s * 0.15
          trim(rail - 0.067, rail + 0.067, sill, transom, 0.09, 0.252, iron)
          trim(handle - 0.028, handle + 0.028, 1.01, 1.77, 0.263, 0.346, bronze, metal)
        }
        trim(x - half, x + half, 0.056, 0.145, 0.19, 0.64, 0xbbb2a3)
        trim(a, b, high - 0.2, high - 0.03, 0.08, 0.78, iron)
        panel(a + 0.2, b - 0.2, high - 0.17, high - 0.11, 0.795, 0xffe8bf, lamp)
        panel(x - half, x + half, 0.19, 0.42, 0.145, bronze, metal)
        panel(x - half, x + half, 0.42, 0.45, 0.146, iron)
      } else {
        trim(a, b, 0.17, sill - 0.15, 0.08, 0.26, paint, 0, true)
        if (leases ? id === cinco : (seed + n) % 5 !== 4)
          canopy(
            draw,
            a - 0.03,
            b + 0.03,
            high - 0.036,
            Math.min(1.92, clearance - 0.43),
            cloth,
            id % 3 ? 1 : 0,
          )
      }
    }
  }
  for (let i = 0; i <= count; i++) {
    const x = Math.max(0.37, Math.min(width - 0.37, i * bay))
    trim(x - 0.35, x + 0.35, 0.21, high, 0.055, 0.43, cream, stone)
    trim(x - 0.38, x + 0.38, 0.12, 0.68, 0.08, 0.49, 0xb2a38b)
    trim(x - 0.38, x + 0.38, high - 0.24, high, 0.08, 0.52, cream)
    if (i % 2) {
      trim(x - 0.131, x + 0.131, 2.17, 2.91, 0.42, 0.595, iron)
      panel(x - 0.085, x + 0.085, 2.24, 2.83, 0.606, cream, lamp)
      trim(x - 0.16, x + 0.16, 2.91, 2.973, 0.44, 0.627, bronze, metal)
    }
  }
}

// 501 East Bay. Broad poured-concrete bands and rooftop planters replace
// the random retail row. The former headquarters no longer hosts JSO.
function civicWall({ panel, trim }, width, h, main) {
  const base = 0xb9ae9a
  panel(0, width, 0.04, h, 0.04, base, stone)
  for (const y of [0.1, 4.03, 8.28, h - .46]) {
    trim(0, width, y, y + .46, .03, .52, 0xd4c9b4, 0, true)
    panel(0, width, y + .46, y + .57, .06, 0x52483f)
  }
  const panels = Math.ceil(width / 5.4)
  for (let i = 1; i < panels; i++) {
    const u = width * i / panels
    panel(u - .04, u + .04, .18, h, .063, 0x62584f)
    if (i % 2 === 0) {
      trim(u - 2.7, u + 2.7, h, h + .56, -1.9, .07, 0xb2a893)
      trim(u - 2.53, u + 2.53, h + .56, h + .99, -1.68, -.22, 0x486134)
    }
  }
  if (!main) return
  const mid = width * .5
  trim(mid - 9, mid + 9, .1, 4.08, 0, .22, 0x383630)
  for (let i = -4; i <= 4; i++) {
    const u = mid + 1.92 * i
    panel(u - .89, u + .89, .18, 3.73, .26, 0x405057, pane, 8)
    if (Math.abs(i) < 2) trim(u - .036, u + .036, .21, 3.68, .26, .35, iron)
  }
  trim(mid - 9.58, mid + 9.58, 3.73, 4.75, .1, 1.67, 0xc3b59f)
  panel(mid - 4, mid + 4, 3.81, 4.66, 1.69, cream, sign, civic)
}

function building(draw, block, survey, owners) {
  const { ring, eaves, height, floors, ribbon, x, z } = block
  const site = bayParcel(x, z, ring)
  const reserved = site || ring.some(([u, v]) => onBayStreet(u, v))
  let winding = 0
  for (let i = 0; i < ring.length; i++) {
    const [a, b] = ring[i],
      [c, d] = ring[(i + 1) % ring.length]
    winding += a * d - b * c
  }
  const h = eaves / floors,
    flat = eaves === height
  const seed = Math.abs(Math.imul(Math.round(x), 127) ^ Math.imul(Math.round(z), 379))
  const { trim, panel } = draw
  for (let i = 0; i < ring.length; i++) {
    const next = (i + 1) % ring.length
    const a = ring[winding > 0 ? next : i],
      b = ring[winding > 0 ? i : next]
    const width = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (width < 4.2 || width > 220) continue
    const dx = (b[0] - a[0]) / width,
      dz = (b[1] - a[1]) / width
    const count = Math.round(width / 5.5),
      pitch = width / count
    const front = setback(survey, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx, dz)
    if (front < 0.47) continue
    // Some surveyed footprints nest a building part inside the parent
    // polygon. Detail each street-facing edge once to avoid stacked signs.
    const edge = a + ':' + b
    if (owners.has(edge) && owners.get(edge) !== block) continue
    owners.set(edge, block)
    draw.orient(a, b, width)
    if (site === memorial) {
      civicWall(draw, width, height, edgeMatches(site, a, b))
      continue
    }
    let clear = front
    for (let j = 0; j <= count && clear > 1.45; j++) {
      const u = Math.min(width - 0.63, Math.max(0.63, j * pitch))
      clear = Math.min(clear, setback(survey, a[0] + u * dx, a[1] + u * dz, dx, dz))
    }
    const leases = site === churchwell && edgeMatches(site, a, b) ? [cinco, lofts] : null
    const unknownBaySite = reserved || onBayStreet((a[0]+b[0])/2, (a[1]+b[1])/2)
    const shop = (leases || !unknownBaySite) && flat && h >= 4.68 && count >= 2 && clear > 1.45 && clear < 16
    if (shop) retail(draw, width, count, h, seed + i, clear, leases)
    // Keep projecting sills where a rider can see them. The window
    // shader supplies the jambs and transoms on the upper floors.
    if (draw.compact) {
      for (let j = shop ? 1 : 0; j < Math.min(4, floors); j++) {
        const sill = (j + (ribbon ? 0.141 : 0.187)) * h
        if (ribbon) trim(0, width, sill - 0.19, sill, 0.01, 0.24, 0x718087, 0, true)
        else for (let k = 0; k < count; k++) {
          const bay = winding > 0 ? count - 1 - k : k
          if (j === 0 && bay % 7 === 1) continue
          trim((k + .185) * pitch, (k + .815) * pitch, sill - 0.17, sill, .018, .314, cream)
        }
      }
      if (flat) {
        trim(0, width, eaves - 0.46, eaves - 0.13, 0.01, 0.28, 0xb9ab95, 0, true)
        trim(0, width, eaves - 0.09, eaves + 0.46, -0.23, 0.47, cream)
      }
      continue
    }
    // Match cityBlocks' 5.5 m horizontal bays and shader window bounds.
    const lintel = ribbon ? 0x718087 : 0xdaccb7
    for (let j = shop ? 1 : 0; j < floors; j++) {
      const base = j * h,
        sill = base + h * (ribbon ? 0.141 : 0.187),
        head = base + h * (ribbon ? 0.859 : 0.813)
      if (ribbon || j > 5) {
        trim(0, width, sill - 0.19, sill, 0.01, 0.24, lintel, 0, true)
        continue
      }
      for (let k = 0; k < count; k++) {
        const bay = winding > 0 ? count - 1 - k : k
        if (j === 0 && bay % 7 === 1) continue
        const u = (k + 0.5) * pitch,
          w = 0.315 * pitch
        trim(u - w, u + w, sill - 0.17, sill, 0.018, 0.314, cream)
        trim(u - w, u + w, head, head + 0.22, 0.018, 0.224, lintel)
        panel(u - w, u + w, head - 0.086, head, 0.064, shadow)
        if (j < 4) {
          const jamb = 0.291 * pitch
          // Shaded window reveals and a transom with a sun-catching lip.
          // Keep all the small profiles inside the pooled façade batch.
          for (const s of sides) {
            const edge = u + s * jamb
            const outer = u + s * w
            panel(Math.min(edge, outer), Math.max(edge, outer), sill, head, 0.164, lintel)
            draw.quad(
              [edge, sill, s > 0 ? 0.008 : 0.164],
              [edge, sill, s > 0 ? 0.164 : 0.008],
              [edge, head, s > 0 ? 0.164 : 0.008],
              [edge, head, s > 0 ? 0.008 : 0.164],
              shadow,
            )
          }
          const bar = sill + (head - sill) * 0.755
          panel(u - jamb, u + jamb, bar - 0.049, bar + 0.049, 0.06, iron)
          panel(u - jamb, u + jamb, bar + 0.049, bar + 0.074, 0.06, lintel)
          panel(u - 0.047, u + 0.047, sill, head - 0.093, 0.083, iron)
        }
      }
    }
    if (ribbon)
      for (let k = 0; k <= count; k++)
        trim(k * pitch - 0.085, k * pitch + 0.085, h, eaves, 0.03, 0.28, lintel)
    if (flat) {
      trim(0, width, eaves - 0.56, eaves - 0.15, 0.01, 0.28, lintel, 0, true)
      trim(0, width, eaves - 0.09, eaves + 0.46, -0.23, 0.47, cream)
      if (width > 22 && eaves > 14) {
        const center = width * 0.42
        trim(center - 2.8, center + 2.8, eaves, eaves + 1.57, -2.73, -0.69, 0x7b8582)
        for (let k = 0; k < 5; k++) {
          const y = eaves + 0.27 + k * 0.24
          panel(center - 2.48, center + 2.48, y, y + 0.125, -0.674, iron)
        }
        trim(center - 2.91, center + 2.91, eaves + 1.55, eaves + 1.68, -2.86, -0.55, 0xaeb3ad)
      }
    }
  }
}

const side = 84
const cell = (x, z) => z * 2048 + x
// Batch by building center, then index each sector's entire footprint.
// A long city block must be visible from either end of the street.
function districts(blocks) {
  const groups = new Map(),
    tiles = new Map()
  for (const block of blocks) {
    const key = cell(Math.floor(block.x / side), Math.floor(block.z / side))
    let g = groups.get(key)
    if (!g) {
      g = { blocks: [], bounds: new Box3() }
      groups.set(key, g)
    }
    g.blocks.push(block)
    const { min, max } = g.bounds
    min.y = 0
    max.y = Math.max(max.y, block.height + 2)
    for (const [x, z] of block.ring) {
      min.x = Math.min(min.x, x - 2)
      max.x = Math.max(max.x, x + 2)
      min.z = Math.min(min.z, z - 2)
      max.z = Math.max(max.z, z + 2)
    }
  }
  for (const g of groups.values()) {
    const { min, max } = g.bounds
    for (let z = Math.floor(min.z / side); z <= Math.floor(max.z / side); z++) {
      for (let x = Math.floor(min.x / side); x <= Math.floor(max.x / side); x++) {
        const k = cell(x, z)
        if (!tiles.has(k)) tiles.set(k, [])
        tiles.get(k).push(g)
      }
    }
  }
  return tiles
}

function buildSector(g, survey, material, owners, compact) {
  const draw = batch(compact)
  g.parts = []
  for (const block of g.blocks) {
    const first = draw.count()
    building(draw, block, survey, owners)
    if (draw.count() > first) g.parts.push({ record: block.record, first, end: draw.count() })
  }
  if (!draw.count()) return
  const mesh = new Mesh(draw.finish(), material)
  mesh.castShadow = !compact
  mesh.receiveShadow = true
  mesh.name = 'Street elevations'
  return mesh
}

// Hide only the index ranges owned by a building under a track or camera
// cutaway. No geometry rebuild when the player passes and it reappears.
function cutaway(g) {
  const index = g.mesh.geometry.index
  for (const part of g.parts) {
    const { record, first, end } = part
    const hidden = record.geometry.attributes.position.getY(record.first) < 0
    if (hidden === !!part.saved) continue
    if (hidden) {
      part.saved = index.array.slice(first, end)
      index.array.fill(0, first, end)
    } else {
      index.array.set(part.saved, first)
      part.saved = null
    }
    index.addUpdateRange(first, end - first)
    index.needsUpdate = true
  }
}

export function frontage(world, geo, compact = false) {
  if (!compact) world.scene.userData.loadOfficeInteriors?.()
  const root = new Group()
  root.name = compact ? 'Reduced streetside shops' : 'Jacksonville streetside shops'
  root.visible = false
  world.scene.add(root)
  const survey = roadSurvey(geo.roads)
  const tiles = districts(world.scene.userData.blocks)
  const material = shopMaterial(world.scene, compact)
  if (!compact) {
    // Plaza balconies follow the landmark's traffic cutaway. Keep the
    // shared atlas and shaders, but leave ordinary shops on cutaway(g).
    const arcade = material.clone()
    arcade.onBeforeCompile = material.onBeforeCompile
    arcade.customProgramCacheKey = material.customProgramCacheKey
    arcade.clippingPlanes = [world.sightline]
    root.add(plaza(batch(), arcade))
  }
  const owners = new Map()
  const cache = new Set(),
    visible = new Set(),
    frustum = new Frustum(),
    matrix = new Matrix4(),
    focus = new Vector3()
  let size = 0
  return function update(camera) {
    root.visible = !!camera
    if (!compact) updateGlass(world, !!camera)
    if (!camera) return
    camera.updateMatrixWorld()
    camera.getWorldDirection(focus)
    const above = camera.isOrthographicCamera
    focus.multiplyScalar(above ? -camera.position.y / Math.min(-0.1, focus.y) : 16).add(camera.position)
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const radius = compact
      ? 90
      : above
        ? Math.min(195, Math.max(86, (camera.right * 1.65) / camera.zoom))
        : 224
    for (const g of visible) g.mesh.visible = false
    visible.clear()
    const scope = new Set()
    for (let z = Math.floor((focus.z - radius) / side); z <= Math.floor((focus.z + radius) / side); z++)
      for (let x = Math.floor((focus.x - radius) / side); x <= Math.floor((focus.x + radius) / side); x++)
        for (const g of tiles.get(cell(x, z)) ?? []) scope.add(g)
    const candidates = []
    for (const g of scope) {
      if (g.empty || !frustum.intersectsBox(g.bounds)) continue
      g.distance = g.bounds.distanceToPoint(focus)
      if (g.distance < radius) candidates.push(g)
    }
    candidates.sort((a, b) => a.distance - b.distance)
    let count = 0
    for (const g of candidates) {
      if (compact ? count > 18000 || visible.size >= 5 : count > 250000 || visible.size >= 24) break
      if (!g.mesh) {
        g.mesh = buildSector(g, survey, material, owners, compact)
        if (!g.mesh) {
          g.empty = true
          continue
        }
        root.add(g.mesh)
        size += g.mesh.geometry.attributes.position.count
      }
      cache.delete(g)
      cache.add(g)
      visible.add(g)
      g.mesh.visible = true
      count += g.mesh.geometry.attributes.position.count
      cutaway(g)
    }
    // Evict cold sectors first, with an independent bound for sparse suburbs.
    for (const g of cache) {
      if (visible.has(g) || (compact ? size < 65000 && cache.size <= 16 : size < 455000 && cache.size <= 56))
        break
      cache.delete(g)
      root.remove(g.mesh)
      size -= g.mesh.geometry.attributes.position.count
      g.mesh.geometry.dispose()
      g.mesh = null
      g.parts = null
    }
  }
}
