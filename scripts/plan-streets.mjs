// Bake street-following controls for the proposed stops. This lets us compare
// far more alternatives than is practical on every pointer move. Build checks
// each saved alignment against the player's map before using it.
import { readFileSync, writeFileSync } from 'node:fs'
import { distance, curvedPath, length, newGame, proposals, nearest } from '../src/game.js'
import { itineraries, requiredLevel } from '../src/metro.js'
import { detour } from '../src/routing.js'
import { roadCost } from '../src/road-cost.js'
import { footprintIndex } from '../src/footprints.js'
import { landmarkExclusions, landmarkFootprints } from '../src/landmark-footprints.js'
import { trainConflict } from '../src/train-clearance.js'

const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))
const s = newGame()
const { blocked, platform } = footprintIndex(geo.buildings, landmarkExclusions, landmarkFootprints, s)
const cost = roadCost(geo.roads)
const sites = [...s.stops, ...proposals]
const at = (id) => sites.find((p) => p.id === id)
const links = new Map()
for (const [key, line] of Object.entries(itineraries)) {
  if (key === 'campuses') continue
  for (let i = 1; i < line.length; i++) links.set(line[i], line[i - 1])
}
for (const [stop, from] of Object.entries({
  main: 'rosa', square: 'sanmarco', arts: 'brooklyn', memorial: 'fivepoints',
  stockton: 'fivepoints', parkking: 'fivepoints', vincent: 'fivepoints',
  willow: 'fivepoints', edgewood: 'fivepoints', eastbay: 'central', shipyards: 'central',
})) links.set(stop, from)
for (const stop of proposals) if (!links.has(stop.id)) links.set(stop.id, nearest(s.stops, stop).id)
const pairs = Array.from(links, ([b, a]) => [a, b])
pairs.push(['rosa', 'eighth'], ['central', 'stadium'], ['eastbay', 'stadium'])

function evaluate(path, level) {
  let price = 0, min = Infinity, turns = 0, near = 0
  const metres = length(path)
  if (metres > 4500 || platform(path.at(-1), path.at(-2))) return
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1], q = path[i], d = distance(p, q)
    if (requiredLevel(q) > level || blocked(p, q)) return
    const n = Math.ceil(d / 10)
    for (let k = 0.5; k < n; k++) {
      const c = cost({ x: p.x + (q.x - p.x) * k / n, z: p.z + (q.z - p.z) * k / n })
      price += c * d / n
      if (c < 2.6) near += d / n
    }
    if (i === 1) continue
    const a = path[i - 2], s = distance(a, p)
    const cross = (p.x - a.x) * (q.z - p.z) - (p.z - a.z) * (q.x - p.x)
    const radius = distance(a, q) * s * d / (2 * Math.abs(cross))
    const angle = Math.abs(Math.atan2(cross, (p.x - a.x) * (q.x - p.x) + (p.z - a.z) * (q.z - p.z)))
    if (angle > 0.105 || !d || !s) return
    turns += angle * (13 + Math.max(0, 55 - radius) * 1.35)
    min = Math.min(min, radius)
  }
  if (trainConflict(path, blocked)) return
  return { score: price + metres * 0.8 + turns + Math.max(0, 35 - min) * 8, metres, min, coverage: near / metres }
}

