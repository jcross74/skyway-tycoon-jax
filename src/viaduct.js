import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  ShapeUtils,
  Vector2,
} from 'three'
import { distance, trackPath } from './game.js'
import { railScale, trackOffset } from './guideways.js'
import { crossPoint, planSupports } from './viaduct-supports.js'

const concrete = 0xdcd3bf,
  facing = 0xfff2d8,
  steel = 0x637988,
  navy = 0x203749
const paint = new MeshLambertMaterial({ vertexColors: true })
const sides = [-1, 1]

// Collect outward tangents from both ends of each elevated survey. The
// arrays are local to the renderer, so splitting a span never edits a save.
function elevatedPaths(s) {
  const lines = [], leads = new Map()
  function register(line, reverse) {
    const stop = line.at(reverse ? -1 : 0)
    const next = line.at(reverse ? -2 : 1)
    if (!leads.has(stop)) leads.set(stop, [])
    leads.get(stop).push({ line, reverse, next, length: distance(stop, next) })
  }
  for (const edge of s.edges) {
    if (edge.type === 'tunnel') continue
    const line = trackPath(s, edge)
    // Ignore zero length end spans just as makeService does.
    while (line.length > 2 && distance(line[0], line[1]) < 0.001) line.splice(1, 1)
    while (line.length > 2 && distance(line.at(-1), line.at(-2)) < 0.001) line.splice(-2, 1)
    lines.push(line)
    register(line, false)
    register(line, true)
  }
  return { lines, leads }
}

// LaVilla still needs track behind the train when the Brooklyn branch
// opens. Only a route leaving the opposite end replaces the buffer track.
export function terminalPaths(s, leads = elevatedPaths(s).leads) {
  const paths = []
  for (const [stop, group] of leads) {
    const { next, length } = group[0]
    const dx = next.x - stop.x, dz = next.z - stop.z
    if (group.some(({ next: p }) => dx * (p.x - stop.x) + dz * (p.z - stop.z) <= 0)) continue
    const k = 50 * railScale / length
    paths.push([stop, { x: stop.x - dx * k, z: stop.z - dz * k }])
  }
  return paths
}

// Give overlapping leads the same vertices up to the actual fork. Surveys
// round coordinates to millimetres, so allow a small cross-track error.
function shareLeads(leads) {
  for (const [stop, group] of leads) {
    if (group.length < 2) continue
    function onLead(p, { next, length }) {
      const dx = next.x - stop.x, dz = next.z - stop.z
      const x = p.x - stop.x, z = p.z - stop.z
      return x * dx + z * dz > 0 && Math.abs(x * dz - z * dx) <= 0.002 * length
    }
    // Central's reverse service adds a redundant point on the same
    // straight. Remove it before looking for genuine branch points.
    for (const lead of group) {
      const { line, reverse, next, length } = lead
      const after = line.at(reverse ? -3 : 2)
      if (!after || !group.some((g) => g.length > length && distance(after, g.next) === 0 && onLead(next, g))) continue
      line.splice(reverse ? -2 : 1, 1)
      lead.next = after
      lead.length = distance(stop, after)
    }
    group.sort((a, b) => a.length - b.length)
    for (const lead of group) {
      const { line, reverse, length } = lead
      const points = group
        .filter((g) => g.length < length && onLead(g.next, lead))
        .map((g) => g.next)
      if (points.length) line.splice(reverse ? -1 : 1, 0, ...(reverse ? points.reverse() : points))
    }
  }
}

