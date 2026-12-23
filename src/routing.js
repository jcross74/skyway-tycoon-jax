import { roadCost } from './road-cost.js'
import { supportSite } from './support-site.js'
import alignments from './street-alignments.json' with { type: 'json' }
import { alignPlatforms, bounds, curvedPath, distance, length, get, pathFor, stationApproaches } from './game.js'
import { footprintIndex } from './footprints.js'
import { berthWidth, trainConflict, trainReach } from './train-clearance.js'
import { landmarkExclusions, landmarkFootprints } from './landmark-footprints.js'

// Min-heap for the open set. A path can improve before its first entry is
// popped, so the search discards stale entries against the best cost map.
function push(queue, item) {
  let i = queue.length
  while (i) {
    const parent = (i - 1) >> 1
    if (queue[parent].rank <= item.rank) break
    queue[i] = queue[parent]
    i = parent
  }
  queue[i] = item
}

function pop(queue) {
  const first = queue[0], last = queue.pop()
  if (queue.length) {
    let i = 0
    while (2 * i + 1 < queue.length) {
      let k = 2 * i + 1
      if (queue[k + 1]?.rank < queue[k].rank) k++
      if (queue[k].rank >= last.rank) break
      queue[i] = queue[k]
      i = k
    }
    queue[i] = last
  }
  return first
}

const steps = []
for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++)
  if (x || z) steps.push([x, z, Math.hypot(x, z)])
const headings = Array.from({ length: 72 }, (_, i) => [Math.cos(i * Math.PI / 36), Math.sin(i * Math.PI / 36)])

// Reduce grid steps to tangents without losing the street. A line of sight
// alone would cut diagonally across an entire block at a corner.
function simplify(chain, blocked, width, tolerance) {
  const path = [chain[0]]
  for (let i = 0; i < chain.length - 1;) {
    const a = chain[i]
    let end = i + 1
    for (let j = i + 2; j < chain.length; j++) {
      const b = chain[j], dx = b.x - a.x, dz = b.z - a.z
      const limit = tolerance * Math.hypot(dx, dz)
      let follows = true
      for (let k = i + 1; k < j; k++) {
        const p = chain[k]
        if (Math.abs(dx * (p.z - a.z) - dz * (p.x - a.x)) > limit) {
          follows = false
          break
        }
      }
      if (!follows) break
      if (!blocked(a, b, width)) end = j
    }
    path.push(chain[end])
    i = end
  }
  return path
}

// Search backwards from every usable platform heading. A weighted A* search
// penalizes distance from a roadway and changes in direction. Building
// footprints are hard boundaries regardless of road class or height.
export function detour(a, b, approaches, blocked, price, cell, width, budget, tolerance = 0.95) {
  const open = [], costs = new Map()
  function offer(point, parent, cost, dx, dz) {
    const key = Math.round(point.x / cell) * 8192 + Math.round(point.z / cell)
    if (cost >= (costs.get(key) ?? Infinity) || !bounds(point)) return
    if (parent && blocked(point, parent.point, width)) return
    const d = distance(point, a)
    costs.set(key, cost)
    push(open, { point, parent, key, cost, dx, dz, d, rank: cost + 1.92 * d })
  }
  if (approaches) {
    const end = { point: b }
    for (const p of approaches) {
      const d = distance(p, b)
      offer(p, end, d * price(p), (p.x - b.x) / d, (p.z - b.z) / d)
    }
  } else offer(b, null, 0, 0, 0)

  for (let n = 0; open.length && n < budget; n++) {
    const best = pop(open)
    if (best.cost !== costs.get(best.key)) continue
    const p = best.point
    if (best.d < 80 && !blocked(a, p, width)) {
      const chain = [a]
      for (let node = best; node && node.point !== b; node = node.parent) chain.push(node.point)
      if (!approaches) chain.push(b)
      const path = simplify(chain, blocked, width, cell * tolerance)
      if (approaches) path.push(b)
      return path
    }
    for (const [dx, dz, d] of steps) {
      const q = { x: p.x + cell * dx, z: p.z + cell * dz }
      const turn = 1 - (dx * best.dx + dz * best.dz) / d
      const cost = best.cost + cell * d * price(q) + 14 * turn
      offer(q, best, cost, dx / d, dz / d)
    }
  }
}

function conflict(error, record) {
  return { error, conflict: record?.ring }
}

export function streetPath(a, b) {
  const saved = alignments[a.id + '/' + b.id]
  if (!saved) return
  const [trim, via] = saved
  return curvedPath([a, ...via.map(([x, z]) => ({ x, z })), b], trim)
}

function clearApproach(points, blocked) {
  for (let i = 1; i < points.length; i++) {
    if (blocked(points[i - 1], points[i])) return false
  }
  return !trainConflict(points, blocked)
}

