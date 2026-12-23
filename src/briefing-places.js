import { distance, get, locate, nearest, proposals, survey } from './game.js'
import { everBank } from './locations.js'
import { visitLink } from './mayor.js'
import { campuses, corridors, levels, routeStops } from './metro.js'
import { sights } from './sights.js'

// Some branches are named for a part of town, but the mayor describes a
// specific destination there. In Arlington she starts at the JU boathouse.
const destinations = {
  arlington: 'ju',
  north: 'fscj-north',
  west: 'fscj-kent',
  south: 'fscj-deerwood',
  southeast: 'unf',
}

// Regional announcements can precede the grant. Survey each hop on a
// temporary network, including the previous platform's approach angle.
export function briefingPath(s, stops, type, world) {
  if (!stops.length) return []
  let future = { ...s, metroLevel: levels.length - 1 }
  const path = [stops[0]]
  for (let i = 1; i < stops.length; i++) {
    const quote = survey(future, stops[i - 1].id, stops[i], [], type, world.isWater, world.planner)
    if (quote.error) return []
    path.push(...quote.path.slice(1))
    future = quote.next
  }
  return path
}

export function briefingPlace(s, key, advice) {
  if (key === 'local' || key === 'upgrade') return advice?.stop ?? null
  const id = key === 'campuses' ? campuses.find((campus) => !get(s, campus)) : destinations[key] || key
  if (!id) return null
  const stop = get(s, id) || proposals.find((p) => p.id === id)
  if (!stop) return null

  // Platforms can be several blocks from the landmark. For the arena and
  // ballpark the proposed stop itself sits between the two venues.
  if (key === 'stadium') return { ...stop, ...locate(everBank) }
  if (Object.hasOwn(corridors, key)) return sights.find((p) => p.id === id) || stop
  return stop
}

// Use the stations on the construction plan. The landmark that the camera
// looks at can be several blocks away from the proposed platform.
export function briefingRoute(s, key, advice, place = briefingPlace(s, key, advice)) {
  if (!place || key === 'upgrade') return []

  // A milestone announced immediately after victory has no open Build quote.
  const visit = s.visits.at(-1)
  const link = advice ?? (visit?.pending && visit.story === key && visitLink(s, visit))
  if (link?.kind === 'link') {
    const origin = get(s, link.from)
    return origin && link.stop.id === place.id && !get(s, place.id) ? [origin, link.stop] : []
  }

  const target = proposals.find((stop) => stop.id === place.id)
  if (!target || !Object.hasOwn(corridors, key)) return []
  if (key === 'campuses') {
    // The campus map is a list of independent sites. It plans from the
    // nearest station. Beyond the 4.5 km link limit, follow the site's line.
    const origin = nearest(s.stops, target)
    if (!origin || get(s, target.id)) return []
    if (distance(origin, target) <= 4500) return [origin, target]
    key = target.region
    if (!Object.hasOwn(corridors, key)) return []
  }

  const line = routeStops(s, key)
  let end = line.indexOf(target.id)
  if (end < 0) return []
  // If the featured station is open, show the unbuilt section beyond it
  // (for example, from UNF to Town Center). Stop at the next built station.
  if (get(s, target.id)) {
    while (end + 1 < line.length && !get(s, line[end + 1])) end++
  }
  const start = line.findLastIndex((id, i) => i <= end && get(s, id))
  if (start < 0 || start === end) return []
  return line.slice(start, end + 1).map((id) => get(s, id) || proposals.find((p) => p.id === id))
}