// A cross-section runs clockwise in (lateral, height) coordinates. Each
// point carries the color of the face leading to the next point.
const halfDeck = 3.98
const walkWidth = 2 * (trackOffset - halfDeck)
const deck = [
  [-halfDeck, 22.53, facing],
  [-3.37, 22.53, steel],
  [-3.37, 22.29, navy],
  [3.37, 22.29, steel],
  [3.37, 22.53, facing],
  [halfDeck, 22.53, concrete],
  [halfDeck, 22.03, 0x7a8990],
  [halfDeck, 21.85, concrete],
  [halfDeck, 20.88, concrete],
  [3.32, 20.47, concrete],
  [2.66, 18.9, steel],
  [-2.66, 18.9, concrete],
  [-3.32, 20.47, concrete],
  [-halfDeck, 20.88, concrete],
  [-halfDeck, 21.85, 0x7a8990],
  [-halfDeck, 22.03, concrete],
]
// Rubber-tyred running strips flank the steel guide beam. Combine the
// strips and rail into one extrusion so curves share the same end rings.
// Keep the tread at the coach contact height, with extra shoulder for
// the inner and outer tyres as a rigid coach turns over the guide.
const runningSurface = [
  [-3.06, 22.59, steel],
  [-3.0, 22.59, navy],
  [-3.0, 23, 0x354451],
  [-1.2, 23, navy],
  [-1.2, 22.59, 0x809696],
  [-0.53, 22.59, navy],
  [-0.53, 22.93, steel],
  [-0.41, 23.08, 0xe7f4ef],
  [0.41, 23.08, steel],
  [0.53, 22.93, navy],
  [0.53, 22.59, 0x809696],
  [1.2, 22.59, navy],
  [1.2, 23, 0x354451],
  [3.0, 23, navy],
  [3.0, 22.59, steel],
  [3.06, 22.59, navy],
  [3.06, 22.29, navy],
  [-3.06, 22.29, navy],
]

export function runningGuide(extrude, start, end, lateral = 0, raise = 0) {
  const surface = raise ? runningSurface.map(([x, y, tint]) => [x, y + raise, tint]) : runningSurface
  extrude(start, end, surface, lateral, steel)
}

function builder(scale = 1) {
  const positions = [],
    colors = [],
    color = new Color()
  function triangle(a, b, c, hex) {
    positions.push(...a, ...b, ...c)
    color.setHex(hex)
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b)
  }
  function extrude(a, b, profile, lateral, capColor, widthScale = scale) {
    const ring = (p) => profile.map(([z, y]) => {
      const u = (z + lateral) * widthScale
      return [p.x + u * p.nx, y, p.z + u * p.nz]
    })
    const left = ring(a),
      right = ring(b)
    profile.forEach(([, , hex], i) => {
      const j = (i + 1) % profile.length
      triangle(left[i], left[j], right[j], hex)
      triangle(right[j], right[i], left[i], hex)
    })
    if (!a.cap && !b.cap) return
    const contour = profile.map(([z, y]) => new Vector2(z, y))
    for (const [i, j, k] of ShapeUtils.triangulateShape(contour, [])) {
      if (a.cap) triangle(left[i], left[j], left[k], capColor)
      if (b.cap) triangle(right[k], right[j], right[i], capColor)
    }
  }
  function finish() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
    geometry.computeVertexNormals()
    return geometry
  }
  return { extrude, finish }
}

function rectangle(width, bottom, top, tint) {
  const r = width / 2
  return [
    [-r, top, tint],
    [r, top, tint],
    [r, bottom, tint],
    [-r, bottom, tint],
  ]
}

// Repeated assemblies are shared across network rebuilds.
function assembly(build) {
  const { extrude, finish } = builder()
  const at = (x) => ({ x, z: 0, nx: 0, nz: 1, cap: true })
  build((length, section, tint, z = 0, x = 0) =>
    extrude(at(x - length / 2), at(x + length / 2), section, z, tint),
  )
  return finish()
}

const walkway = rectangle(walkWidth, 21.79, 22.46, 0xe6decc)
const expansionJoint = assembly((part) => {
  part(0.12 * railScale, rectangle(walkWidth * railScale, 22.46, 22.49, 0x969e98), steel)
})

// The crosshead itself spans a different distance at every road. Its
// eight bearing plates are identical across the entire metro network.
const bearings = assembly((part) => {
  for (const track of sides) {
    for (const side of sides) {
      const d = (track * trackOffset + side * 1.64) * railScale
      part(3.2 * railScale, rectangle(1.55 * railScale, 18.2, 18.52, steel), steel, d)
      part(2.8 * railScale, rectangle(1.35 * railScale, 18.52, 18.9, navy), navy, d)
    }
  }
})

const pier = assembly((part) => {
  part(5.8, rectangle(6.1, -1, 1.6, 0x98aba4), 0x98aba4)
  part(4.8, rectangle(5.1, 1.6, 2.12, concrete), concrete)
  part(
    3.75,
    [
      [-4.3, 16.82, concrete],
      [4.3, 16.82, concrete],
      [4.3, 16.25, concrete],
      [1.94, 13.32, concrete],
      [1.94, 2.12, concrete],
      [-1.94, 2.12, concrete],
      [-1.94, 13.32, concrete],
      [-4.3, 16.25, concrete],
    ],
    facing,
  )
  for (const side of sides) {
    // The flutes on the piers carry the station trim across the river.
    for (const x of [-1.03, 0, 1.03]) {
      part(0.38, rectangle(0.32, 2.1, 13.32, facing), facing, side * 1.94, x)
    }
  }
})