function select(a, b) {
  const level = Math.max(requiredLevel(a), requiredLevel(b))
  let best
  const tried = new Set()
  const arrivals = Array.from({ length: 72 }, (_, i) => {
    const u = i * Math.PI / 36
    return { x: b.x + 72 * Math.cos(u), z: b.z + 72 * Math.sin(u) }
  }).filter(p => !platform(b, p))
  function consider(points) {
    if (!points) return
    const via = points.slice(1, -1).map(p => [Number(p.x.toFixed(1)), Number(p.z.toFixed(1))])
    const key = JSON.stringify(via)
    if (tried.has(key)) return
    tried.add(key)
    const controls = [a, ...via.map(([x,z]) => ({x,z})), b]
    for (const trim of [110, 65, 40, 25]) {
      const route = evaluate(curvedPath(controls, trim), level)
      if (route) {
        if (!best || best.score > route.score) best = { ...route, trim, via }
        break
      }
    }
  }
  consider([a,b])
  for (const p of arrivals) consider([a,p,b])
  for (const [cell, width] of [[18,10], [16,8], [14,7], [20,8], [12,7], [14,6], [11,5.5], [22,7]]) {
    for (const factor of [1, 0.57, 0.32]) {
      const price = (p) => 1 + (cost(p) - 1) * factor
      for (const tolerance of [1.05, 1.7]) {
        const points = detour(a,b,arrivals,blocked,price,cell,width,5500,tolerance)
        consider(points)
        if (points?.length > 3) {
          consider([...points.slice(0,-2), b])
          consider([a, ...points.slice(2)])
        }
      }
    }
  }
  // Remove spurious little jogs, then ease the tightest corners by
  // adjusting the control polygon. Recheck all spans after each change.
  for (const step of [26, 13, 6, 3]) {
    if (!best || best.min > 60) break
    for (let i = best.via.length - 1; i >= 0; i--) {
      const via = best.via.map(([x,z]) => ({ x,z }))
      const p = via[i]
      const test = (...points) => consider([a, ...via.slice(0,i), ...points, ...via.slice(i+1), b])
      test()
      for (let k = 0; k < 8; k++) {
        const angle = k * Math.PI / 4
        test({ x:p.x + step * Math.cos(angle), z:p.z + step * Math.sin(angle) })
      }
    }
  }
  return best
}

// Keep the final approach on East Bay past the Shipyards. A shorter detour
// north of the ballpark misses the boulevard. All three approaches turn
// north to the same platform axis, continuing toward the Mathews Bridge.
const bay = [[-78.5,-200.59955],[42.5,-172.6],[174.5,-139.6],[262.5,-117.6],[350.5,-95.6],[438.5,-73.6],[515.5,-51.6],[680.5,-18.6],[768.5,3.4],[834.5,25.4],[922.5,47.4],[1021.5,69.4],[1197.5,113.4],[1263.5,135.4],[1351,157],[1473,251]]
// Use a shared tangent through each platform. Even a small difference in
// heading moves the ends of a stopped train when its service changes hops.
function opposite(id, [x, z], factor = 1) {
  const stop = at(id)
  return [stop.x + (stop.x - x) * factor, stop.z + (stop.z - z) * factor].map(n => Number(n.toFixed(6)))
}
const arenaNorth = [1574.4,-170]
const turn = [2015,390]
const frontage = [[1569,286],opposite('eastbay', turn, 0.8)]
const bridgeApproach = [2410,-268]
const reviewed = {
  'lavilla/brooklyn': [[-1094.48,-427.16],[-1044,-371],[-1002,-299],[-680,-217],[-680,-86]],
  'central/arena': [...bay.slice(0,6),[1008.3,65.8],[1051.7,1],[1068.9,-96.2],[1255.4,-121.5],[1311,-185.5],arenaNorth],
  'arena/stadium': [opposite('arena', arenaNorth, 0.75),[1482,242],...frontage,turn],
  'central/eastbay': [...bay,...frontage],
  'central/stadium': [...bay,...frontage,turn],
  'eastbay/stadium': [turn],
  'stadium/mathews': [opposite('stadium', turn),[2208.3,-152],[2333.3,-229],bridgeApproach],
  'mathews/university': [opposite('mathews', bridgeApproach, 1.1),[2740,-246],[4933.2,-259.6],[5253.2,-307.6]],
}
const routes = {}
for (const [from, id] of pairs) {
  if (process.argv.length > 2 && !process.argv.slice(2).includes(id)) continue
  const a = at(from), b = at(id)
  const via = reviewed[from + '/' + id]
  const best = via
    ? { ...evaluate(curvedPath([a, ...via.map(([x,z]) => ({x,z})), b], 110), Math.max(requiredLevel(a), requiredLevel(b))), trim: 110, via }
    : select(a, b)
  if (via && !best.metres) throw Error('Check the reviewed alignment for ' + from + '/' + id)
  console.log(from, id, best ? [Math.round(best.metres), Math.round(best.min), Math.round(best.coverage * 100)+'%',best.via.length].join(' ') : 'FAILED')
  if (best) routes[from + '/' + id] = [best.trim, best.via]
}
if (process.argv.length === 2) writeFileSync(new URL('../src/street-alignments.json', import.meta.url), '{\n' +
  Object.entries(routes).map(([k,v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n')
else console.log(JSON.stringify(routes))