function resolve(index, s, controls, type, price) {
  const stop = controls.at(-1)
  const newStation = !get(s, stop.id)
  const tunnel = type === 'tunnel'
  const { blocked, platform } = index
  const site = newStation && platform(stop, controls.at(-2))
  const direct = curvedPath(controls)
  const collision = (path) => {
    // The platform yaw follows the final tangent, which can change when a
    // line approaches an existing interchange on a very short last leg.
    if (newStation) {
      const hit = platform(stop, path.at(-2))
      if (hit) return hit
    }
    if (tunnel) {
      // Trains disappear underground between stops, but the cars are
      // visible at both platforms, even when approaching an interchange.
      for (const [p, q] of [[path[0], path[1]], [stop, path.at(-2)]]) {
        const d = distance(p, q)
        const dx = (q.x - p.x) * trainReach / d, dz = (q.z - p.z) * trainReach / d
        const hit = blocked({x:p.x - dx, z:p.z - dz}, {x:p.x + dx, z:p.z + dz}, berthWidth, 0)
        if (hit) return hit
      }
      return null
    }
    for (let i = 1; i < path.length; i++) {
      const hit = blocked(path[i - 1], path[i])
      if (hit) return hit
    }
    return trainConflict(path, blocked)
  }
  // Price, save and render the same platform curves. Try other approach
  // radii when a building obstructs the join back to the street.
  function fit(points) {
    const clear = tunnel ? undefined : (lead) => clearApproach(lead, blocked)
    const path = stationApproaches(s, points, undefined, clear)
    if (path && !collision(path)) return path
  }
  function finish(points, rerouted, trim) {
    const aligned = alignPlatforms(s, points.slice())
    if (aligned.length !== points.length) {
      const path = fit(curvedPath(aligned, trim))
      if (path) return { path, rerouted }
    }
    const path = fit(curvedPath(points, trim))
    if (path) return { path, rerouted }
  }
  // Reviewed street corridors save the long search on the named plans.
  // The same checks apply when an older city has a different station site.
  const saved = !tunnel && controls.length === 2 && streetPath(controls[0], stop)
  const path = saved && fit(saved)
  if (path && length(path) <= 4500) return { path, rerouted: path.length > 2 }
  const straight = !site && finish(controls, false)
  if (straight && (tunnel || !price)) return straight
  const failure = (hit) => conflict('A building blocks the track. Add a bend or try a tunnel.', hit)
  if (!tunnel) {
    for (const p of controls.slice(1, -1)) {
      const hit = blocked(p, { x: p.x + 0.01, z: p.z }, 3, 3)
      if (hit) return conflict('A building blocks this bend. Drag it into open space.', hit)
    }
  }
  let approaches
  if (newStation) {
    approaches = headings.map(([x, z]) => ({ x: stop.x + 64 * x, z: stop.z + 64 * z }))
      .filter((p) => !platform(stop, p))
      .sort((a, b) => distance(a, controls.at(-2)) - distance(b, controls.at(-2)))
    if (!approaches.length)
      return conflict('A building blocks this platform. Move the station to an open site.', site)
  }
  if (tunnel) {
    for (const p of approaches || []) {
      const plan = finish([...controls.slice(0, -1), p, stop], true)
      if (plan) return plan
    }
    return conflict('The train needs more room at the platform. Adjust the approach.', site || collision(direct))
  }

  // Begin with extra space for turns and try a finer street grid in tight
  // neighborhoods. Every candidate is swept again after rounding its bends.
  let long
  for (const [cell, width] of [[16, 9], [14, 7], [12, 6], [18, 7], [10, 5.5]]) {
    const points = [controls[0]]
    for (let i = 1; i < controls.length; i++) {
      const a = controls[i - 1], b = controls[i]
      if (distance(a, b) < 150 && !blocked(a, b) && (b !== stop || !site)) {
        points.push(b)
        continue
      }
      const leg = detour(a, b, b === stop && approaches, blocked, price ?? unit, cell, width, 4200)
      if (!leg) break
      points.push(...leg.slice(1))
    }
    if (points.at(-1) !== stop) continue
    for (const trim of [110, 48, 24, 12]) {
      const plan = finish(points, true, trim)
      if (!plan) continue
      if (length(plan.path) <= 4500) return plan
      long = plan
      break
    }
  }
  return straight || long || failure(site || collision(direct))
}

const unit = () => 1

export function routePlanner(index, price) {
  // Surveys repeat while the budget, day or ridership forecast changes.
  // Only keep a small number of geometries, including failed drag previews.
  const networks = new WeakMap()
  return (s, controls, type) => {
    if (!networks.has(s.edges)) networks.set(s.edges, new Map())
    const cache = networks.get(s.edges)
    const key = type + '/' + controls.map((p) => [p.id, p.x, p.z].join(',')).join('/')
    if (!cache.has(key)) {
      if (cache.size >= 64) cache.delete(cache.keys().next().value)
      cache.set(key, resolve(index, s, controls, type, price))
    }
    return cache.get(key)
  }
}

export function cityPlanner(geo, s, isWater) {
  const footprints = footprintIndex(geo.buildings, landmarkExclusions, landmarkFootprints, s)
  const planner = routePlanner(footprints, roadCost(geo.roads, isWater))
  planner.supportSite = supportSite(geo.roads, footprints, isWater)
  // Older saves can contain angled platform entrances. Check the join
  // against the same buildings as a new survey without rewriting a save.
  const clear = (lead) => clearApproach(lead, footprints.blocked)
  planner.railNetwork = city => {
    const edges = city.edges.map(edge => {
      if (!edge.alignment || edge.type === 'tunnel') return edge
      const original = pathFor(city, edge)
      const line = stationApproaches(city, original, edge, clear)
      if (!line || line === original) return edge
      return { ...edge, alignment: line.slice(1, -1) }
    })
    return { ...city, edges }
  }
  return planner
}