export function crossheadLimits(p) {
  const end = (trackOffset + 3.1) * railScale
  const head = 4.35 * (p.legScale ?? 1)
  return [Math.min(-end, Math.min(...p.offsets) - head), Math.max(end, Math.max(...p.offsets) + head)]
}

// A crosshead reaches from the footing(s) to both pairs of bearings.
// Its lower flange sits above the traffic even on the widest portal.
function crosshead(p, extrude) {
  const point = (lateral) => ({ ...crossPoint(p, lateral), nx: -p.nz, nz: p.nx, cap: true })
  const [left, right] = crossheadLimits(p)
  const depth = Math.max(0.77, Math.min(5.9, (right - left) * 0.047))
  // The flange must span the unscaled 3.75 m pier head even on a
  // straight where the crosshead would otherwise be narrower.
  const w = Math.max(1.94 * p.legScale, 2.31 * railScale)
  const r = w * 0.78
  extrude(point(left), point(right), [
    [-w, 18.2, concrete], [w, 18.2, concrete], [w, 17.38, 0xb1844c],
    [w, 17.05, concrete], [w, 16.82, steel], [r, 16.25, steel],
    [r, 16.82 - depth, steel], [-r, 16.82 - depth, steel], [-r, 16.25, steel],
    [-w, 16.82, concrete], [-w, 17.05, 0xb1844c], [-w, 17.38, concrete],
  ], 0, facing, 1)
}

// Two routes share the same run west of Central, in opposite directions.
// Build one physical span per pair of vertices, including at branch points.
function spansFor(s) {
  const nodes = new Map(),
    spans = []
  function node(p) {
    const key = p.x + ',' + p.z
    if (!nodes.has(key)) nodes.set(key, { x: p.x, z: p.z, neighbors: new Set() })
    return nodes.get(key)
  }
  function add(line, { terminal = false, berth = false } = {}) {
    let offset = 0
    for (let i = 1; i < line.length; i++) {
      const a = node(line[i - 1]),
        b = node(line[i]),
        length = distance(a, b)
      if (length && !a.neighbors.has(b)) {
        a.neighbors.add(b)
        b.neighbors.add(a)
        spans.push({ a, b, length, offset, terminal, berth })
      }
      offset += length
    }
  }
  const { lines, leads } = elevatedPaths(s)
  const terminals = terminalPaths(s, leads)
  shareLeads(leads)
  for (const line of lines) add(line)
  for (const line of terminals) add(line, { terminal: true })

  // Tunnel trains are visible only at platforms. An interchange already
  // has beams, so fit one pair to each remaining station's boarding edge.
  const covered = new Set(leads.keys())
  for (const edge of s.edges) {
    if (edge.type !== 'tunnel') continue
    const line = trackPath(s, edge)
    for (const stop of [line[0], line.at(-1)]) {
      if (covered.has(stop)) continue
      const distinct = (p) => distance(stop, p) >= 0.001
      const next = stop === line[0] ? line.find(distinct) : line.findLast(distinct)
      if (!next) continue
      const k = 50 * railScale / distance(stop, next)
      const ends = sides.map((side) => ({
        x: stop.x + side * k * (next.x - stop.x),
        z: stop.z + side * k * (next.z - stop.z),
      }))
      add(ends, { berth: true })
      covered.add(stop)
    }
  }
  return spans
}

