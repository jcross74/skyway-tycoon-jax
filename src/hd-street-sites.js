import { roadSurvey } from './road-cost.js'
import { supportSite } from './support-site.js'
import { footprintIndex } from './footprints.js'
import { landmarkFootprints } from './landmark-footprints.js'

const districts = new WeakMap()

// Use the planner's survey, including the ends of side streets that terminate
// in the middle of a longer road segment. A tile has 32 m of overlap around
// its edges, so neighboring tiles see the same driveways and corner clearances.
export function streetSites(world, geo) {
  if (districts.has(world)) return districts.get(world)
  const survey = roadSurvey(geo.roads)
  const span = survey.tileSize
  let clear =
    world.planner?.supportSite ??
    supportSite(geo.roads, footprintIndex(geo.buildings, [], landmarkFootprints), world.isWater)
  const elevated = new WeakSet()
  for (const [kind, bridge, points] of geo.roads) {
    if (bridge || kind === 'motorway') for (const point of points) elevated.add(point)
  }
  const cache = new Map()
  function street(col, row) {
    // Loading a different city replaces the planner and cleared footprints.
    if (world.planner?.supportSite && world.planner.supportSite !== clear) {
      clear = world.planner.supportSite
      cache.clear()
    }
    const id = row * 1024 + col
    if (cache.has(id)) return cache.get(id)
    const left = col * span,
      top = row * span
    const roads = survey(left, top)?.roads
    if (!roads) return []
    const sites = []
    function along({ a, b, width, rail }) {
      if (rail || width > 18 || elevated.has(a)) return
      const length = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (length < 23) return
      const dx = (b[0] - a[0]) / length,
        dz = (b[1] - a[1]) / length
      const minor = width === 11
      const central = Math.hypot(a[0], a[1]) < 2400 || a[0] > 24500
      function place(kind, t, side, offset, radius) {
        if (t < 4 || t > length - 4) return
        const x = a[0] + dx * t - side * dz * (width / 2 + offset)
        const z = a[1] + dz * t + side * dx * (width / 2 + offset)
        if (x < left || z < top || x >= left + span || z >= top + span) return
        // Keep the Cummer forecourt open from the accessible drop-off to
        // the columns. These two beds and urns are modeled with the gallery.
        if ((kind === 'tree' || kind === 'garden') && x > -1650 && x < -1612 && z > 1035 && z < 1101) return
        // Leave room for the monumental sign and planters at 400 East Bay.
        if (kind === 'garden' && (x - 800) ** 2 + (z - 37) ** 2 < 9 ** 2) return
        if (world.isWater?.({ x, z }) || !clear(x, z, radius)) return
        if (sites.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 4.1 ** 2)) return
        // A wide live oak fits an open verge. Next to a shop, train the
        // crown toward the street and keep the return of the awning clear.
        const room = (distance) =>
          clear.beamClear({ x, z }, { x: x - side * dz * distance, z: z + side * dx * distance })
        const setback = kind !== 'tree' || room(4.1) ? 7 : room(0.45) ? 3 : 1.4
        sites.push({ x, z, kind, yaw: Math.atan2(-side * dz, side * dx), setback })
      }
      // A signal on each side faces its own incoming traffic. The heads
      // hang above the approach, leaving a minimum of five metres below.
      if (width >= 16) {
        for (const other of roads) {
          if (other.rail || elevated.has(other.a) || other.width > width) continue
          for (const [x, z] of [other.a, other.b]) {
            const t = dx * (x - a[0]) + dz * (z - a[1])
            if (t < -1 || t > length + 1 || Math.abs(dx * (z - a[1]) - dz * (x - a[0])) > 1.8) continue
            const vx = other.b[0] - other.a[0],
              vz = other.b[1] - other.a[1]
            if (Math.abs(vx * dz - vz * dx) < 0.77 * Math.hypot(vx, vz)) continue
            for (const side of [-1, 1]) place('signal', t + side * (other.width / 2 + 5), side, 1.95, 0.5)
          }
        }
      }
      const pitch = minor ? 76 : central ? 44 : 61
      for (const side of [-1, 1]) {
        const stagger = side > 0 ? 0 : 0.5
        for (let d = pitch * (0.24 + stagger); d < length + 16; d += pitch) {
          place('lamp', d, side, 1.83, 0.47)
          if (!minor && central) place('bench', d - 7, side, 3.04, 1.22)
        }
        for (let d = 25 + stagger * 125; d < length; d += 125) place('hydrant', d, side, 1.76, 0.36)
        const spacing = minor ? 40 : central ? 19 : 34
        for (let d = spacing * (0.47 + stagger); d < length; d += spacing) {
          place('tree', d, side, 2.56, 1.23)
          if (central && !minor) place('garden', d, side, 7.8, 3.82)
        }
      }
    }
    for (const road of roads) along(road)
    if (cache.size >= 512) cache.delete(cache.keys().next().value)
    cache.set(id, sites)
    return sites
  }
  const index = { street, span }
  districts.set(world, index)
  return index
}
