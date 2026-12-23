import alignments from './street-alignments.json' with { type: 'json' }
import { get, survey } from './game.js'
import { namedStops } from './service-map.js'
import { unlocked } from './metro.js'

// Start at the requested platform and work back along surveyed street
// corridors until we find an open station. Use the same sections for the
// ballot forecast and Build. Each section still needs a player's approval.
const approaches = new Map()
for (const key of Object.keys(alignments)) {
  const [from, to] = key.split('/')
  if (!approaches.has(to)) approaches.set(to, [])
  approaches.get(to).push(from)
}

export function hearingRoute(s, at, direct) {
  if (direct && get(s, direct)) return [direct, at]
  if (get(s, at)) return []
  const queue = [[at]]
  const seen = new Set([at])
  for (const path of queue) {
    for (const from of approaches.get(path[0]) || []) {
      if (get(s, from)) return [from, ...path]
      if (seen.has(from) || !unlocked(s, namedStops.get(from))) continue
      seen.add(from)
      queue.push([from, ...path])
    }
  }
  return []
}

export function hearingQuote(s, request, u, world) {
  if (get(s, request.at)) return
  if ((u.panel === 'build' || u.mailOrigin?.panel === 'build') && u.end?.id === request.at && u.origin) return u.quote
  const path = hearingRoute(s, request.at, request.rules.link)
  if (!path.length) return
  let next = s, price = 0
  for (let i = 1; i < path.length; i++) {
    const q = survey(next, path[i - 1], namedStops.get(path[i]), [], u.type, world.isWater, world.planner)
    if (q.error) return q
    price += q.price
    next = q.next
  }
  return { next, price, sections: path.length - 1 }
}
