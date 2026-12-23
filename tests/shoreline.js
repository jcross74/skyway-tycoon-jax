import { readFileSync } from 'node:fs'

export const geo = JSON.parse(readFileSync(new URL('../public/geo.json', import.meta.url)))

// Node has no canvas. Use the dissolved shoreline rings directly, including
// islands. Bucket the crossings by northing to keep the regional test cheap.
const shores = new Map()
for (const ring of geo.water.flat()) {
  for (let i = 0; i < ring.length; i++) {
    const [x, z] = ring[i]
    const [u, v] = ring[(i + 1) % ring.length]
    if (z === v) continue
    for (let k = Math.floor(Math.min(z, v) / 100); k <= Math.floor(Math.max(z, v) / 100); k++) {
      if (!shores.has(k)) shores.set(k, [])
      shores.get(k).push({ x, z, v, slope: (u - x) / (v - z) })
    }
  }
}
export function isWater({ x, z }) {
  let wet = false
  for (const edge of shores.get(Math.floor(z / 100)) ?? []) {
    if (edge.z > z !== edge.v > z && x < edge.x + (z - edge.z) * edge.slope) wet = !wet
  }
  return wet
}