// Adjacent spans share their entire end ring. Intersect the offset lines
// at a miter, keeping extremely sharp player-built turns within bounds.
function joint(p, other, dx, dz) {
  const end = { x: p.x, z: p.z, nx: -dz, nz: dx, cap: p.neighbors.size === 1 }
  if (p.neighbors.size > 2) {
    // Use the stem's end ring for every exit. Independent end cuts
    // leave wedge-shaped gaps on the outside of a turnout.
    const neighbors = [...p.neighbors]
    const stem = neighbors.find(a => neighbors.every(b =>
      a === b || (a.x - p.x) * (b.x - p.x) + (a.z - p.z) * (b.z - p.z) < 0))
    if (stem) {
      const x = stem.x - p.x, z = stem.z - p.z
      const sign = dx * x + dz * z < 0 ? -1 : 1
      end.nx = -sign * z / distance(p, stem)
      end.nz = sign * x / distance(p, stem)
    }
  }
  if (p.neighbors.size !== 2) return end
  const previous = [...p.neighbors].find((n) => n !== other)
  const factor = (dx * (other.x - p.x) + dz * (other.z - p.z) > 0 ? 1 : -1) / distance(previous, p)
  const ux = (p.x - previous.x) * factor,
    uz = (p.z - previous.z) * factor
  const divisor = Math.max(0.25, 1 + dx * ux + dz * uz)
  end.nx = -(dz + uz) / divisor
  end.nz = (dx + ux) / divisor
  return end
}

function batch(geometry, transforms, name) {
  const mesh = new InstancedMesh(geometry, paint, transforms.length)
  transforms.forEach((m, i) => mesh.setMatrixAt(i, m))
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function viaduct(scene, s, site, buildSwitches) {
  const { extrude, finish } = builder(railScale)
  const joints = [],
    piers = [],
    plates = [],
    alignment = [],
    berths = []
  const spans = spansFor(s)
  for (const { a, b, length, terminal, berth } of spans) {
    const dx = (b.x - a.x) / length,
      dz = (b.z - a.z) / length
    const start = joint(a, b, dx, dz),
      end = joint(b, a, dx, dz)
    const target = berth ? berths : alignment
    target.push({ start, end, terminal })
    extrude(start, end, walkway, 0, concrete)
    const at = (d) => ({ x: a.x + dx * d * railScale, z: a.z + dz * d * railScale, nx: -dz, nz: dx, cap: true })
    const yaw = -Math.atan2(dz, dx)
    const place = (d) => new Matrix4().makeRotationY(yaw).setPosition(a.x + dx * d, 0, a.z + dz * d)
    const count = Math.round(length / (8 * railScale))
    for (let i = 0; i < count; i++) joints.push(place(((i + 0.5) * length) / count))

    for (const track of sides) {
      const center = track * trackOffset
      extrude(start, end, deck, center, concrete)
      runningGuide(extrude, start, end, center)
      if (!terminal) continue
      // Steel buffer posts and a red stop bar with two reflector panels.
      for (const side of sides) {
        extrude(at(46.7), at(49.4), rectangle(0.83, 22.95, 24.74, navy), center + side * 2, navy)
        extrude(at(46.48), at(46.6), rectangle(1.2, 24.84, 25.54, facing), center + side * 2, facing)
      }
      extrude(at(46.6), at(47.5), rectangle(6.23, 24.74, 25.64, 0xe44d32), center, 0xe44d32)
    }
  }
  const switchTable = (start, end) =>
    extrude(start, end, rectangle(2 * (trackOffset + 3.6), 22.3, 22.56, steel), 0, steel)
  const switches = buildSwitches?.({ extrude, rectangle, runningGuide, alignment, switchTable })
  const supports = planSupports(spans.filter((span) => !span.berth), s.stops, site)
  for (const p of supports) {
    crosshead(p, extrude)
    const yaw = Math.atan2(p.nx, p.nz)
    plates.push(new Matrix4().makeRotationY(yaw).setPosition(p.x, 0, p.z))
    for (const offset of p.offsets) {
      const { x, z } = crossPoint(p, offset)
      piers.push(new Matrix4().makeRotationY(yaw)
        .scale({ x: p.legScale, y: 1, z: p.legScale }).setPosition(x, 0, z))
    }
  }
  const root = batch(expansionJoint, joints, 'Skyway walkway joints')
  const columns = batch(pier, piers, 'Skyway piers')
  const pads = batch(bearings, plates, 'Skyway bearings')
  const track = new Mesh(finish(), paint)
  track.name = 'Skyway guideway'
  track.castShadow = track.receiveShadow = true
  root.userData.alignment = alignment
  root.userData.berths = berths
  root.userData.supports = supports
  root.userData.switches = switches ?? []
  root.add(track, columns, pads)
  root.addEventListener('dispose', () => {
    track.geometry.dispose()
    columns.dispose()
    pads.dispose()
  })
  scene.add(root)
  return root
}
